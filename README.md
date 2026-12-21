# OIDC test issuer

A deliberately insecure OpenID Connect issuer for testing relying parties: write any claims, get them signed, and see what your relying party accepts. It is a fully static site.

> [!WARNING]
> **Anyone can mint tokens for this issuer.** Its private keys are committed to this repository and published on the site. Never trust it in a real account, cloud role or production system. See [ADR 0001](docs/adr/0001-shared-issuer-with-published-private-key.md) for why.

## What it serves

| Path | What |
|---|---|
| `/.well-known/openid-configuration` | OpenID Provider metadata (implicit flow only, so no token endpoint) |
| `/.well-known/jwks.json` | The public keys: one RS256 key and one ES256 key, named `jfagerberg-rs256` and `jfagerberg-es256` |
| `/private-jwks.json` | The matching private keys, so you can mint tokens with any JWT library |
| `/authorize` | The authorization endpoint (minting UI still to come) |

## Development

```sh
npm install
npm run dev        # http://localhost:5173 is the issuer
npm test           # unit tests, plus a build served the way Netlify serves it
npm run typecheck
npm run build      # writes dist/
```

## Issuer URL

Relying parties compare `iss` character for character, so the issuer URL is baked into the build. It never has a trailing slash. In order of priority it is:

1. `ISSUER`, if set.
2. On Netlify: `URL` for production deploys, and `DEPLOY_PRIME_URL` for previews and branch deploys.
3. `http://localhost:5173`.

## Deploying

The site deploys to Netlify as-is: `netlify.toml` sets the build, and `public/_headers` serves the metadata as `application/json` with CORS. After adding the custom domain (e.g. `oidc.jfagerberg.me`) and making it primary, redeploy so the documents carry the new issuer URL. To pin it regardless, set `ISSUER` in the site's environment variables.

## Keys

`keys/private-jwks.json` was generated once with `npm run keys:generate` and is meant to be permanent. Rotating it gains nothing, since the keys are public anyway, and it would break relying parties that have cached the JWKS.

## Docs

- [GLOSSARY.md](GLOSSARY.md): the project's vocabulary (Issuer, Claim Set, Minting, Trap…)
- [docs/adr](docs/adr): decisions and why
- [docs/design.md](docs/design.md): the agreed UI design, including the Traps' copy
