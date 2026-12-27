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
    ['/', '<h1>An OIDC issuer for testing</h1>'],
    ['/mint', '<h1>Mint an OIDC token</h1>'],
    ['/authorize?client_id=x&response_type=id_token', '<nav>'],
    ['/verify', '<h1>Verify an OIDC token</h1>'],
    ['/bad-tokens', 'Algorithm confusion'],
    ['/how-oidc-works', 'Authorization code flow'],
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

  it.each(['/', '/mint', '/verify', '/bad-tokens', '/how-oidc-works'])('describes %s to search engines and link previews', async (path) => {
    const html = await (await fetch(issuer + path)).text();
    expect(html).toMatch(/<meta name="description" content="[^"]{50,}"/);
    expect(html).toContain(`<link rel="canonical" href="${issuer}${path}"`);
    expect(html).toContain(`<meta property="og:url" content="${issuer}${path}"`);
    expect(html).toContain(`<meta property="og:image" content="${issuer}/og.png"`);
    expect(html).not.toContain('noindex');
  });

  it('keeps /authorize out of search results, and its address to itself', async () => {
    const html = await (await fetch(issuer + '/authorize')).text();
    expect(html).toContain('<meta name="robots" content="noindex"');
    expect(html).toContain('<meta name="referrer" content="no-referrer"');
    expect(html).not.toContain('og:');
  });

  it.each([
    ['/og.png', 'image/png'],
    ['/apple-touch-icon.png', 'image/png'],
    ['/favicon.ico', 'image/x-icon'],
  ])('serves %s', async (path, type) => {
    const res = await fetch(issuer + path);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe(type);
  });

  it('serves its own page for addresses that don’t exist', async () => {
    const res = await fetch(issuer + '/nope/nothing');
    expect(res.status).toBe(404);
    expect(await res.text()).toContain('There’s nothing here');
  });

  it('draws the Mint tool with a token at build time', async () => {
    const html = await (await fetch(issuer + '/mint')).text();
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
