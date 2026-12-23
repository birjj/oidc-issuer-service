import type { Character } from './flows.ts';

const drawings = import.meta.glob<string>('../illustrations/cast/*.svg', { query: '?url', import: 'default', eager: true });

/** The drawing of a character on /how-oidc-works. */
export function characterOf(character: Character): string {
  const src = drawings[`../illustrations/cast/${character}.svg`];
  if (!src) throw new Error(`No drawing of ${character}`);
  return src;
}
