// Generates the Issuer's signing keys, once. The keys are committed and
// published on purpose (see docs/adr/0001). Rotating them gains nothing and
// breaks relying parties that cached the JWKS, so this refuses to overwrite
// existing keys unless given --force.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { calculateJwkThumbprint, exportJWK, generateKeyPair } from 'jose';
import type { IssuerJwk, IssuerJwks, SigningAlg } from '../src/issuer/keys.ts';

const target = resolve(dirname(fileURLToPath(import.meta.url)), '../keys/private-jwks.json');

if (existsSync(target) && !process.argv.includes('--force')) {
  console.error(`${target} already exists. The keys are meant to be permanent; pass --force to replace them.`);
  process.exit(1);
}

async function makeKey(alg: SigningAlg): Promise<IssuerJwk> {
  const { privateKey } = await generateKeyPair(alg, { extractable: true, modulusLength: 2048 });
  const jwk = await exportJWK(privateKey);
  const kid = await calculateJwkThumbprint(jwk, 'sha256');
  return { ...jwk, kid, alg, use: 'sig' };
}

const jwks: IssuerJwks = { keys: [await makeKey('RS256'), await makeKey('ES256')] };
mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, JSON.stringify(jwks, null, 2) + '\n');
console.log(`Wrote ${jwks.keys.map((k) => `${k.alg} (kid ${k.kid})`).join(' and ')} to ${target}`);
