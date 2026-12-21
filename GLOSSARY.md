# OIDC Issuer Service

A deliberately insecure OpenID Connect issuer for testing: anyone can write whatever claims they like and get them signed, so relying parties can be tested against tokens that look exactly like real ones.

## Language

**Issuer**:
An identity, named by a URL, that signs **Tokens** and publishes the keys to verify them.

**Author**:
The person writing a **Claim Set** and asking for it to be signed. Nobody is authenticated, so the Author is not a user or account of anything.
_Avoid_: User, account

**Claim Set**:
The JSON payload an **Author** writes, including standard claims such as `sub`, `aud` and `exp`. Every claim can be overridden.
_Avoid_: Payload, profile

**Minting**:
Signing a **Claim Set** with an **Issuer**'s key to produce a **Token**.
_Avoid_: Issuing, generating, logging in

**Token**:
A signed JWT produced by **Minting**. It is an ID token unless stated otherwise.

**Relying Party**:
Whatever receives a **Token** and decides whether to trust it, such as a cloud provider's federation or the Author's own API.
_Avoid_: Client, consumer, RP

**Subject**:
The `sub` claim of a **Token**: an identifier the **Author** chooses freely. It is not the **Author**.
