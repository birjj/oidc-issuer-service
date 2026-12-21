// Serves the built site from dist/ the way Netlify does: with the headers
// in _headers and the rewrites in netlify.toml. Astro's own preview server
// can't send the metadata documents as JSON, and relying parties need that.
import { resolve } from 'node:path';
import { startNetlifyLikeServer } from '../build/netlify-like-server.ts';

const root = resolve(import.meta.dirname, '..');
const { origin } = await startNetlifyLikeServer({
  root: () => resolve(root, 'dist'),
  netlifyToml: resolve(root, 'netlify.toml'),
  // The issuer a local build bakes in.
  host: 'localhost',
  port: 5173,
});
console.log(`Serving dist/ at ${origin}`);
