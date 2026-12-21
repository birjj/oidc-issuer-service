// Builds the real site and serves it like Netlify would, then checks it from
// a relying party's point of view: openid-client discovery, the JWKS, and a
// token minted with the published private keys.
import { createRemoteJWKSet, importJWK, jwtVerify, SignJWT, type JWK } from 'jose';
import * as client from 'openid-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildAndServeSite, type Site } from './support/site.ts';

let site: Site;
let issuer = '';

beforeAll(async () => {
  site = await buildAndServeSite();
  issuer = site.issuer;
}, 60_000);

afterAll(async () => {
  await site?.close();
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

  // Each page is drawn at build time: what doesn't depend on the URL is in the HTML.
  it.each([
    ['/', '<h1>Mint an OIDC token</h1>'],
    ['/authorize?client_id=x&response_type=id_token', '<nav aria-label="Main">'],
    ['/verify', '<h1>Verify an OIDC token</h1>'],
    ['/bad-tokens', 'Algorithm confusion'],
  ])('serves the page %s', async (path, drawn) => {
    const res = await fetch(issuer + path);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toMatch(/^text\/html/);
    expect(await res.text()).toContain(drawn);
  });

  it('redirects the old /traps address', async () => {
    const res = await fetch(issuer + '/traps', { redirect: 'manual' });
    expect(res.status).toBe(301);
    expect(res.headers.get('location')).toBe('/bad-tokens');
  });

  it('draws the Mint tool with a token at build time', async () => {
    const html = await (await fetch(issuer + '/')).text();
    expect(html).toMatch(/<span class="t-header">eyJ[\w-]+<\/span>/);
    expect(html).toContain('<astro-island');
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
