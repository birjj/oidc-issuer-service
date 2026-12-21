# Design

The agreed design for the site, from five rounds of mockups on the design canvas (https://claude.ai/artifact/YZZoSgKTNEpNwFm3taV2dr). The canvas shows the Mint page and `/authorize`; this file records the decisions so they outlive it.

## Rules

1. **One tool per page.** Mint, `/authorize` and `/verify` are tools; the Bad Tokens catalogue is a page of its own, `/bad-tokens`. Mint and `/authorize` use the full width (max 1120 px); `/verify` and `/bad-tokens` are a single centered column (max 820 px).
2. **Input and output are separate boxes, side by side.** One card holds the inputs (Presets, Header, Payload, Signature); the token is shown in its own card to the right and stays in view while the inputs scroll. Below 900 px they stack, token below. Both cards look the same: being separate is enough.
3. **The input follows the token's structure.** Header and Payload are JSON editors. Signature is UI, not JSON: a "Signed with" key picker. The computed signature appears only in the token.
4. **Each part has a colour.** Header amber, Payload blue, Signature green, in the section labels, the JSON values and the token segments, including the token typed or pasted into `/verify`. The token card has a small legend.
5. **Blue means do or follow; red means danger.** Red is only for the warning, the lines that make a Bad Token bad, and what a vulnerable relying party does.
6. **The token is always live.** There is no Mint button: the token is re-signed on every edit. The primary button (Copy token, or Mint and return on `/authorize`) always comes last.
7. **Say less.** The title is just "Mint an OIDC token", with no subheader. No labels that explain the obvious (claim counts, "every field can be edited"). No line numbers in the editors. Small grey hints next to claims are fine where they help: a readable time next to `iat`/`exp`, and "from client_id" or "from the request" on `/authorize`.
8. **Keys explain themselves.** Every top-level header member and claim with a known meaning has a dashed underline under its name (not its quotes). Clicking it (pointer cursor; in an editor it does not move the caret) opens a small popover: the key, what it stands for, one or two plain sentences, and where it is defined. Escape, pressing anywhere else (it closes on the press, not the release), typing, or scrolling the key out of view closes it; otherwise it follows the key. Keys the site doesn't know are left plain. The copy lives in `src/claims/glossary.ts`.

## Tokens

- **Type:** Inter for UI and prose, JetBrains Mono for anything that ends up in a token.
- **Neutrals:** ink `#0F1115`, text `#2B2F36`, muted `#636B78`, page `#F6F7F9`, card `#FFFFFF`, lines `#E3E6EB` / `#DADDE3`.
- **Accent:** `#3355E0`. Danger `#C9302C` (ink `#A3221D`, tint `#FDF3F2`, line `#F0C5C2`).
- **Parts:** Header `#A14E00` (dot `#D97706`), Payload `#2453D6`, Signature `#047857` (dot `#059669`).
- **Shape:** card radius 16, box 10, control 9, pill fully round. Controls 28–40 px tall.

## Pages

- **`/` (Mint):**
  1. Header bar: a white bar across the whole page that stays at the top while scrolling, with the wordmark (three dots in the part colours, then the host) and the nav (Mint, Verify, Bad tokens). Every link has a grey background on hover, and the current one always has it. Below 440 px only the dots are shown.
  2. The title, then the one-line warning.
  3. Left, the input card: Preset pills (Minimal, GitHub Actions, GitLab CI, Kubernetes service account; Minimal is selected on a fresh page), then Header, Payload and Signature.
  4. On the right, the token card: the coloured token with its legend, and the actions (Verify this token, Copy share link, Copy token).
  5. Footer links: Discovery document, JWKS, Private keys, Source.
- **`/authorize`:** the same input and token cards. Above the inputs are three facts about the request: where it returns to, the response type and mode, and `state`. `aud` and `nonce` are filled in from the request and marked. The actions are "Deny and return an error", Copy token, and "Mint and return to <host>".
- **`/verify`:** verifies this Issuer's tokens only, and names the Bad Token behind a rejection. Built in the same language without a mockup: a token box, then a verdict card ("Valid token" in green, or "Rejected: <Bad Token>" in red with the Bad Token linked) listing each check (algorithm, key, signature, issuer, expiry, not before; audience and nonce are shown but left to the relying party), then the decoded header and payload. "Verify this token" on the Mint page opens it with `#token=`.
- **`/bad-tokens`:** the Bad Tokens catalogue, below. Neither Mint nor `/authorize` has a Bad Token picker: "Edit" on a Bad Token opens Mint with its token, and a short note there names the Bad Token until the Author edits.

## Bad Tokens catalogue

`/bad-tokens` is a catalogue of tokens that a relying party should reject, each with a mistake that is easy to miss. The old URL, `/traps`, redirects there. It has no index: after the title (with no subheader, like the other pages) come two groups, each a heading with a one-line lead:
- **Claims:** "These are signed correctly by this issuer, but one of the claims is wrong."
- **Signature:** "The claims look fine here, but the signature can’t be trusted."

Each Bad Token is a card:
1. The name and its one-line description.
2. An excerpt of just the lines that make the token bad, under small part labels (Header, Payload, Signature). Bad lines have a red tint and a red left rule; each line can carry a grey hint ("expired 60 min ago", "not in the JWKS", `signed as "test-subject"`).
3. Its actions: Verify, Edit (opens it in Mint), and Copy token. The token itself is not shown.
4. The plain explanation.
5. "A careful relying party" and "A vulnerable one" side by side (stacked on a phone), the latter in red.

Every token is minted when the page opens, from the Minimal Preset with fresh times, so it is always current. Each Bad Token starts from a clean token (correct `iss`, fresh times, the issuer's RS256 key), so it shows one flaw only. `/bad-tokens#<id>` links to a Bad Token; the Verifier links there when it names one.

### Claims

#### Expired

`exp` is an hour in the past.

`exp` is when the token expires, in seconds since 1970. It’s there to limit the damage if a token leaks, since a stolen token stops working once that time has passed.

- **What good looks like:** Rejects the token. Allowing a minute or two for clock skew is fine, but an hour is too much.
- **What bad looks like:** Accepts it, either because it never checks `exp` or because it allows way too much leeway. A token that leaked last week might still work.

#### Not yet valid

`nbf` and `iat` are an hour in the future.

`nbf` (“not before”) is when the token becomes valid, and `iat` is when it was issued. If those are in the future, then either the token or somebody’s clock is wrong.

- **What good looks like:** Rejects it until `nbf` has passed (give or take a little clock skew).
- **What bad looks like:** Only checks `exp`, and therefore accepts tokens before they were meant to be used.

#### No expiry

The token has no `exp` claim.

OpenID Connect requires `exp` in every ID token, since there’s otherwise no limit to how long the token can be used.

- **What good looks like:** Rejects it, since a required claim is missing.
- **What bad looks like:** Treats a missing `exp` as “no limit” and accepts the token forever. Watch out for this one, since some libraries only check `exp` if it’s there.

#### Wrong audience

`aud` names a different service.

`aud` is who the token is meant for. The same issuer can serve many relying parties, and a token minted for one of them shouldn’t give access to the others.

- **What good looks like:** Requires its own client ID to be in `aud`, and rejects everything else.
- **What bad looks like:** Never checks `aud`, so any token from this issuer will do (even one that was meant for a completely different app).

#### Lookalike issuer

`iss` is `https://oidc.jfagerberg.me/`, which is this issuer’s URL with a trailing slash.

A relying party is configured to trust a specific issuer URL, which is also where it fetches `/.well-known/openid-configuration` from (and the `issuer` in that document has to match it). The `iss` of every token must then be the same URL, character for character. Here that’s `https://oidc.jfagerberg.me`, so even though `https://oidc.jfagerberg.me/` looks like the same thing, it counts as a different issuer.

- **What good looks like:** Compares `iss` to the issuer URL it trusts as an exact string, and rejects the token.
- **What bad looks like:** Normalizes the URLs first, only checks the prefix, or skips `iss` entirely because the signature was valid.

#### Nonce mismatch

`nonce` isn’t the one that was sent in the Authorization Request.

When logging in through the browser, the relying party sends a random `nonce` and expects to get the same one back in the ID token. This ties the token to that specific login, so a token captured from another login can’t be replayed.

- **What good looks like:** Rejects the token if its `nonce` doesn’t match the one it stored for this login.
- **What bad looks like:** Ignores `nonce`, so anyone who gets hold of a valid ID token from another login can sign in with it.

### Signature

#### Tampered payload

A claim was changed after the token was signed.

The signature covers both the header and the payload, so it stops matching if even a single character is changed. This is the most basic check there is.

- **What good looks like:** Verifies the signature, and rejects the token because it doesn’t match.
- **What bad looks like:** Reads the claims without ever verifying the token, e.g. by calling a library’s decode function instead of its verify function.

#### alg: none

The header says `"alg": "none"` and the signature is empty.

The JWT spec defines an “unsecured” algorithm called `none`, which means that there’s no signature at all. OpenID Connect only allows it in one narrow case (the code flow, and only if the client explicitly asked for it when registering), so you almost certainly don’t want to accept it.

- **What good looks like:** Rejects it, since it only allows the algorithms it expects (here RS256 or ES256).
- **What bad looks like:** Sees `none` in the header and skips the signature check, so it accepts a token that anyone could have written.

#### Algorithm confusion

Signed with HS256, using this issuer’s public key as the HMAC secret.

RS256 signs with a private key and verifies with a public one, while HS256 uses the same secret for both. If the relying party lets the token choose the algorithm, it can be tricked into checking an HS256 signature with the RSA public key as the secret - and everybody has access to the public key.

- **What good looks like:** Picks the algorithm based on its own configuration or the type of the key (never based on the token), and rejects the token.
- **What bad looks like:** Trusts `alg` from the header, so anyone who downloads the public key can forge tokens. This happened to jsonwebtoken in CVE-2015-9235.

#### Unknown key

Signed with a throwaway key whose `kid` isn’t in the JWKS.

`kid` tells the relying party which of the issuer’s published keys (the JWKS) to verify with. If the key isn’t in there, then it isn’t one of the issuer’s.

- **What good looks like:** Looks for `kid` in the JWKS, doesn’t find it (even after refreshing the JWKS, at most once), and rejects the token.
- **What bad looks like:** Skips verification when it can’t find the key, or fetches the key from wherever the token tells it to.

#### Embedded key

The header includes its own public key (`jwk`), and the token is signed with the matching private key.

The JWS spec allows the header to include a public key. Verifying with that key doesn’t tell you much though, since it only proves that the token was signed by whoever wrote it.

- **What good looks like:** Ignores any keys inside the token, and only uses the ones in the issuer’s JWKS.
- **What bad looks like:** Verifies with the embedded key, so anyone can sign whatever they want. This happened to node-jose in CVE-2018-0114.
