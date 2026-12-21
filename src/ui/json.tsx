// JSON syntax highlighting for the editors and the Verifier. Keys are ink,
// values take the colour of the token part they belong to, and top-level
// keys can carry a small grey hint at the end of their line.
import type { ComponentChildren } from 'preact';
import type { Hints } from '../mint/hints.ts';

const TOKEN = /("(?:[^"\\]|\\.)*"?)(\s*:)?|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false|null)\b|([{}[\],])/g;

export function highlightJson(text: string, hints: Hints = {}): ComponentChildren[] {
  const out: ComponentChildren[] = [];
  let depth = 0;

  text.split('\n').forEach((line, index) => {
    if (index > 0) out.push('\n');
    const depthAtStart = depth;
    let topLevelKey: string | undefined;
    let last = 0;
    for (const match of line.matchAll(TOKEN)) {
      const [whole, string, colon, number, literal, punct] = match;
      if (match.index > last) out.push(line.slice(last, match.index));
      last = match.index + whole.length;
      if (string !== undefined && colon !== undefined) {
        if (depthAtStart === 1 && depth === 1 && topLevelKey === undefined) {
          try {
            topLevelKey = JSON.parse(string) as string;
          } catch {
            /* an unfinished key */
          }
        }
        out.push(<span class="j-key">{string}</span>, colon);
      } else if (string !== undefined) {
        out.push(<span class="j-value">{string}</span>);
      } else if (number !== undefined || literal !== undefined) {
        out.push(<span class="j-value">{whole}</span>);
      } else if (punct !== undefined) {
        if (punct === '{' || punct === '[') depth++;
        if (punct === '}' || punct === ']') depth--;
        out.push(<span class="j-punct">{punct}</span>);
      }
    }
    if (last < line.length) out.push(line.slice(last));
    const hint = topLevelKey !== undefined ? hints[topLevelKey] : undefined;
    if (hint) out.push(<span class="j-hint">{hint}</span>);
  });

  return out;
}

export const formatJson = (value: unknown) => JSON.stringify(value, null, 2);

export type Parsed = { ok: true; value: Record<string, unknown> } | { ok: false; error: string };

export function parseObject(text: string, what: string): Parsed {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    return { ok: false, error: `${what} is not valid JSON: ${(error as Error).message}` };
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return { ok: false, error: `${what} must be a JSON object.` };
  }
  return { ok: true, value: value as Record<string, unknown> };
}
