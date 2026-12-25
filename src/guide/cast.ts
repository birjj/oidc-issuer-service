import type { Character, Item } from './flows.ts';

const drawings = import.meta.glob<string>('../illustrations/cast/*.svg', { query: '?url', import: 'default', eager: true });

/** The drawing of a character on /how-oidc-works. */
export function characterOf(character: Character): string {
  const src = drawings[`../illustrations/cast/${character}.svg`];
  if (!src) throw new Error(`No drawing of ${character}`);
  return src;
}

const items = import.meta.glob<string>('../illustrations/sent/*.svg', { query: '?url', import: 'default', eager: true });

/** The drawing of something that gets sent. */
export function drawingOf(item: Item): string {
  const src = items[`../illustrations/sent/${item}.svg`];
  if (!src) throw new Error(`No drawing of ${item}`);
  return src;
}
