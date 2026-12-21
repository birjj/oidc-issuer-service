import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { issuerPlugin } from './build/issuer-plugin.ts';

export default defineConfig({
  appType: 'mpa',
  plugins: [issuerPlugin()],
  // Preact, with JSX compiled by Vite's own transformer.
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  build: {
    rolldownOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        authorize: resolve(import.meta.dirname, 'authorize.html'),
        verify: resolve(import.meta.dirname, 'verify.html'),
        traps: resolve(import.meta.dirname, 'traps.html'),
      },
    },
  },
});
