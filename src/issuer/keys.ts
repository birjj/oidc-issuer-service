import type { JWK } from 'jose';

/** The signing algorithms the Issuer publishes a key for. */
export const SIGNING_ALGS = ['RS256', 'ES256'] as const;
export type SigningAlg = (typeof SIGNING_ALGS)[number];

/**
 * The kid of the Issuer's key for an algorithm. Readable and tied to this
 * service rather than computed, e.g. "jfagerberg-rs256".
 */
export function kidFor(alg: SigningAlg): string {
  return `jfagerberg-${alg.toLowerCase()}`;
}

/** One of the Issuer's keys, private members included. */
export type IssuerJwk = JWK & { kid: string; alg: SigningAlg; use: 'sig' };

export interface IssuerJwks {
  keys: IssuerJwk[];
}

/** The members of each key type that are safe to publish. */
const PUBLIC_MEMBERS: Record<string, readonly string[]> = {
  RSA: ['kty', 'n', 'e'],
  EC: ['kty', 'crv', 'x', 'y'],
};

/** Strips a key down to its public members, plus kid, alg and use. */
export function toPublicJwk(jwk: IssuerJwk): JWK {
  const members = PUBLIC_MEMBERS[jwk.kty ?? ''];
  if (!members) {
    throw new Error(`Unsupported key type: ${jwk.kty}`);
  }
  const pub: Record<string, unknown> = {};
  for (const name of [...members, 'kid', 'alg', 'use']) {
    const value = (jwk as Record<string, unknown>)[name];
    if (value !== undefined) pub[name] = value;
  }
  return pub as JWK;
}

/** Finds the Issuer's key for an algorithm. */
export function keyForAlg(jwks: IssuerJwks, alg: SigningAlg): IssuerJwk {
  const key = jwks.keys.find((k) => k.alg === alg);
  if (!key) throw new Error(`The Issuer has no ${alg} key`);
  return key;
}
