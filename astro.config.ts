import preact from '@astrojs/preact';
import { defineConfig } from 'astro/config';
import { issuer } from './build/issuer-integration.ts';

export default defineConfig({
  integrations: [preact(), issuer()],
  // /verify is written as verify.html, which Netlify serves at /verify.
  build: { format: 'file' },
  server: { port: 5173 },
});
