// Minting is done by hand with WebCrypto; jose is the independent check.
import { compactVerify, createLocalJWKSet, decodeProtectedHeader, jwtVerify } from 'jose';
import { describe, expect, it } from 'vitest';
import { kidFor } from '../src/issuer/keys.ts';
import { issuerPublicJwks, issuerPublicKeyPem, throwawayKeys } from '../src/jwt/keys.ts';
import { mint, MintError } from '../src/jwt/mint.ts';
import { decodeShare, encodeShare } from '../src/mint/share.ts';
import { PRESETS, defaultHeader } from '../src/mint/presets.ts';
import { formatRelative, formatUtc, headerHints, payloadHints } from '../src/mint/hints.ts';

const issuer = 'https://oidc.example.test';
const jwks = createLocalJWKSet({ keys: issuerPublicJwks() });
const now = Math.floor(Date.now() / 1000);
const claims = { iss: issuer, sub: 'alice', aud: 'client', iat: now, exp: now + 600 };

describe('mint', () => {
  it.each(['RS256', 'ES256'] as const)('signs %s tokens that jose verifies against the JWKS', async (alg) => {
    const { token, header, payload, signature } = await mint(defaultHeader(alg), claims, { kind: 'issuer' });
    expect(token).toBe(`${header}.${payload}.${signature}`);
    const { payload: verified, protectedHeader } = await jwtVerify(token, jwks, { issuer, audience: 'client' });
    expect(verified.sub).toBe('alice');
    expect(protectedHeader.kid).toBe(kidFor(alg));
  });

  it('keeps the header and claims exactly as written', async () => {
    const header = { kid: kidFor('RS256'), alg: 'RS256', custom: [1, 'two'] };
    const payload = { 'kubernetes.io': { namespace: 'default' }, sub: 'ünïcødé' };
    const { token } = await mint(header, payload, { kind: 'issuer' });
    const [h, p] = token.split('.');
    expect(JSON.parse(Buffer.from(h!, 'base64url').toString())).toEqual(header);
    expect(JSON.parse(Buffer.from(p!, 'base64url').toString())).toEqual(payload);
  });

  it('signs with throwaway keys that are not in the JWKS', async () => {
    const keys = await throwawayKeys();
    const { token } = await mint({ alg: 'ES256', kid: keys.ES256.kid }, claims, { kind: 'throwaway' });
    await expect(jwtVerify(token, jwks)).rejects.toThrow();
    const { payload } = await compactVerify(token, createLocalJWKSet({ keys: [keys.ES256.publicJwk] }));
    expect(JSON.parse(new TextDecoder().decode(payload)).sub).toBe('alice');
  });

  it('signs HS256 with the issuer’s public key PEM as the secret', async () => {
    const { token } = await mint({ alg: 'HS256' }, claims, { kind: 'hmac-public-key' });
    const pem = await issuerPublicKeyPem();
    expect(pem).toMatch(/^-----BEGIN PUBLIC KEY-----\n[A-Za-z0-9+/=\n]+\n-----END PUBLIC KEY-----\n$/);
    await compactVerify(token, new TextEncoder().encode(pem));
  });

  it('leaves the signature empty for alg none', async () => {
    const { token, signature } = await mint({ alg: 'none' }, claims, { kind: 'none' });
    expect(signature).toBe('');
    expect(token.endsWith('.')).toBe(true);
    expect(decodeProtectedHeader(token).alg).toBe('none');
  });

  it('signs an earlier payload when tampered', async () => {
    const { token } = await mint(defaultHeader(), { ...claims, sub: 'admin' }, { kind: 'tampered', signedPayload: claims });
    await expect(jwtVerify(token, jwks)).rejects.toThrow(/signature/);
  });

  it('refuses to sign with the issuer key under an algorithm it does not have', async () => {
    await expect(mint({ alg: 'HS256' }, claims, { kind: 'issuer' })).rejects.toBeInstanceOf(MintError);
  });
});

describe('presets', () => {
  it.each(PRESETS.map((p) => [p.label, p] as const))('%s has iss, sub, aud, iat and exp', (_label, preset) => {
    const c = preset.claims({ issuer, now });
    expect(c).toMatchObject({ iss: issuer, iat: now, exp: now + 3600 });
    expect(c.sub).toEqual(expect.any(String));
    expect(c.aud).toBeDefined();
  });
});

describe('share links', () => {
  it('round-trip the editor state', () => {
    const state = { header: '{"alg":"RS256"}', payload: '{\n  "sub": "å"\n}', signing: { kind: 'tampered' as const, signedPayload: { sub: 'b' } } };
    const hash = encodeShare(state);
    expect(hash).toMatch(/^#s=[A-Za-z0-9_-]+$/);
    expect(decodeShare(hash)).toEqual(state);
  });

  it('carry the Bad Token a state came from', () => {
    const state = { header: '{}', payload: '{}', signing: { kind: 'none' as const }, badToken: 'alg-none' };
    expect(decodeShare(encodeShare(state))).toEqual(state);
  });

  it('ignore other fragments', () => {
    expect(decodeShare('#token=abc')).toBeUndefined();
    expect(decodeShare('#s=not-json')).toBeUndefined();
  });
});

describe('hints', () => {
  it('formats times', () => {
    expect(formatUtc(0)).toBe('1 Jan 1970, 00:00 UTC');
    expect(formatRelative(now + 3600, now)).toBe('in 60 min');
    expect(formatRelative(now - 7200, now)).toBe('2 h ago');
  });

  it('describe claims and where they came from', () => {
    const hints = payloadHints({ iat: now, nbf: now, exp: now + 3600, aud: 'c', nonce: 'n' }, now, { clientId: 'c', nonce: 'n' });
    expect(hints).toMatchObject({ nbf: 'same as iat', exp: 'in 60 min', aud: 'from client_id', nonce: 'from the request' });
    expect(payloadHints({ exp: now - 3600 }, now).exp).toBe('expired 60 min ago');
  });

  it('name the issuer’s keys', () => {
    expect(headerHints({ kid: kidFor('ES256') }).kid).toBe('this issuer’s ES256 key');
    expect(headerHints({ kid: 'other' }).kid).toBe('not one of this issuer’s keys');
  });
});
