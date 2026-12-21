// Builds the real site into a temporary folder and serves it like Netlify
// would, with the issuer set to the server's own origin.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build } from 'vite';
import { startNetlifyLikeServer } from './netlify-like-server.ts';

export const root = resolve(import.meta.dirname, '../..');

export interface Site {
  issuer: string;
  close: () => Promise<void>;
}

export async function buildAndServeSite(): Promise<Site> {
  const outDir = mkdtempSync(join(tmpdir(), 'oidc-issuer-dist-'));
  const server = await startNetlifyLikeServer({ root: () => outDir, netlifyToml: join(root, 'netlify.toml') });
  const previous = process.env.ISSUER;
  process.env.ISSUER = server.origin;
  try {
    await build({ root, logLevel: 'silent', build: { outDir, emptyOutDir: true } });
  } catch (error) {
    await server.close();
    rmSync(outDir, { recursive: true, force: true });
    throw error;
  } finally {
    if (previous === undefined) delete process.env.ISSUER;
    else process.env.ISSUER = previous;
  }
  return {
    issuer: server.origin,
    close: async () => {
      await server.close();
      rmSync(outDir, { recursive: true, force: true });
    },
  };
}
