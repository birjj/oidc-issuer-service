import { createLocalJWKSet, importJWK, jwtVerify, SignJWT } from 'jose';
import { describe, expect, it } from 'vitest';
import privateJwks from '../keys/private-jwks.json' with { type: 'json' };
import { SIGNING_ALGS, keyForAlg, kidFor, type IssuerJwks } from '../src/issuer/keys.ts';
import { discoveryDocument, issuerFiles, PATHS, publicJwks } from '../src/issuer/metadata.ts';

const jwks = privateJwks as IssuerJwks;
const issuer = 'https://oidc.example.com';

// OpenID Connect Discovery 1.0, section 3. token_endpoint is only required
// when more than the implicit flow is supported.
const REQUIRED = [
  'issuer',
  'authorization_endpoint',
  'jwks_uri',
  'response_types_supported',
  'subject_types_supported',
  'id_token_signing_alg_values_supported',
];

describe('discovery document', () => {
  const doc = discoveryDocument(issuer);

  it('has every required field', () => {
    for (const field of REQUIRED) expect(doc).toHaveProperty(field);
  });

  it('only advertises the implicit flow, so it needs no token endpoint', () => {
    expect(doc.response_types_supported).toEqual(['id_token']);
    expect(doc.grant_types_supported).toEqual(['implicit']);
    expect(doc).not.toHaveProperty('token_endpoint');
  });

  it('lists RS256, as the spec requires', () => {
    expect(doc.id_token_signing_alg_values_supported).toContain('RS256');
  });

  it('builds endpoints from the issuer', () => {
    expect(doc.issuer).toBe(issuer);
    expect(doc.authorization_endpoint).toBe(`${issuer}/authorize`);
    expect(doc.jwks_uri).toBe(`${issuer}/.well-known/jwks.json`);
  });
});

describe('keys', () => {
  it('has one key per advertised algorithm', () => {
    expect(jwks.keys.map((k) => k.alg).sort()).toEqual([...SIGNING_ALGS].sort());
  });

  it('names each key jfagerberg-<alg>', () => {
    expect(jwks.keys.map((k) => k.kid).sort()).toEqual(['jfagerberg-es256', 'jfagerberg-rs256']);
    for (const key of jwks.keys) expect(key.kid).toBe(kidFor(key.alg));
  });

  it('publishes no private key material in the JWKS', () => {
    for (const key of publicJwks(jwks).keys) {
      for (const member of ['d', 'p', 'q', 'dp', 'dq', 'qi', 'oth', 'k']) expect(key).not.toHaveProperty(member);
    }
  });

  it.each(SIGNING_ALGS)('signs %s tokens that verify against the public JWKS', async (alg) => {
    const key = keyForAlg(jwks, alg);
    const token = await new SignJWT({ sub: 'alice' })
      .setProtectedHeader({ alg, typ: 'JWT', kid: key.kid })
      .setIssuer(issuer)
      .setAudience('test-client')
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(await importJWK(key, alg));

    const { payload, protectedHeader } = await jwtVerify(token, createLocalJWKSet(publicJwks(jwks)), {
      issuer,
      audience: 'test-client',
      algorithms: [alg],
    });
    expect(payload.sub).toBe('alice');
    expect(protectedHeader.kid).toBe(key.kid);
  });
});

describe('issuer files', () => {
  it('serves the discovery document, JWKS and private keys at their paths', () => {
    expect(Object.keys(issuerFiles(issuer, jwks)).sort()).toEqual(
      [PATHS.discovery, PATHS.jwks, PATHS.privateJwks].map((p) => p.slice(1)).sort(),
    );
  });

  it('labels the published private keys as deliberately public', () => {
    const published = JSON.parse(issuerFiles(issuer, jwks)[PATHS.privateJwks.slice(1)]!);
    expect(published.warning).toMatch(/public on purpose/);
    expect(published.keys).toEqual(jwks.keys);
  });
});
