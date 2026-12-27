# Design

The agreed design for the site. It was worked out in mockups on a design canvas (https://claude.ai/artifact/J9kRP9iqR4Kc7JKppRRyRo, the page "Tool first, round 5"); this file records the decisions so they outlive it.

## Rules

1. **One tool per page.** Mint, `/authorize` and `/verify` are tools; the Bad Tokens catalogue is a page of its own, `/bad-tokens`. The tool should fit on a laptop screen (1280×800) without scrolling where its content allows it.
2. **One grid.** Every page is at most 1120 px wide, with the same two columns: what you read or edit on the left, the token on the right. Below 1040 px they stack.
3. **Yellow is the token.** Whatever holds a token sits on a yellow panel, with the token itself on white so it stays easy to read. What you edit or read is a white sheet with a thin line around it.
4. **Each part has a colour.** Header brown, Payload blue, Signature plum, in the section labels, the JSON values and the token segments, including the token typed or pasted into `/verify`.
5. **Red means something is wrong.** It is for the warning, the cross icon, and the note next to a line that makes a token bad. The rest of such a line keeps its normal colours on a red tint.
6. **The input follows the token's structure.** Header and Payload are JSON editors. Signature is UI, not JSON: a key picker. The computed signature appears only in the token.
7. **The token is always live.** There is no Mint button: the token is re-signed on every edit. The primary button (Copy token, or Mint and return on `/authorize`) always comes first.
8. **Say less.** No labels that explain the obvious (claim counts, "every field can be edited"). No line numbers in the editors. Small muted hints next to claims are fine where they help: a readable time next to `iat`/`exp`, and "from client_id" or "from the request" on `/authorize`.
9. **Keys explain themselves.** Every top-level header member and claim with a known meaning has a dotted underline under its name (not its quotes). Clicking it (pointer cursor; in an editor it does not move the caret) opens a small popover: the key, what it stands for, one or two plain sentences, and where it is defined. Escape, pressing anywhere else (it closes on the press, not the release), typing, or scrolling the key out of view closes it; otherwise it follows the key. Keys the site doesn't know are left plain. The copy lives in `src/claims/glossary.ts`.
10. **The drawings are the only decoration.** The coin peeks over the token panel on the tools, and each Bad Token has its own character. Everything else stays plain. They are in `src/illustrations`; a Bad Token's drawing is named after its id. The characters of the explainer are in `src/illustrations/cast`.

## Tokens

- **Type:** Fraunces for titles (one weight, cut down to Latin, in `src/fonts`), Figtree for UI and prose, JetBrains Mono for anything that ends up in a token.
- **Neutrals:** ink `#24211D`, muted `#5F5850`, page `#FFFFFF`, lines `#E4DDCF` / `#CDC4B1`.
- **Token:** panel `#FFEFC0`, line `#CDBF98`, coin `#F5CB62`.
- **Danger:** `#B4301B`, tint `#FDE6DE`. Success `#2C6A37`, for a valid token.
- **Parts:** Header `#7D5200`, Payload `#2647AB`, Signature `#8A2A5B`.
- **Shape:** panel radius 16, control 10. Controls are 44 px tall (Preset pills 38 px with a mouse-sized screen).

## Pages

- **`/` (landing page):** what the site is, and how to use it. The tools are elsewhere, so it isn't in the nav: the host (or the coin, on phones) links to it.
  1. The title is there to catch your attention ("Be your own OIDC provider"), and two sentences say what the site is (in bold) and what you can use it for.
  2. Two sheets side by side, one for each way to use it, each with a character and a button. An app can log in with it (the settings to fill in, and an example login where `/verify` plays the app), or you write a token yourself on `/mint`, to debug a system that receives them (a few are named, but the steps fit all of them).
  3. The warning.
  4. Links to the other pages, with a sentence each, in the same order as the nav.

  Share links from when Mint was the front page (`/#s=`) are sent on to `/mint`.
- **`/mint`:**
  1. Header bar: a coin, the host and the nav (Mint, Verify, Learn, Bad tokens), always on one line. On phones the coin stands in for the host.
  2. The title and one or two sentences, centered. They only cover minting, and link to the landing page for how to make an app trust the issuer.
  3. Left, the input sheet: Presets (Minimal, GitHub Actions, GitLab CI, Kubernetes service account; Minimal is selected on a fresh page), Header, Payload and Signature.
  4. On the right, the token panel: the coloured token and the actions (Copy token, Copy share link, Verify this token). It is as tall as the inputs when they fit on the screen, and otherwise stays in view while they scroll.
  5. The warning, centered below both.
  6. Footer links: Discovery document, JWKS, Private keys, Source.
- **`/authorize`:** the same as Mint, with the title naming the client, and an intro that says the app sent you here to log in. Above the Presets are three facts about the request: where it returns to, the response type and mode, and `state`. `aud` and `nonce` are filled in from the request and marked. The actions are "Mint and return to <host>", Copy token, and "Deny and return an error".
- **`/verify`:** verifies this Issuer's tokens only, and names the Bad Token behind a rejection. A token box on a yellow panel, then two sheets: the verdict ("Valid token" in green, or "Rejected: <Bad Token>" with the Bad Token linked in red) with each check (algorithm, key, signature, issuer, expiry, not before; audience and nonce are shown but left to the relying party), and the decoded header and payload. "Verify this token" on the Mint page opens it with `#token=`, and the example login returns to it with `#id_token=`.
- **`/bad-tokens`:** the Bad Tokens catalogue, below. Neither Mint nor `/authorize` has a Bad Token picker: "Edit" on a Bad Token opens Mint with its token, and a short note there names the Bad Token until the Author edits.

- **`/how-oidc-works` (Learn in the nav):** an explainer, from who is involved to how the token travels.
  1. Four characters: you (a laptop), the issuer (a rubber stamp), the ID token (the coin) and the app (a door with a bow tie). Only the token is yellow; everybody else is beige.
  2. What's in an ID token: laid out like Mint, but read-only, with clickable keys. Below it, the claims that the spec defines, in three columns with a few words each.
  3. Where OAuth comes in: why OIDC is built on top of it, and a note (the ID token) and a key (the access token) side by side. They're drawn as what you do with them: you read a note, and use a key. The coin is the character for the ID token, and holds the same note.
  4. The four flows as tabs, so only one is shown at a time (without JavaScript, all of them are). Each has its upsides and downsides, a sequence diagram with three lanes, and what could go wrong (with a laptop in a mask). An arrow between the outer two lanes either stops by the middle one (a dot) or hops over it. What is sent rides along on the arrow, in the middle between the two lanes on the receiver's side, so two things are two drawings: a note (ID token), a key (access token), a ticket (authorization code) and a password field (client secret). They're in `src/illustrations/sent`. The text of a step is next to its arrow, or below it on a phone. The steps live in `src/guide/flows.ts`.
  5. How the app checks a token, no matter which flow it came from: four questions, each with a link to the Bad Token that gets in if it isn't asked.
  6. What it all comes down to: three promises, simplified from the specs, which are linked.
  7. Links to the tools.

  It's one story: who is involved, what gets sent, how it travels, what happens when it arrives, and what it was all for. Explain each thing once, at the point where it does its job. Attacks are small stories (somebody does something specific, and this is what stops them), and the general principles come last, when the reader has seen what they mean. Use the spec's names (authorization code, redirect URI, client ID, client secret, code verifier), with a few words on what they are the first time, and always the full name: "code" or "secret" could be several things. The exceptions are the app (relying party or client), you (end-user) and your browser (user agent), which are easier to follow. Somebody who's up to no good is an attacker, and their software is malicious. Say "ID token" when the access token could be meant too. It should be quick to read.
- **Any other address:** a 404 page with a lost coin and a button to the landing page.

Link previews show `public/og.png` with the page's title and description. `/authorize` and the 404 page have no description, which also keeps them out of search results and stops them from sending their address to other sites.

## Bad Tokens catalogue

`/bad-tokens` is a catalogue of tokens that a relying party should reject, each with a mistake that is easy to miss. The old URL, `/traps`, redirects there. Below the title all the characters stand in a row, which doubles as the table of contents (four to a row on a phone). Then come two groups, each a heading with a one-line lead:
- **Claims:** "These are signed correctly by this issuer, but one of the claims is wrong."
- **Signature:** "The claims look fine here, but the signature can’t be trusted."

Each Bad Token has the explanation on the left:
1. The name and its one-line description.
2. The plain explanation.
3. "A careful relying party" (with a check mark) and "A vulnerable one" (with a red cross) side by side, stacked on a phone.

And its token on the right, on a yellow panel:
1. An excerpt of just the lines that make the token bad, under small part labels (Header, Payload, Signature). Bad lines have a red tint and a red left rule; each line can carry a hint ("expired 60 min ago", "not in the JWKS", `signed as "test-subject"`), which is red on a bad line. The token itself is not shown.
2. Its actions: Copy token, Verify, and Edit (opens it in Mint).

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
