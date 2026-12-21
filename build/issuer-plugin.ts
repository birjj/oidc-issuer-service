import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Connect, Plugin } from 'vite';
import { resolveIssuer } from '../src/issuer/config.ts';
import type { IssuerJwks } from '../src/issuer/keys.ts';
import { issuerFiles, PATHS } from '../src/issuer/metadata.ts';
import privateJwks from '../keys/private-jwks.json' with { type: 'json' };

const jwks = privateJwks as IssuerJwks;

/**
 * Emits the Issuer's discovery document, JWKS and published private keys
 * into the build, and serves them (plus `/authorize`) from the dev and
 * preview servers with the same headers Netlify sends.
 */
export function issuerPlugin(): Plugin {
  let issuer = '';
  let outDir = 'dist';

  // Netlify serves /authorize, /verify and /traps from their .html files (netlify.toml).
  const rewritePages: Connect.NextHandleFunction = (req, _res, next) => {
    const [path, query] = (req.url ?? '').split('?');
    if (path === PATHS.authorize || path === PATHS.verify || path === PATHS.traps) req.url = `${path}.html` + (query ? `?${query}` : '');
    next();
  };

  const serveJson = (read: (file: string) => string | undefined): Connect.NextHandleFunction =>
    (req, res, next) => {
      const path = (req.url ?? '').split('?')[0] ?? '';
      const body = read(path.slice(1));
      if (body === undefined) return next();
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.end(body);
    };

  return {
    name: 'oidc-issuer',

    config(config, { command }) {
      const port = config.server?.port ?? 5173;
      const fallback = `http://localhost:${port}`;
      // In dev the issuer is wherever the dev server runs; Netlify's URL
      // variables only apply to builds.
      issuer =
        command === 'serve' ? resolveIssuer({ ISSUER: process.env.ISSUER }, fallback) : resolveIssuer(process.env, fallback);
      return {
        define: { __ISSUER__: JSON.stringify(issuer) },
        // The issuer URL names the port, so the server must not move to another one.
        server: { strictPort: true },
        preview: { strictPort: true },
      };
    },

    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },

    configureServer(server) {
      const files = issuerFiles(issuer, jwks);
      server.middlewares.use(serveJson((file) => files[file]));
      server.middlewares.use(rewritePages);
    },

    configurePreviewServer(server) {
      const served = new Set(Object.keys(issuerFiles(issuer, jwks)));
      server.middlewares.use(
        serveJson((file) => (served.has(file) ? readFileSync(resolve(outDir, file), 'utf8') : undefined)),
      );
      server.middlewares.use(rewritePages);
    },

    generateBundle() {
      for (const [fileName, source] of Object.entries(issuerFiles(issuer, jwks))) {
        this.emitFile({ type: 'asset', fileName, source });
      }
      this.info(`Issuer: ${issuer}`);
    },
  };
}
