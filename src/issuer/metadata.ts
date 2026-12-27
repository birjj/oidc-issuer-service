import type { JWK } from 'jose';
import { SIGNING_ALGS, toPublicJwk, type IssuerJwks } from './keys.ts';

/** Where the Issuer serves each of its documents, relative to the Issuer URL. */
export const PATHS = {
  discovery: '/.well-known/openid-configuration',
  jwks: '/.well-known/jwks.json',
  privateJwks: '/private-jwks.json',
  authorize: '/authorize',
  mint: '/mint',
  verify: '/verify',
  badTokens: '/bad-tokens',
  guide: '/how-oidc-works',
} as const;

/**
 * The OpenID Provider metadata (OpenID Connect Discovery 1.0, section 3).
 *
 * The Issuer only supports the implicit flow (ID tokens straight from the
 * authorization endpoint), so it has no token endpoint.
 */
export function discoveryDocument(issuer: string) {
  return {
    issuer,
    authorization_endpoint: issuer + PATHS.authorize,
    jwks_uri: issuer + PATHS.jwks,
    response_types_supported: ['id_token'],
    response_modes_supported: ['fragment', 'form_post'],
    grant_types_supported: ['implicit'],
    subject_types_supported: ['public'],
    id_token_signing_alg_values_supported: [...SIGNING_ALGS],
    scopes_supported: ['openid', 'profile', 'email'],
    claims_parameter_supported: false,
    request_parameter_supported: false,
    request_uri_parameter_supported: false,
    service_documentation: issuer + '/',
  };
}

/** The JWKS relying parties verify Tokens with: public members only. */
export function publicJwks(jwks: IssuerJwks): { keys: JWK[] } {
  return { keys: jwks.keys.map(toPublicJwk) };
}

/** The private keys, published on purpose so anyone can mint offline. */
export function publishedPrivateJwks(issuer: string, jwks: IssuerJwks) {
  return {
    warning:
      `These are the private signing keys of ${issuer}. They are public on purpose, ` +
      'so that anyone can mint tokens for this issuer. Never trust it in a real system.',
    keys: jwks.keys,
  };
}

/** Every static file the Issuer serves, keyed by path without the leading slash. */
export function issuerFiles(issuer: string, jwks: IssuerJwks): Record<string, string> {
  const json = (value: unknown) => JSON.stringify(value, null, 2) + '\n';
  return {
    [PATHS.discovery.slice(1)]: json(discoveryDocument(issuer)),
    [PATHS.jwks.slice(1)]: json(publicJwks(jwks)),
    [PATHS.privateJwks.slice(1)]: json(publishedPrivateJwks(issuer, jwks)),
  };
}
