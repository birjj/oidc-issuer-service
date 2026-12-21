// Playwright is not a dependency: the browser tests use whichever copy is
// installed (in the project, at PLAYWRIGHT_MODULE, or in /opt/node-tools as
// in Claude Code's cloud containers), and are skipped when there is none.
import { createRequire } from 'node:module';
import { root } from './site.ts';

// Typed loosely, since the types come with whichever copy is found at run time.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Browser = any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Page = any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Route = any;
interface Playwright {
  chromium: { launch: () => Promise<Browser> };
}

export function loadPlaywright(): Playwright | undefined {
  const candidates = [process.env.PLAYWRIGHT_MODULE, `${root}/`, '/opt/node-tools/'].filter(Boolean) as string[];
  for (const base of candidates) {
    try {
      return createRequire(base.endsWith('/') ? base : `${base}/`)('playwright') as Playwright;
    } catch {
      /* try the next one */
    }
  }
  return undefined;
}
