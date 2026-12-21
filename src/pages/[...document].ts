// The Issuer's JSON documents: the discovery document, the JWKS and the
// published private keys, written out as static files at build time.
import type { APIRoute, GetStaticPaths } from 'astro';
import privateJwks from '../../keys/private-jwks.json' with { type: 'json' };
import type { IssuerJwks } from '../issuer/keys.ts';
import { issuerFiles } from '../issuer/metadata.ts';

const files = issuerFiles(__ISSUER__, privateJwks as IssuerJwks);

export const getStaticPaths = (() => Object.keys(files).map((document) => ({ params: { document } }))) satisfies GetStaticPaths;

// Netlify sends the same headers from public/_headers.
export const GET: APIRoute = ({ params }) =>
  new Response(files[params.document!], {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' },
  });
