# Design

The agreed design for the site, from five rounds of mockups on the design canvas (https://claude.ai/artifact/YZZoSgKTNEpNwFm3taV2dr). The canvas shows the Mint page and `/authorize`; this file records the decisions so they outlive it.

## Rules

1. **One tool per page.** Mint, `/authorize` and `/verify` are tools; the Traps catalogue is a page of its own, `/traps`. Mint and `/authorize` use the full width (max 1120 px); `/verify` and `/traps` are a single centered column (max 820 px).
2. **Input and output are separate boxes, side by side.** One card holds the inputs (Presets, Header, Payload, Signature); the token is shown in its own card to the right and stays in view while the inputs scroll. Below 900 px they stack, token below. Both cards look the same: being separate is enough.
3. **The input follows the token's structure.** Header and Payload are JSON editors. Signature is UI, not JSON: a "Signed with" key picker. The computed signature appears only in the token.
4. **Each part has a colour.** Header amber, Payload blue, Signature green, in the section labels, the JSON values and the token segments, including the token typed or pasted into `/verify`. The token card has a small legend.
5. **Blue means do or follow; red means danger.** Red is only for the warning, the lines that make a Trap's token bad, and what a vulnerable relying party does.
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
  1. Header bar: wordmark and nav (Mint, Verify, Traps).
  2. The title, then the one-line warning.
  3. Left, the input card: Preset pills (Minimal, GitHub Actions, GitLab CI, Kubernetes service account; Minimal is selected on a fresh page), then Header, Payload and Signature.
  4. On the right, the token card: the coloured token with its legend, and the actions (Verify this token, Copy share link, Copy token).
  5. Footer links: Discovery document, JWKS, Private keys, Source.
- **`/authorize`:** the same input and token cards. Above the inputs are three facts about the request: where it returns to, the response type and mode, and `state`. `aud` and `nonce` are filled in from the request and marked. The actions are "Deny and return an error", Copy token, and "Mint and return to <host>".
- **`/verify`:** verifies this Issuer's tokens only, and names the Trap behind a rejection. Built in the same language without a mockup: a token box, then a verdict card ("Valid token" in green, or "Rejected: <Trap>" in red with the Trap linked) listing each check (algorithm, key, signature, issuer, expiry, not before; audience and nonce are shown but left to the relying party), then the decoded header and payload. "Verify this token" on the Mint page opens it with `#token=`.
- **`/traps`:** the Traps catalogue, below. Neither Mint nor `/authorize` has a Trap picker: "Edit" on a Trap opens Mint with its token, and a short note there names the Trap until the Author edits.

## Traps catalogue

`/traps` is a catalogue of mistakes that are easy to make when validating ID tokens. It has no index: after the title and a one-line intro come two groups, each a heading with a one-line lead:
- **Claims:** "Signed properly by this issuer, but one claim is wrong."
- **Signature:** "The claims are fine, but the signature can’t be trusted."

Each Trap is a card:
1. The name and its one-line description.
2. An excerpt of just the lines that make the token bad, under small part labels (Header, Payload, Signature). Bad lines have a red tint and a red left rule; each line can carry a grey hint ("expired 60 min ago", "not in the JWKS", `signed as "test-subject"`).
3. Its actions: Verify, Edit (opens it in Mint), and Copy token. The token itself is not shown.
4. The plain explanation.
5. "A careful relying party" and "A vulnerable one" side by side (stacked on a phone), the latter in red.

Every token is minted when the page opens, from the Minimal Preset with fresh times, so it is always current. Each Trap starts from a clean token (correct `iss`, fresh times, the issuer's RS256 key), so it shows one flaw only. `/traps#<id>` links to a Trap; the Verifier links there when it names one.

### Claims

#### Expired

`exp` is an hour in the past.

Every ID token carries an expiry time (`exp`, in seconds since 1970). Expiry limits the damage when a token leaks: a stolen token stops working soon after.

- **What good looks like:** Rejects the token. A small allowance for clock skew (a minute or two) is fine; an hour is not.
- **What bad looks like:** Accepts it, because it never checks `exp` or allows a huge leeway. A token that leaked last week still works.

#### Not yet valid

`nbf` and `iat` are an hour in the future.

`nbf` (“not before”) says when a token becomes valid, and `iat` when it was issued. A token from the future means the token or the issuer’s clock is wrong.

- **What good looks like:** Rejects it until `nbf` has passed, allowing a little clock skew.
- **What bad looks like:** Checks only `exp`, so tokens are accepted before they were meant to be used.

#### No expiry

The token has no `exp` claim.

OpenID Connect requires `exp` in every ID token. Without it, nothing limits how long the token can be used.

- **What good looks like:** Rejects it as malformed.
- **What bad looks like:** Treats a missing `exp` as “no limit” and accepts the token forever. Some libraries only check `exp` when it is present.

#### Wrong audience

`aud` names a different service.

`aud` says who the token is for. One issuer serves many relying parties, and a token minted for one must not open another.

- **What good looks like:** Requires its own client ID in `aud` and rejects everything else.
- **What bad looks like:** Never checks `aud`, so any token from this issuer works, including one meant for a different app.

#### Lookalike issuer

`iss` is `https://oidc.jfagerberg.me/`: this issuer’s URL with a trailing slash.

A relying party is set up to trust one issuer, given as a URL: the one it fetches `/.well-known/openid-configuration` from, which that document’s `issuer` must repeat exactly. Every token’s `iss` must equal that URL character for character. Here that is `https://oidc.jfagerberg.me`, so `https://oidc.jfagerberg.me/` is a different issuer, even though it looks the same.

- **What good looks like:** Compares `iss` with the issuer URL it trusts as an exact string, and rejects the token.
- **What bad looks like:** Normalises URLs, checks only a prefix, or skips `iss` because the signature verified.

#### Nonce mismatch

`nonce` differs from the one sent in the Authorization Request.

In a browser login the relying party sends a random `nonce` and expects it back in the ID token. That ties the token to this login, so a token captured from another login cannot be replayed.

- **What good looks like:** Rejects tokens whose `nonce` does not match the one it stored for this login.
- **What bad looks like:** Ignores `nonce`, so anyone holding a valid ID token from another login can sign in with it.

### Signature

#### Tampered payload

A claim was changed after the token was signed.

The signature covers the header and the payload. Change one character and the signature no longer matches. This is the most basic check there is.

- **What good looks like:** Verifies the signature and rejects the token.
- **What bad looks like:** Reads the claims without verifying the token, for example by calling a decode function instead of verify.

#### alg: none

The header says `"alg": "none"` and the signature is empty.

The JWT spec defines an “unsecured” algorithm, `none`, with no signature at all. It has no place in OpenID Connect: ID tokens are always signed.

- **What good looks like:** Rejects it. Only the algorithms it expects (here RS256 or ES256) are allowed.
- **What bad looks like:** Honours `none` from the header and accepts a token anyone could have written.

#### Algorithm confusion

Signed with HS256, using this issuer’s public key as the HMAC secret.

RS256 signs with a private key and verifies with a public one. HS256 uses one shared secret for both. If a validator lets the token choose the algorithm, it may check an HS256 signature using the RSA public key as the secret, and that key is public.

- **What good looks like:** Decides the algorithm from its own configuration or the key’s type, never from the token, and rejects the token.
- **What bad looks like:** Trusts `alg` from the header, so anyone who downloads the public key can forge tokens. This was CVE-2015-9235 in jsonwebtoken.

#### Unknown key

Signed with a throwaway key whose `kid` is not in the JWKS.

`kid` tells the validator which of the issuer’s published keys (the JWKS) to use. A key that is not in the JWKS is not the issuer’s.

- **What good looks like:** Looks up `kid` in the JWKS, finds nothing (after at most one refresh), and rejects the token.
- **What bad looks like:** Skips verification when no key matches, or fetches the key from wherever the token points.

#### Embedded key

The header carries its own public key (`jwk`) and is signed with it.

The JWS spec lets a header carry a public key. Verifying with that key only proves the token was signed by whoever wrote it.

- **What good looks like:** Ignores keys inside the token and uses only the issuer’s JWKS.
- **What bad looks like:** Verifies with the embedded key, so anyone can sign anything. This was CVE-2018-0114 in node-jose.
