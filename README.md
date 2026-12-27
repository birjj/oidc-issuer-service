# OIDC test issuer

A deliberately insecure OpenID Connect issuer for testing relying parties: point your app's login at it (with the implicit flow), or write any claims and get them signed, and see what your relying party accepts. It is a fully static site.

> [!WARNING]
> **Anyone can mint tokens for this issuer.** Its private keys are committed to this repository and published on the site. Never trust it in a real account, cloud role or production system. See [ADR 0001](docs/adr/0001-shared-issuer-with-published-private-key.md) for why.

## What it does

- **Front page** (`/`): what the issuer is and the two ways to use it, with the settings for your app and an example login.
- **Mint** (`/mint`): edit a header and a Claim Set as JSON, pick how the token is signed, and copy the token. It is re-signed on every edit. Presets give GitHub Actions, GitLab CI and Kubernetes-shaped claims, and a share link keeps the whole state in the URL fragment.
- **Bad tokens** (`/bad-tokens`): a catalogue of eleven mistakes that are easy to make when validating ID tokens (accepting expired tokens, `alg: none`, algorithm confusion, an embedded key…). Each comes with a freshly minted token a careful relying party rejects, and what careful and vulnerable relying parties do.
- **Learn** (`/how-oidc-works`): an explainer on what a token is, how an app checks one, and how it travels in each flow.
- **Every key explains itself**: click a dotted-underlined key such as `iat` or `kid`, in any editor or decoded token, for what it means and where it is defined.
- **Authorization Requests** (`/authorize`): relying parties can log in against this issuer with the implicit flow (`response_type=id_token`, `response_mode` `fragment` or `form_post`). The page fills in `aud` from `client_id` and the request's `nonce`, and sends nothing back until you click. Any `redirect_uri` is accepted.
- **Verify** (`/verify`): checks a token against this issuer's JWKS and names the Bad Token behind a rejection.

Signing happens in the browser with WebCrypto; there is no server. The pages are prerendered with [Astro](https://astro.build), and only the tools run as Preact islands ([ADR 0002](docs/adr/0002-prerender-with-astro.md)).

## What it serves

| Path | What |
|---|---|
| `/.well-known/openid-configuration` | OpenID Provider metadata (implicit flow only, so no token endpoint) |
| `/.well-known/jwks.json` | The public keys: one RS256 key and one ES256 key, named `jfagerberg-rs256` and `jfagerberg-es256` |
| `/private-jwks.json` | The matching private keys, so you can mint tokens with any JWT library |
| `/authorize` | The authorization endpoint: implicit flow, GET only |
| `/mint` | The Mint tool |
| `/verify` | The Verifier |
| `/how-oidc-works` | The explainer |
| `/bad-tokens` | The Bad Tokens catalogue (`/traps` redirects here) |

## Development

```sh
npm install
npm run dev        # Astro's dev server; http://localhost:5173 is the issuer
npm test           # unit tests, plus a build served the way Netlify serves it
npm run test:e2e   # browser tests: a real implicit-flow login checked by openid-client
npm run typecheck
npm run build      # writes dist/
npm run preview    # serves dist/ at http://localhost:5173 with Netlify's headers and rewrites
```

The browser tests need Playwright with Chromium, which is not a dependency: they use the copy in `node_modules` if there is one, then `PLAYWRIGHT_MODULE` (a folder containing `node_modules/playwright`), then `/opt/node-tools`, and are skipped when none is found.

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

- [GLOSSARY.md](GLOSSARY.md): the project's vocabulary (Issuer, Claim Set, Minting, Bad Token…)
- [docs/adr](docs/adr): decisions and why
- [docs/design.md](docs/design.md): the agreed UI design, including the Bad Tokens' copy
