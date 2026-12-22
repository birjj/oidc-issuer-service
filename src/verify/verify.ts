// Verification of this Issuer's Tokens. Each check is reported on its own,
// and a failed check names the Bad Token that would cause it.
import type { JWK } from 'jose';
import { decodeBytes, decodeText } from '../jwt/base64url.ts';
import { ALGORITHMS, isSigningAlg } from '../jwt/keys.ts';
import type { BadTokenId } from '../bad-tokens/catalogue.ts';

export type CheckStatus = 'pass' | 'fail' | 'skip' | 'info';

export interface Check {
  id: 'format' | 'alg' | 'key' | 'signature' | 'iss' | 'exp' | 'nbf' | 'aud' | 'nonce';
  label: string;
  status: CheckStatus;
  detail: string;
  badToken?: BadTokenId;
}

export interface Verification {
  valid: boolean;
  checks: Check[];
  /** The Bad Token behind the first failure, if any. */
  badToken?: BadTokenId;
  header?: Record<string, unknown>;
  payload?: Record<string, unknown>;
}

export interface VerifyOptions {
  issuer: string;
  /** The Issuer's public JWKS. */
  keys: JWK[];
  /** Seconds since the epoch. */
  now: number;
  /** Allowed clock skew in seconds. */
  skew?: number;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function parsePart(part: string): Record<string, unknown> | undefined {
  try {
    const value = JSON.parse(decodeText(part));
    return isObject(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

function describeTime(seconds: number, now: number): string {
  const diff = Math.round((seconds - now) / 60);
  if (diff === 0) return 'now';
  return diff > 0 ? `in ${diff} min` : `${-diff} min ago`;
}

async function verifySignature(alg: 'RS256' | 'ES256', jwk: JWK, input: string, signature: string): Promise<boolean> {
  let bytes: Uint8Array;
  try {
    bytes = decodeBytes(signature);
  } catch {
    return false;
  }
  const { kid: _kid, use: _use, alg: _alg, key_ops: _ops, ...material } = jwk;
  const key = await crypto.subtle.importKey('jwk', material as JsonWebKey, ALGORITHMS[alg].import, false, ['verify']);
  return crypto.subtle.verify(ALGORITHMS[alg].sign, key, bytes as Uint8Array<ArrayBuffer>, new TextEncoder().encode(input));
}

export async function verifyToken(token: string, options: VerifyOptions): Promise<Verification> {
  const { issuer, keys, now, skew = 60 } = options;
  const checks: Check[] = [];
  const fail = (check: Omit<Check, 'status'>) => checks.push({ ...check, status: 'fail' });
  const pass = (check: Omit<Check, 'status'>) => checks.push({ ...check, status: 'pass' });

  const parts = token.trim().split('.');
  const header = parts.length === 3 ? parsePart(parts[0]!) : undefined;
  const payload = parts.length === 3 ? parsePart(parts[1]!) : undefined;
  if (parts.length !== 3 || !header || !payload) {
    fail({
      id: 'format',
      label: 'Format',
      detail:
        parts.length !== 3
          ? `A JWT has three parts separated by dots, but this has ${parts.length}.`
          : `The ${header ? 'payload' : 'header'} isn’t base64url-encoded JSON.`,
    });
    return { valid: false, checks };
  }
  const [h, p, s] = parts as [string, string, string];

  // Algorithm: only what this Issuer signs with, decided here and not by the token.
  const alg = header.alg;
  let signingAlg: 'RS256' | 'ES256' | undefined;
  if (isSigningAlg(alg)) {
    signingAlg = alg;
    pass({ id: 'alg', label: 'Algorithm', detail: `${alg} is one of the algorithms this issuer uses.` });
  } else if (typeof alg === 'string' && alg.toLowerCase() === 'none') {
    fail({ id: 'alg', label: 'Algorithm', detail: 'The token isn’t signed (`alg: none`).', badToken: 'alg-none' });
  } else if (typeof alg === 'string' && /^HS/.test(alg)) {
    fail({
      id: 'alg',
      label: 'Algorithm',
      detail: `${alg} uses a shared secret, but this issuer only signs with RS256 and ES256.`,
      badToken: 'algorithm-confusion',
    });
  } else {
    fail({ id: 'alg', label: 'Algorithm', detail: `${JSON.stringify(alg)} isn’t RS256 or ES256.` });
  }

  // Key: looked up in the Issuer's JWKS only. An embedded `jwk` is never used.
  let key: JWK | undefined;
  if (signingAlg) {
    const kid = header.kid;
    const candidates = keys.filter((k) => (kid === undefined ? true : k.kid === kid));
    key = candidates.find((k) => k.alg === signingAlg);
    if (key) {
      pass({
        id: 'key',
        label: 'Key',
        detail: kid === undefined ? `There’s no \`kid\`, so this was checked with this issuer’s ${signingAlg} key.` : `\`${String(kid)}\` is in the JWKS.`,
      });
    } else if (candidates.length > 0) {
      fail({ id: 'key', label: 'Key', detail: `\`${String(kid)}\` is this issuer’s ${candidates[0]!.alg} key, but \`alg\` says ${signingAlg}.` });
    } else if (header.jwk !== undefined) {
      fail({
        id: 'key',
        label: 'Key',
        detail: `\`${String(kid)}\` isn’t in the JWKS. The header includes its own key, but that should never be trusted.`,
        badToken: 'embedded-key',
      });
    } else {
      fail({ id: 'key', label: 'Key', detail: `\`${String(kid)}\` isn’t in the JWKS.`, badToken: 'unknown-key' });
    }
  } else {
    checks.push({ id: 'key', label: 'Key', status: 'skip', detail: 'Not looked up, since the algorithm isn’t allowed.' });
  }

  // Signature.
  if (signingAlg && key) {
    if (await verifySignature(signingAlg, key, `${h}.${p}`, s)) {
      pass({ id: 'signature', label: 'Signature', detail: 'Matches the header and payload.' });
    } else {
      fail({
        id: 'signature',
        label: 'Signature',
        detail: 'Doesn’t match. Either the header or payload was changed after signing, or it was signed with a different key.',
        badToken: 'tampered-payload',
      });
    }
  } else {
    checks.push({ id: 'signature', label: 'Signature', status: 'skip', detail: 'Not checked, since there’s no trusted key to check it with.' });
  }

  // Issuer: compared exactly.
  const iss = payload.iss;
  if (iss === issuer) {
    pass({ id: 'iss', label: 'Issuer', detail: `\`${issuer}\`` });
  } else if (typeof iss === 'string' && iss.replace(/\/+$/, '').toLowerCase() === issuer.toLowerCase()) {
    fail({ id: 'iss', label: 'Issuer', detail: `\`${iss}\` isn’t exactly \`${issuer}\`.`, badToken: 'lookalike-issuer' });
  } else {
    fail({ id: 'iss', label: 'Issuer', detail: `${iss === undefined ? 'Missing' : `\`${String(iss)}\``}, but should be \`${issuer}\`.` });
  }

  // Expiry.
  const exp = payload.exp;
  if (exp === undefined) {
    fail({ id: 'exp', label: 'Expiry', detail: 'There’s no `exp` claim, but ID tokens must have one.', badToken: 'no-expiry' });
  } else if (typeof exp !== 'number') {
    fail({ id: 'exp', label: 'Expiry', detail: '`exp` isn’t a number.' });
  } else if (exp + skew < now) {
    fail({ id: 'exp', label: 'Expiry', detail: `Expired ${describeTime(exp, now)}.`, badToken: 'expired' });
  } else {
    pass({ id: 'exp', label: 'Expiry', detail: `Expires ${describeTime(exp, now)}.` });
  }

  // Not before / issued at.
  const future = (['nbf', 'iat'] as const).filter((claim) => typeof payload[claim] === 'number' && (payload[claim] as number) - skew > now);
  const notNumbers = (['nbf', 'iat'] as const).filter((claim) => claim in payload && typeof payload[claim] !== 'number');
  if (notNumbers.length > 0) {
    fail({ id: 'nbf', label: 'Not before', detail: `${notNumbers.map((c) => `\`${c}\``).join(' and ')} must be a number.` });
  } else if (future.length > 0) {
    const first = payload[future[0]!] as number;
    fail({
      id: 'nbf',
      label: 'Not before',
      detail: `${future.map((c) => `\`${c}\``).join(' and ')} ${future.length > 1 ? 'are' : 'is'} ${describeTime(first, now)}.`,
      badToken: 'not-yet-valid',
    });
  } else {
    pass({ id: 'nbf', label: 'Not before', detail: 'Already valid.' });
  }

  // Only the relying party can check these.
  checks.push({
    id: 'aud',
    label: 'Audience',
    status: 'info',
    detail: `${payload.aud === undefined ? 'Missing' : `\`${JSON.stringify(payload.aud)}\``}. Not checked, since only the relying party knows its client ID.`,
  });
  checks.push({
    id: 'nonce',
    label: 'Nonce',
    status: 'info',
    detail: `${payload.nonce === undefined ? 'None' : `\`${String(payload.nonce)}\``}. Not checked, since only the relying party knows which nonce it sent.`,
  });

  const failed = checks.filter((c) => c.status === 'fail');
  return { valid: failed.length === 0, checks, badToken: failed.find((c) => c.badToken)?.badToken, header, payload };
}
