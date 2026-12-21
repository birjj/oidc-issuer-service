// The Traps: suggested values for testing a relying party's validation.
// Copy is from docs/design.md. In the copy, `backticks` mark code and
// {issuer} is replaced with this Issuer's URL.
import { kidFor } from '../issuer/keys.ts';
import type { ThrowawayKeys } from '../jwt/keys.ts';
import type { SigningMode } from '../jwt/mint.ts';
import { defaultHeader, type Claims } from '../mint/presets.ts';

export interface EditorState {
  header: Claims;
  payload: Claims;
  signing: SigningMode;
}

export interface TrapContext {
  issuer: string;
  /** Seconds since the epoch. */
  now: number;
  throwaway: ThrowawayKeys;
  /** Set on /authorize: the values the Token must carry to answer the request. */
  request?: { clientId: string; nonce: string };
}

export type TrapGroup = 'claims' | 'signature';

/** One line of a Trap's excerpt: a header member or claim of its token. */
export interface ExcerptLine {
  part: 'header' | 'payload';
  key: string;
  /** This line is what makes the token bad. */
  bad?: boolean;
  /** Shown after the value. Times get a relative time when this is left out. */
  hint?: string;
  /** The key is missing from the token, and that is the problem. */
  missing?: boolean;
}

/** The few lines of a Trap's token that show what is wrong with it. */
export interface Excerpt {
  lines: ExcerptLine[];
  /** How the token is signed, when that matters. */
  signature?: { text: string; bad?: boolean };
}

export interface Trap {
  id: string;
  group: TrapGroup;
  name: string;
  description: string;
  explanation: string;
  good: string;
  bad: string;
  excerpt: Excerpt;
  /** Signed with a throwaway key. Making one takes a moment, so only these Traps wait for it. */
  usesThrowawayKey?: true;
  /** Rewrites a clean state so the Token has this one flaw. */
  apply: (state: EditorState, ctx: TrapContext) => EditorState;
}

const HOUR = 3600;

function randomNonce(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * The state a Trap starts from: the Author's own claims, but signed properly
 * with the issuer's RS256 key, with a correct `iss`, fresh times and (on
 * /authorize) the request's `aud` and `nonce`. That way each Trap shows one
 * flaw, not a pile-up of every Trap used before it.
 */
export function cleanState(state: EditorState, ctx: TrapContext): EditorState {
  const payload: Claims = { ...state.payload, iss: ctx.issuer, iat: ctx.now, exp: ctx.now + HOUR };
  if ('nbf' in payload) payload.nbf = ctx.now;
  if (ctx.request) {
    payload.aud = ctx.request.clientId;
    payload.nonce = ctx.request.nonce;
  }
  return { header: defaultHeader('RS256'), payload, signing: { kind: 'issuer' } };
}

const withPayload = (state: EditorState, changes: Claims): EditorState => ({
  ...state,
  payload: { ...state.payload, ...changes },
});

export const TRAPS: Trap[] = [
  {
    id: 'expired',
    group: 'claims',
    name: 'Expired',
    description: '`exp` is an hour in the past.',
    explanation:
      'Every ID token carries an expiry time (`exp`, in seconds since 1970). Expiry limits the damage when a token leaks: a stolen token stops working soon after.',
    good: 'Rejects the token. A small allowance for clock skew (a minute or two) is fine; an hour is not.',
    bad: 'Accepts it, because it never checks `exp` or allows a huge leeway. A token that leaked last week still works.',
    excerpt: { lines: [{ part: 'payload', key: 'iat' }, { part: 'payload', key: 'exp', bad: true }] },
    apply: (s, { now }) => {
      const changes: Claims = { iat: now - 2 * HOUR, exp: now - HOUR };
      if ('nbf' in s.payload) changes.nbf = now - 2 * HOUR;
      return withPayload(s, changes);
    },
  },
  {
    id: 'not-yet-valid',
    group: 'claims',
    name: 'Not yet valid',
    description: '`nbf` and `iat` are an hour in the future.',
    explanation:
      '`nbf` (“not before”) says when a token becomes valid, and `iat` when it was issued. A token from the future means the token or the issuer’s clock is wrong.',
    good: 'Rejects it until `nbf` has passed, allowing a little clock skew.',
    bad: 'Checks only `exp`, so tokens are accepted before they were meant to be used.',
    excerpt: { lines: [{ part: 'payload', key: 'iat', bad: true }, { part: 'payload', key: 'nbf', bad: true }, { part: 'payload', key: 'exp' }] },
    apply: (s, { now }) => withPayload(s, { iat: now + HOUR, nbf: now + HOUR, exp: now + 2 * HOUR }),
  },
  {
    id: 'no-expiry',
    group: 'claims',
    name: 'No expiry',
    description: 'The token has no `exp` claim.',
    explanation:
      'OpenID Connect requires `exp` in every ID token. Without it, nothing limits how long the token can be used.',
    good: 'Rejects it as malformed.',
    bad: 'Treats a missing `exp` as “no limit” and accepts the token forever. Some libraries only check `exp` when it is present.',
    excerpt: { lines: [{ part: 'payload', key: 'iat' }, { part: 'payload', key: 'exp', bad: true, missing: true, hint: 'required in every ID token' }] },
    apply: (s) => {
      const { exp: _exp, ...payload } = s.payload;
      return { ...s, payload };
    },
  },
  {
    id: 'wrong-audience',
    group: 'claims',
    name: 'Wrong audience',
    description: '`aud` names a different service.',
    explanation:
      '`aud` says who the token is for. One issuer serves many relying parties, and a token minted for one must not open another.',
    good: 'Requires its own client ID in `aud` and rejects everything else.',
    bad: 'Never checks `aud`, so any token from this issuer works, including one meant for a different app.',
    excerpt: { lines: [{ part: 'payload', key: 'aud', bad: true, hint: 'not your client ID' }] },
    apply: (s) => withPayload(s, { aud: 'https://another-service.example' }),
  },
  {
    id: 'lookalike-issuer',
    group: 'claims',
    name: 'Lookalike issuer',
    description: '`iss` is `{issuer}/`: this issuer’s URL with a trailing slash.',
    explanation:
      'A relying party is set up to trust one issuer, given as a URL: the one it fetches `/.well-known/openid-configuration` from, which that document’s `issuer` must repeat exactly. Every token’s `iss` must equal that URL character for character. Here that is `{issuer}`, so `{issuer}/` is a different issuer, even though it looks the same.',
    good: 'Compares `iss` with the issuer URL it trusts as an exact string, and rejects the token.',
    bad: 'Normalises URLs, checks only a prefix, or skips `iss` because the signature verified.',
    excerpt: { lines: [{ part: 'payload', key: 'iss', bad: true, hint: 'trailing slash' }] },
    apply: (s, { issuer }) => withPayload(s, { iss: `${issuer}/` }),
  },
  {
    id: 'nonce-mismatch',
    group: 'claims',
    name: 'Nonce mismatch',
    description: '`nonce` differs from the one sent in the Authorization Request.',
    explanation:
      'In a browser login the relying party sends a random `nonce` and expects it back in the ID token. That ties the token to this login, so a token captured from another login cannot be replayed.',
    good: 'Rejects tokens whose `nonce` does not match the one it stored for this login.',
    bad: 'Ignores `nonce`, so anyone holding a valid ID token from another login can sign in with it.',
    excerpt: { lines: [{ part: 'payload', key: 'nonce', bad: true, hint: 'not the nonce you sent' }] },
    apply: (s) => withPayload(s, { nonce: randomNonce() }),
  },
  {
    id: 'tampered-payload',
    group: 'signature',
    name: 'Tampered payload',
    description: 'A claim was changed after the token was signed.',
    explanation:
      'The signature covers the header and the payload. Change one character and the signature no longer matches. This is the most basic check there is.',
    good: 'Verifies the signature and rejects the token.',
    bad: 'Reads the claims without verifying the token, for example by calling a decode function instead of verify.',
    excerpt: {
      lines: [{ part: 'payload', key: 'sub', bad: true }],
      signature: { text: 'RS256 with the issuer’s key, over the original payload' },
    },
    apply: (s) => ({
      ...s,
      signing: { kind: 'tampered', signedPayload: s.payload },
      payload: { ...s.payload, sub: s.payload.sub === 'admin' ? 'root' : 'admin' },
    }),
  },
  {
    id: 'alg-none',
    group: 'signature',
    name: 'alg: none',
    description: 'The header says `"alg": "none"` and the signature is empty.',
    explanation:
      'The JWT spec defines an “unsecured” algorithm, `none`, with no signature at all. It has no place in OpenID Connect: ID tokens are always signed.',
    good: 'Rejects it. Only the algorithms it expects (here RS256 or ES256) are allowed.',
    bad: 'Honours `none` from the header and accepts a token anyone could have written.',
    excerpt: { lines: [{ part: 'header', key: 'alg', bad: true }], signature: { text: '(empty)', bad: true } },
    apply: (s) => ({ ...s, header: { alg: 'none', typ: 'JWT' }, signing: { kind: 'none' } }),
  },
  {
    id: 'algorithm-confusion',
    group: 'signature',
    name: 'Algorithm confusion',
    description: 'Signed with HS256, using this issuer’s public key as the HMAC secret.',
    explanation:
      'RS256 signs with a private key and verifies with a public one. HS256 uses one shared secret for both. If a validator lets the token choose the algorithm, it may check an HS256 signature using the RSA public key as the secret, and that key is public.',
    good: 'Decides the algorithm from its own configuration or the key’s type, never from the token, and rejects the token.',
    bad: 'Trusts `alg` from the header, so anyone who downloads the public key can forge tokens. This was CVE-2015-9235 in jsonwebtoken.',
    excerpt: {
      lines: [{ part: 'header', key: 'alg', bad: true }, { part: 'header', key: 'kid' }],
      signature: { text: 'HMAC-SHA256, keyed with the issuer’s public key (PEM)', bad: true },
    },
    apply: (s) => ({
      ...s,
      header: { alg: 'HS256', typ: 'JWT', kid: kidFor('RS256') },
      signing: { kind: 'hmac-public-key' },
    }),
  },
  {
    id: 'unknown-key',
    group: 'signature',
    name: 'Unknown key',
    description: 'Signed with a throwaway key whose `kid` is not in the JWKS.',
    explanation:
      '`kid` tells the validator which of the issuer’s published keys (the JWKS) to use. A key that is not in the JWKS is not the issuer’s.',
    good: 'Looks up `kid` in the JWKS, finds nothing (after at most one refresh), and rejects the token.',
    bad: 'Skips verification when no key matches, or fetches the key from wherever the token points.',
    excerpt: {
      lines: [{ part: 'header', key: 'kid', bad: true, hint: 'not in the JWKS' }],
      signature: { text: 'RS256 with a key made in your browser' },
    },
    usesThrowawayKey: true,
    apply: (s, { throwaway }) => ({
      ...s,
      header: { alg: 'RS256', typ: 'JWT', kid: throwaway.RS256.kid },
      signing: { kind: 'throwaway' },
    }),
  },
  {
    id: 'embedded-key',
    group: 'signature',
    name: 'Embedded key',
    description: 'The header carries its own public key (`jwk`) and is signed with it.',
    explanation:
      'The JWS spec lets a header carry a public key. Verifying with that key only proves the token was signed by whoever wrote it.',
    good: 'Ignores keys inside the token and uses only the issuer’s JWKS.',
    bad: 'Verifies with the embedded key, so anyone can sign anything. This was CVE-2018-0114 in node-jose.',
    excerpt: {
      lines: [
        { part: 'header', key: 'kid', hint: 'not in the JWKS' },
        { part: 'header', key: 'jwk', bad: true, hint: 'the token’s own public key' },
      ],
      signature: { text: 'RS256 with that embedded key' },
    },
    usesThrowawayKey: true,
    apply: (s, { throwaway }) => ({
      ...s,
      header: { alg: 'RS256', typ: 'JWT', kid: throwaway.RS256.kid, jwk: throwaway.RS256.publicJwk },
      signing: { kind: 'throwaway' },
    }),
  },
];

export type TrapId = (typeof TRAPS)[number]['id'];

export function trapById(id: string): Trap | undefined {
  return TRAPS.find((t) => t.id === id);
}

/** Applies a Trap to a clean copy of the state. */
export function applyTrap(trap: Trap, state: EditorState, ctx: TrapContext): EditorState {
  return trap.apply(cleanState(state, ctx), ctx);
}
