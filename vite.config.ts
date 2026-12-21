import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { issuerPlugin } from './build/issuer-plugin.ts';

export default defineConfig({
  appType: 'mpa',
  plugins: [issuerPlugin(), preloadFonts()],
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

/**
 * Fonts are found only once the CSS has loaded and the page has rendered
 * text. Ask for the ones every page uses (Latin Inter, and JetBrains Mono
 * for the tokens) straight away, so the text doesn't change font as it loads.
 */
function preloadFonts(): Plugin {
  return {
    name: 'preload-fonts',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: (_html, ctx) =>
        Object.keys(ctx.bundle ?? {})
          .filter((file) => /\/(inter-latin-wght|jetbrains-mono-latin-(400|500))-normal-[^/]+\.woff2$/.test(file))
          .map((file) => ({
            tag: 'link',
            attrs: { rel: 'preload', href: `/${file}`, as: 'font', type: 'font/woff2', crossorigin: '' },
            injectTo: 'head' as const,
          })),
    },
  };
}
