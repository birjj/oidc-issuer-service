# OIDC Issuer Service

A deliberately insecure OpenID Connect issuer for testing: anyone can write whatever claims they like and get them signed, so relying parties can be tested against tokens that look exactly like real ones.

## Language

**Issuer**:
This service: the single, shared identity, named by its URL, that signs every **Token** and publishes the keys to verify them. In spec terms it is the identity provider (OP), just a deliberately untrustworthy one.
_Avoid_: Provider, server, tenant

**Author**:
The person writing a **Claim Set** and asking for it to be signed. Nobody is authenticated, so the Author is not a user or account of anything.
_Avoid_: User, account

**Claim Set**:
The claims an **Author** writes, including standard ones such as `sub`, `aud` and `exp`. It becomes the payload of the **Token**; "payload" names that part of the JWT, not the Author's work. Every claim can be overridden.
_Avoid_: Profile

**Minting**:
Signing a **Claim Set** with an **Issuer**'s key to produce a **Token**.
_Avoid_: Issuing, generating, logging in

**Token**:
A signed JWT produced by **Minting**. It is an ID token unless stated otherwise.

**Relying Party**:
Whatever receives a **Token** and decides whether to trust it, such as a cloud provider's federation or the Author's own API.
_Avoid_: Client, consumer, RP

**Verification**:
Checking a **Token** against the **Issuer**'s published keys and its time claims, and saying why it fails if it does. Verification is the counterpart of **Minting**.
_Avoid_: Validation, debugging

**Authorization Request**:
A **Relying Party** sending a browser to the **Issuer** to get a **Token** back. The **Author** writes the **Claim Set**, and the minted **Token** is returned to the **Relying Party**.
_Avoid_: Login, sign-in

**Bad Token**:
A suggested **Token** variant that a correct **Relying Party** must reject, such as an expired **Token** or one signed with `alg: none`. Each one comes with why it matters and how a vulnerable validator would fall for it. Missing one would be bad. The Bad Tokens are listed on their own page, `/bad-tokens`.
_Avoid_: Trap, fault, probe, negative case, attack

**Preset**:
A starter **Claim Set** shaped like a well-known workload token (for example a CI job's token). It only fills in the editor and never changes who the **Issuer** is. Unlike a **Bad Token**, a Preset produces a valid **Token**.
_Avoid_: Template, profile

**Subject**:
The `sub` claim of a **Token**: an identifier the **Author** chooses freely. It is not the **Author**.
