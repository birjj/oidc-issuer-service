# Pages are prerendered with Astro; the tools are Preact islands

Every page is drawn at build time by Astro, so its text, the Bad Tokens catalogue and the tools' layout arrive in the HTML and show before any JavaScript runs. Only the parts that change are hydrated as Preact islands: the Mint tool, each Bad Token's example, the Verifier, and `/authorize`. A token depends on the time it is minted, so the build draws each tool with a token minted at build time, and the island replaces it with a fresh one as soon as it runs. The build-time token is never meant to be used. `/authorize` is the exception: everything on it comes from the request's query string, so it is drawn in the browser only (`client:only`).

## Considered Options

- **A Vite single-page app per page** (what the site was first). Simple, but every page was blank until its script ran, and the Bad Tokens catalogue appeared only once all eleven tokens were minted.
- **Islands drawn in the browser only** (`client:only` everywhere). Avoids build-time tokens, but the tools, which fill most of the Mint page, would still appear late and shift the layout.

## Consequences

- An island's first render in the browser must match the build's, so the time its hints are relative to is passed in as a prop, never read from the clock during render. Islands load the real state (a share link, `#token=`, fresh times) in an effect after hydrating.
- Key explanations are one document-level script (`src/ui/keytip.ts`) driven by `data-doc` and `data-key`, so keys drawn by the build and keys drawn by an island work the same.
- The discovery document, JWKS and private keys are static endpoints (`src/pages/[...document].ts`). Astro's preview server can't serve them as JSON, so `npm run preview` serves `dist/` with the same headers and rewrites as Netlify (`build/netlify-like-server.ts`).
