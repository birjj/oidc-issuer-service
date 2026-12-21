import type { AstroIntegration } from 'astro';
import { resolveIssuer } from '../src/issuer/config.ts';

/**
 * Fixes the Issuer URL for the build and exposes it to the pages as
 * `__ISSUER__`. The discovery document, JWKS and published private keys
 * are served by src/pages/[...document].ts.
 */
export function issuer(): AstroIntegration {
  return {
    name: 'oidc-issuer',
    hooks: {
      'astro:config:setup': ({ command, config, updateConfig, logger }) => {
        const fallback = `http://localhost:${config.server.port}`;
        // In dev the issuer is wherever the dev server runs; Netlify's URL
        // variables only apply to builds.
        const url =
          command === 'dev' ? resolveIssuer({ ISSUER: process.env.ISSUER }, fallback) : resolveIssuer(process.env, fallback);
        updateConfig({
          site: url,
          vite: {
            define: { __ISSUER__: JSON.stringify(url) },
            // The issuer URL names the port, so the server must not move to another one.
            server: { strictPort: true },
            preview: { strictPort: true },
          },
        });
        if (command === 'build') logger.info(`Issuer: ${url}`);
      },
    },
  };
}
