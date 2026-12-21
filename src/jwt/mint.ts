// Minting: turning a header, a Claim Set and a way of signing into a Token.
// Done by hand with WebCrypto rather than a JWT library, because several
// Traps need tokens that a well-behaved library refuses to produce.
import { encodeBytes, encodeText } from './base64url.ts';
import { ALGORITHMS, isSigningAlg, issuerPublicKeyPem, issuerSigningKey, throwawayKeys } from './keys.ts';

/** How the signature is made. */
export type SigningMode =
  /** With the Issuer's key for the header's alg. */
  | { kind: 'issuer' }
  /** With a key that is not in the Issuer's JWKS. */
  | { kind: 'throwaway' }
  /** HMAC, using the Issuer's RSA public key (PEM) as the secret. */
  | { kind: 'hmac-public-key' }
  /** No signature at all. */
  | { kind: 'none' }
  /** With the Issuer's key, over an earlier version of the payload. */
  | { kind: 'tampered'; signedPayload: Record<string, unknown> };

export type SigningKind = SigningMode['kind'];

export class MintError extends Error {}

export interface Minted {
  token: string;
  header: string;
  payload: string;
  signature: string;
}

const HMAC_HASHES: Record<string, string> = { HS256: 'SHA-256', HS384: 'SHA-384', HS512: 'SHA-512' };

function signingAlg(header: Record<string, unknown>, what: string) {
  const alg = header.alg;
  if (!isSigningAlg(alg)) {
    throw new MintError(`${what} needs "alg" to be RS256 or ES256, not ${JSON.stringify(alg)}.`);
  }
  return alg;
}

async function sign(alg: 'RS256' | 'ES256', key: CryptoKey, input: string): Promise<string> {
  const signature = await crypto.subtle.sign(ALGORITHMS[alg].sign, key, new TextEncoder().encode(input));
  return encodeBytes(new Uint8Array(signature));
}

export async function mint(
  header: Record<string, unknown>,
  payload: Record<string, unknown>,
  mode: SigningMode,
): Promise<Minted> {
  const h = encodeText(JSON.stringify(header));
  const p = encodeText(JSON.stringify(payload));
  const input = `${h}.${p}`;
  let s: string;

  switch (mode.kind) {
    case 'issuer': {
      const alg = signingAlg(header, 'Signing with the issuer’s key');
      s = await sign(alg, await issuerSigningKey(alg), input);
      break;
    }
    case 'throwaway': {
      const alg = signingAlg(header, 'Signing with a throwaway key');
      s = await sign(alg, (await throwawayKeys())[alg].privateKey, input);
      break;
    }
    case 'hmac-public-key': {
      const hash = HMAC_HASHES[String(header.alg)] ?? 'SHA-256';
      const secret = new TextEncoder().encode(await issuerPublicKeyPem());
      const key = await crypto.subtle.importKey('raw', secret, { name: 'HMAC', hash }, false, ['sign']);
      s = encodeBytes(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(input))));
      break;
    }
    case 'none':
      s = '';
      break;
    case 'tampered': {
      const alg = signingAlg(header, 'Signing with the issuer’s key');
      const signedInput = `${h}.${encodeText(JSON.stringify(mode.signedPayload))}`;
      s = await sign(alg, await issuerSigningKey(alg), signedInput);
      break;
    }
  }

  return { token: `${input}.${s}`, header: h, payload: p, signature: s };
}
