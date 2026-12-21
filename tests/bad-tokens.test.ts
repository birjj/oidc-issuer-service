// The Verifier must reject every Bad Token and name it,
// unless only the relying party can catch it (aud, nonce). Where a careful
// library is the reference, jose must reject it too.
import { createLocalJWKSet, jwtVerify } from 'jose';
import { describe, expect, it } from 'vitest';
import { issuerPublicJwks, throwawayKeys, type ThrowawayKeys } from '../src/jwt/keys.ts';
import { mint } from '../src/jwt/mint.ts';
import { defaultHeader, presetById, PRESETS } from '../src/mint/presets.ts';
import { HEADER_DOCS, PAYLOAD_DOCS } from '../src/claims/glossary.ts';
import { applyBadToken, BAD_TOKENS, type EditorState } from '../src/bad-tokens/catalogue.ts';
import { verifyToken } from '../src/verify/verify.ts';

const issuer = 'https://oidc.example.test';
const now = Math.floor(Date.now() / 1000);
const keys = issuerPublicJwks();
const jwks = createLocalJWKSet({ keys });

async function tokenFor(state: EditorState) {
  return (await mint(state.header, state.payload, state.signing)).token;
}

const base = (): EditorState => ({
  header: defaultHeader(),
  payload: { ...presetById('minimal').claims({ issuer, now }), nonce: 'n-0' },
  signing: { kind: 'issuer' },
});

describe('verifyToken', () => {
  it('accepts a clean token, for both algorithms', async () => {
    for (const alg of ['RS256', 'ES256'] as const) {
      const token = await tokenFor({ ...base(), header: defaultHeader(alg) });
      const result = await verifyToken(token, { issuer, keys, now });
      expect(result.checks.filter((c) => c.status === 'fail')).toEqual([]);
      expect(result.valid).toBe(true);
      expect(result.payload?.sub).toBe('test-subject');
    }
  });

  it('rejects garbage as malformed', async () => {
    for (const token of ['', 'a.b', 'a.b.c', 'eyJ9.e30.']) {
      const result = await verifyToken(token, { issuer, keys, now });
      expect(result.valid).toBe(false);
      expect(result.checks[0]?.id).toBe('format');
    }
  });

  it('allows a minute of clock skew', async () => {
    const token = await tokenFor({ ...base(), payload: { ...base().payload, exp: now - 30, iat: now + 30 } });
    expect((await verifyToken(token, { issuer, keys, now })).valid).toBe(true);
  });
});

describe('Bad Tokens', () => {
  const ctx = async () => ({ issuer, now, throwaway: await throwawayKeys() });
  const caughtByRelyingParty = new Set(['wrong-audience', 'nonce-mismatch']);

  it.each(BAD_TOKENS.map((t) => [t.name, t] as const))('%s', async (_name, badToken) => {
    const state = applyBadToken(badToken, base(), await ctx());
    const token = await tokenFor(state);
    const result = await verifyToken(token, { issuer, keys, now });

    if (caughtByRelyingParty.has(badToken.id)) {
      expect(result.valid).toBe(true);
      const options = { issuer, audience: 'test-client' };
      if (badToken.id === 'wrong-audience') await expect(jwtVerify(token, jwks, options)).rejects.toThrow(/aud/);
      else expect((await jwtVerify(token, jwks, options)).payload.nonce).not.toBe('n-0');
    } else {
      expect(result.valid).toBe(false);
      expect(result.badToken).toBe(badToken.id);
      await expect(jwtVerify(token, jwks, { issuer, requiredClaims: ['exp'] })).rejects.toThrow();
    }
  });

  it('start from a clean state, so only one flaw shows', async () => {
    const c = await ctx();
    const none = applyBadToken(BAD_TOKENS.find((t) => t.id === 'alg-none')!, base(), c);
    const expired = applyBadToken(BAD_TOKENS.find((t) => t.id === 'expired')!, none, c);
    expect(expired.header.alg).toBe('RS256');
    expect(expired.signing.kind).toBe('issuer');
    const result = await verifyToken(await tokenFor(expired), { issuer, keys, now });
    expect(result.checks.filter((check) => check.status === 'fail').map((check) => check.id)).toEqual(['exp']);
  });

  it('keep the request’s aud and nonce on /authorize', async () => {
    const c = { ...(await ctx()), request: { clientId: 'rp', nonce: 'from-rp' } };
    const state = applyBadToken(BAD_TOKENS.find((t) => t.id === 'expired')!, base(), c);
    expect(state.payload).toMatchObject({ aud: 'rp', nonce: 'from-rp' });
  });
});

describe('Bad Token excerpts', () => {
  it.each(BAD_TOKENS.map((t) => [t.name, t] as const))('%s shows lines its token has, and marks one as bad', async (_name, badToken) => {
    const state = applyBadToken(badToken, base(), { issuer, now, throwaway: await throwawayKeys() });
    for (const line of badToken.excerpt.lines) {
      expect(line.key in state[line.part]).toBe(!line.missing);
    }
    expect([...badToken.excerpt.lines, badToken.excerpt.signature].some((line) => line?.bad)).toBe(true);
  });

  // /bad-tokens mints these without waiting for the throwaway key.
  it.each(BAD_TOKENS.filter((badToken) => !badToken.usesThrowawayKey).map((badToken) => [badToken.id, badToken] as const))(
    '%s does not need the throwaway key unless it says so',
    (_id, badToken) => {
      const missing = new Proxy({} as ThrowawayKeys, {
        get: () => {
          throw new Error('read the throwaway key');
        },
      });
      const state = applyBadToken(badToken, base(), { issuer, now, throwaway: missing });
      expect(state.signing.kind).not.toBe('throwaway');
    },
  );
});

describe('key explanations', () => {
  it('cover every header member and claim the Presets and Bad Tokens write', async () => {
    const throwaway = await throwawayKeys();
    for (const preset of PRESETS) {
      for (const key of Object.keys(preset.claims({ issuer, now }))) expect(PAYLOAD_DOCS, key).toHaveProperty([key]);
    }
    for (const badToken of BAD_TOKENS) {
      const state = applyBadToken(badToken, base(), { issuer, now, throwaway });
      for (const key of Object.keys(state.header)) expect(HEADER_DOCS, key).toHaveProperty([key]);
      for (const key of Object.keys(state.payload)) expect(PAYLOAD_DOCS, key).toHaveProperty([key]);
    }
  });
});
