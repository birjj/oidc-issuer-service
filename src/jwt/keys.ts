// CryptoKeys for minting: the Issuer's own keys (bundled, since they are
// public anyway) and throwaway keys that exist only in this browser session.
import type { JWK } from 'jose';
import privateJwks from '../../keys/private-jwks.json' with { type: 'json' };
import { keyForAlg, toPublicJwk, type IssuerJwks, type SigningAlg } from '../issuer/keys.ts';

export const ISSUER_JWKS = privateJwks as IssuerJwks;

export const ALGORITHMS: Record<SigningAlg, { import: RsaHashedImportParams | EcKeyImportParams; sign: AlgorithmIdentifier | EcdsaParams }> = {
  RS256: {
    import: { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    sign: { name: 'RSASSA-PKCS1-v1_5' },
  },
  ES256: {
    import: { name: 'ECDSA', namedCurve: 'P-256' },
    sign: { name: 'ECDSA', hash: 'SHA-256' },
  },
};

export function isSigningAlg(alg: unknown): alg is SigningAlg {
  return alg === 'RS256' || alg === 'ES256';
}

const issuerKeys = new Map<SigningAlg, Promise<CryptoKey>>();

export function issuerSigningKey(alg: SigningAlg): Promise<CryptoKey> {
  let key = issuerKeys.get(alg);
  if (!key) {
    const { kid: _kid, use: _use, ...jwk } = keyForAlg(ISSUER_JWKS, alg);
    key = crypto.subtle.importKey('jwk', jwk as JsonWebKey, ALGORITHMS[alg].import, false, ['sign']);
    issuerKeys.set(alg, key);
  }
  return key;
}

/** The Issuer's public keys, as published in its JWKS. */
export function issuerPublicJwks(): JWK[] {
  return ISSUER_JWKS.keys.map(toPublicJwk);
}

let publicPem: Promise<string> | undefined;

/**
 * The Issuer's RSA public key as a PEM file: what an attacker downloads and
 * uses as an HMAC secret in the algorithm confusion Bad Token.
 */
export function issuerPublicKeyPem(): Promise<string> {
  publicPem ??= (async () => {
    const { kty, n, e } = keyForAlg(ISSUER_JWKS, 'RS256');
    const key = await crypto.subtle.importKey('jwk', { kty, n, e } as JsonWebKey, ALGORITHMS.RS256.import, true, ['verify']);
    const der = new Uint8Array(await crypto.subtle.exportKey('spki', key));
    let binary = '';
    for (const byte of der) binary += String.fromCharCode(byte);
    const lines = btoa(binary).match(/.{1,64}/g) ?? [];
    return `-----BEGIN PUBLIC KEY-----\n${lines.join('\n')}\n-----END PUBLIC KEY-----\n`;
  })();
  return publicPem;
}

export interface ThrowawayKey {
  kid: string;
  privateKey: CryptoKey;
  publicJwk: JWK;
}

export type ThrowawayKeys = Record<SigningAlg, ThrowawayKey>;

let throwaway: Promise<ThrowawayKeys> | undefined;

/** One RS256 and one ES256 key that are not in the Issuer's JWKS. Made once per session. */
export function throwawayKeys(): Promise<ThrowawayKeys> {
  throwaway ??= (async () => {
    const make = async (alg: SigningAlg): Promise<ThrowawayKey> => {
      const params =
        alg === 'RS256'
          ? { ...(ALGORITHMS.RS256.import as RsaHashedImportParams), modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }
          : ALGORITHMS.ES256.import;
      const pair = (await crypto.subtle.generateKey(params, true, ['sign', 'verify'])) as CryptoKeyPair;
      const suffix = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0')).join('');
      const kid = `throwaway-${alg.toLowerCase()}-${suffix}`;
      const exported = (await crypto.subtle.exportKey('jwk', pair.publicKey)) as JWK;
      const publicJwk: JWK =
        alg === 'RS256'
          ? { kty: 'RSA', n: exported.n, e: exported.e, kid, alg }
          : { kty: 'EC', crv: 'P-256', x: exported.x, y: exported.y, kid, alg };
      return { kid, privateKey: pair.privateKey, publicJwk };
    };
    const [rs, es] = await Promise.all([make('RS256'), make('ES256')]);
    return { RS256: rs, ES256: es };
  })();
  return throwaway;
}
