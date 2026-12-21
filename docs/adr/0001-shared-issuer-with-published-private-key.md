# One shared Issuer whose private key is published

The Issuer signs any Claim Set for anyone, so keeping its private key secret would protect nothing. We publish the key openly and do all Minting in the browser (or anywhere else, offline). The whole Issuer can therefore be a static site with no server-side code. Anyone can mint a Token for this Issuer, so no real system should ever trust it; the site and README say so prominently.

## Considered Options

- **Per-Author Issuers with the public key in the URL** (`/k/<key>/`). Gives real isolation between Authors. Rejected because every possible path needs its own discovery document and JWKS, which needs an edge function. The URL also limits keys to P-256, because an RSA key would push the URL past AWS's 255-character limit. That means no RS256, which Entra and OIDC Discovery require.
- **Per-Author Issuers registered with the Service** (public JWKS stored, URL is `/k/<thumbprint>`). Supports every algorithm, but needs storage, a public write endpoint and a retention policy.
- **Per-Author Issuers derived from a server secret** (`KDF(serverSecret, H(authorSecret))`). Stateless and works with RSA. Rejected because the server must do the Minting, a single master secret protects every Issuer, and deterministic RSA key generation is slow and non-standard.
- **Shared Issuer with a hidden key on a server.** Adds a backend and friction but no security, since anyone can mint through the UI anyway.

## Consequences

- The published key is permanent: rotating it gains nothing and breaks Relying Parties that have cached the JWKS.
- Adding per-Author Issuers later is additive: they would live under their own path prefix.
