// The Bad Tokens: suggested values for testing a relying party's validation.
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

export interface BadTokenContext {
  issuer: string;
  /** Seconds since the epoch. */
  now: number;
  throwaway: ThrowawayKeys;
  /** Set on /authorize: the values the Token must carry to answer the request. */
  request?: { clientId: string; nonce: string };
}

export type BadTokenGroup = 'claims' | 'signature';

/** One line of a Bad Token's excerpt: a header member or claim. */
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

/** The few lines of a Bad Token that show what is wrong with it. */
export interface Excerpt {
  lines: ExcerptLine[];
  /** How the token is signed, when that matters. */
  signature?: { text: string; bad?: boolean };
}

export interface BadToken {
  id: string;
  group: BadTokenGroup;
  name: string;
  description: string;
  explanation: string;
  good: string;
  bad: string;
  excerpt: Excerpt;
  /** Signed with a throwaway key. Making one takes a moment, so only these Bad Tokens wait for it. */
  usesThrowawayKey?: true;
  /** Rewrites a clean state so the Token has this one flaw. */
  apply: (state: EditorState, ctx: BadTokenContext) => EditorState;
}

const HOUR = 3600;

function randomNonce(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * The state a Bad Token starts from: the Author's own claims, but signed properly
 * with the issuer's RS256 key, with a correct `iss`, fresh times and (on
 * /authorize) the request's `aud` and `nonce`. That way each Bad Token shows one
 * flaw, not a pile-up of every Bad Token used before it.
 */
export function cleanState(state: EditorState, ctx: BadTokenContext): EditorState {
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

export const BAD_TOKENS: BadToken[] = [
  {
    id: 'expired',
    group: 'claims',
    name: 'Expired',
    description: '`exp` is an hour in the past.',
    explanation:
      '`exp` is when the token expires, in seconds since 1970. It’s there to limit the damage if a token leaks, since a stolen token stops working once that time has passed.',
    good: 'Rejects the token. Allowing a minute or two for clock skew is fine, but an hour is too much.',
    bad: 'Accepts it, either because it never checks `exp` or because it allows way too much leeway. A token that leaked last week might still work.',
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
      '`nbf` (“not before”) is when the token becomes valid, and `iat` is when it was issued. If those are in the future, then either the token or somebody’s clock is wrong.',
    good: 'Rejects it until `nbf` has passed (give or take a little clock skew).',
    bad: 'Only checks `exp`, and therefore accepts tokens before they were meant to be used.',
    excerpt: { lines: [{ part: 'payload', key: 'iat', bad: true }, { part: 'payload', key: 'nbf', bad: true }, { part: 'payload', key: 'exp' }] },
    apply: (s, { now }) => withPayload(s, { iat: now + HOUR, nbf: now + HOUR, exp: now + 2 * HOUR }),
  },
  {
    id: 'no-expiry',
    group: 'claims',
    name: 'No expiry',
    description: 'The token has no `exp` claim.',
    explanation:
      'OpenID Connect requires `exp` in every ID token, since there’s otherwise no limit to how long the token can be used.',
    good: 'Rejects it, since a required claim is missing.',
    bad: 'Treats a missing `exp` as “no limit” and accepts the token forever. Watch out for this one, since some libraries only check `exp` if it’s there.',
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
      '`aud` is who the token is meant for. The same issuer can serve many relying parties, and a token minted for one of them shouldn’t give access to the others.',
    good: 'Requires its own client ID to be in `aud`, and rejects everything else.',
    bad: 'Never checks `aud`, so any token from this issuer will do (even one that was meant for a completely different app).',
    excerpt: { lines: [{ part: 'payload', key: 'aud', bad: true, hint: 'not your client ID' }] },
    apply: (s) => withPayload(s, { aud: 'https://another-service.example' }),
  },
  {
    id: 'lookalike-issuer',
    group: 'claims',
    name: 'Lookalike issuer',
    description: '`iss` is `{issuer}/`, which is this issuer’s URL with a trailing slash.',
    explanation:
      'A relying party is configured to trust a specific issuer URL, which is also where it fetches `/.well-known/openid-configuration` from (and the `issuer` in that document has to match it). The `iss` of every token must then be the same URL, character for character. Here that’s `{issuer}`, so even though `{issuer}/` looks like the same thing, it counts as a different issuer.',
    good: 'Compares `iss` to the issuer URL it trusts as an exact string, and rejects the token.',
    bad: 'Normalizes the URLs first, only checks the prefix, or skips `iss` entirely because the signature was valid.',
    excerpt: { lines: [{ part: 'payload', key: 'iss', bad: true, hint: 'trailing slash' }] },
    apply: (s, { issuer }) => withPayload(s, { iss: `${issuer}/` }),
  },
  {
    id: 'nonce-mismatch',
    group: 'claims',
    name: 'Nonce mismatch',
    description: '`nonce` isn’t the one that was sent in the Authorization Request.',
    explanation:
      'When logging in through the browser, the relying party sends a random `nonce` and expects to get the same one back in the ID token. This ties the token to that specific login, so a token captured from another login can’t be replayed.',
    good: 'Rejects the token if its `nonce` doesn’t match the one it stored for this login.',
    bad: 'Ignores `nonce`, so anyone who gets hold of a valid ID token from another login can sign in with it.',
    excerpt: { lines: [{ part: 'payload', key: 'nonce', bad: true, hint: 'not the nonce you sent' }] },
    apply: (s) => withPayload(s, { nonce: randomNonce() }),
  },
  {
    id: 'tampered-payload',
    group: 'signature',
    name: 'Tampered payload',
    description: 'A claim was changed after the token was signed.',
    explanation:
      'The signature covers both the header and the payload, so it stops matching if even a single character is changed. This is the most basic check there is.',
    good: 'Verifies the signature, and rejects the token because it doesn’t match.',
    bad: 'Reads the claims without ever verifying the token, e.g. by calling a library’s decode function instead of its verify function.',
    excerpt: {
      lines: [{ part: 'payload', key: 'sub', bad: true }],
      signature: { text: 'RS256 with this issuer’s key, over the original payload' },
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
      'The JWT spec defines an “unsecured” algorithm called `none`, which means that there’s no signature at all. OpenID Connect only allows it in one narrow case (the code flow, and only if the client explicitly asked for it when registering), so you almost certainly don’t want to accept it.',
    good: 'Rejects it, since it only allows the algorithms it expects (here RS256 or ES256).',
    bad: 'Sees `none` in the header and skips the signature check, so it accepts a token that anyone could have written.',
    excerpt: { lines: [{ part: 'header', key: 'alg', bad: true }], signature: { text: '(empty)', bad: true } },
    apply: (s) => ({ ...s, header: { alg: 'none', typ: 'JWT' }, signing: { kind: 'none' } }),
  },
  {
    id: 'algorithm-confusion',
    group: 'signature',
    name: 'Algorithm confusion',
    description: 'Signed with HS256, using this issuer’s public key as the HMAC secret.',
    explanation:
      'RS256 signs with a private key and verifies with a public one, while HS256 uses the same secret for both. If the relying party lets the token choose the algorithm, it can be tricked into checking an HS256 signature with the RSA public key as the secret - and everybody has access to the public key.',
    good: 'Picks the algorithm based on its own configuration or the type of the key (never based on the token), and rejects the token.',
    bad: 'Trusts `alg` from the header, so anyone who downloads the public key can forge tokens. This happened to jsonwebtoken in CVE-2015-9235.',
    excerpt: {
      lines: [{ part: 'header', key: 'alg', bad: true }, { part: 'header', key: 'kid' }],
      signature: { text: 'HMAC-SHA256, keyed with this issuer’s public key (PEM)', bad: true },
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
    description: 'Signed with a throwaway key whose `kid` isn’t in the JWKS.',
    explanation:
      '`kid` tells the relying party which of the issuer’s published keys (the JWKS) to verify with. If the key isn’t in there, then it isn’t one of the issuer’s.',
    good: 'Looks for `kid` in the JWKS, doesn’t find it (even after refreshing the JWKS, at most once), and rejects the token.',
    bad: 'Skips verification when it can’t find the key, or fetches the key from wherever the token tells it to.',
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
    description: 'The header includes its own public key (`jwk`), and the token is signed with the matching private key.',
    explanation:
      'The JWS spec allows the header to include a public key. Verifying with that key doesn’t tell you much though, since it only proves that the token was signed by whoever wrote it.',
    good: 'Ignores any keys inside the token, and only uses the ones in the issuer’s JWKS.',
    bad: 'Verifies with the embedded key, so anyone can sign whatever they want. This happened to node-jose in CVE-2018-0114.',
    excerpt: {
      lines: [
        { part: 'header', key: 'kid', hint: 'not in the JWKS' },
        { part: 'header', key: 'jwk', bad: true, hint: 'the token’s own public key' },
      ],
      signature: { text: 'RS256 with the private key that matches jwk' },
    },
    usesThrowawayKey: true,
    apply: (s, { throwaway }) => ({
      ...s,
      header: { alg: 'RS256', typ: 'JWT', kid: throwaway.RS256.kid, jwk: throwaway.RS256.publicJwk },
      signing: { kind: 'throwaway' },
    }),
  },
];

export type BadTokenId = (typeof BAD_TOKENS)[number]['id'];

export function badTokenById(id: string): BadToken | undefined {
  return BAD_TOKENS.find((t) => t.id === id);
}

/** Applies a Bad Token to a clean copy of the state. */
export function applyBadToken(badToken: BadToken, state: EditorState, ctx: BadTokenContext): EditorState {
  return badToken.apply(cleanState(state, ctx), ctx);
}
