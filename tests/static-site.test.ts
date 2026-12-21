// Builds the real site and serves it like Netlify would, then checks it from
// a relying party's point of view: openid-client discovery, the JWKS, and a
// token minted with the published private keys.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRemoteJWKSet, importJWK, jwtVerify, SignJWT, type JWK } from 'jose';
import * as client from 'openid-client';
import { build } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startNetlifyLikeServer } from './support/netlify-like-server.ts';

const root = resolve(import.meta.dirname, '..');
let outDir = '';
let server: Awaited<ReturnType<typeof startNetlifyLikeServer>>;
let issuer = '';

beforeAll(async () => {
  outDir = mkdtempSync(join(tmpdir(), 'oidc-issuer-dist-'));
  server = await startNetlifyLikeServer({ root: () => outDir, netlifyToml: join(root, 'netlify.toml') });
  issuer = server.origin;

  const previous = process.env.ISSUER;
  process.env.ISSUER = issuer;
  try {
    await build({ root, logLevel: 'silent', build: { outDir, emptyOutDir: true } });
  } finally {
    if (previous === undefined) delete process.env.ISSUER;
    else process.env.ISSUER = previous;
  }
}, 60_000);

afterAll(async () => {
  await server?.close();
  if (outDir) rmSync(outDir, { recursive: true, force: true });
});

describe('the built static site', () => {
  it('passes openid-client discovery', async () => {
    const config = await client.discovery(new URL(issuer), 'test-client', undefined, undefined, {
      execute: [client.allowInsecureRequests],
    });
    const metadata = config.serverMetadata();
    expect(metadata.issuer).toBe(issuer);
    expect(metadata.jwks_uri).toBe(`${issuer}/.well-known/jwks.json`);
    expect(metadata.authorization_endpoint).toBe(`${issuer}/authorize`);
  });

  it.each(['/.well-known/openid-configuration', '/.well-known/jwks.json', '/private-jwks.json'])(
    'serves %s as JSON that browsers may fetch cross-origin',
    async (path) => {
      const res = await fetch(issuer + path);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toMatch(/^application\/json/);
      expect(res.headers.get('access-control-allow-origin')).toBe('*');
      await res.json();
    },
  );

  it('serves the authorization endpoint', async () => {
    const res = await fetch(`${issuer}/authorize?client_id=x&response_type=id_token`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toMatch(/^text\/html/);
  });

  it('mints tokens with the published private keys that verify against the served JWKS', async () => {
    const { keys } = (await (await fetch(`${issuer}/private-jwks.json`)).json()) as { keys: (JWK & { kid: string; alg: string })[] };
    const jwks = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`));

    for (const key of keys) {
      const token = await new SignJWT({ sub: 'ci-job' })
        .setProtectedHeader({ alg: key.alg, kid: key.kid, typ: 'JWT' })
        .setIssuer(issuer)
        .setAudience('sts.amazonaws.com')
        .setIssuedAt()
        .setExpirationTime('10m')
        .sign(await importJWK(key, key.alg));
      const { payload } = await jwtVerify(token, jwks, { issuer, audience: 'sts.amazonaws.com' });
      expect(payload.sub).toBe('ci-job');
    }
  });
});
