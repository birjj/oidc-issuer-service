import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { issuerPlugin } from './build/issuer-plugin.ts';

export default defineConfig({
  appType: 'mpa',
  plugins: [issuerPlugin()],
  build: {
    rolldownOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        authorize: resolve(import.meta.dirname, 'authorize.html'),
      },
    },
  },
});
