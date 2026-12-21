// JSON syntax highlighting for the editors, the Verifier and the Traps.
// Keys are ink, values take the colour of the token part they belong to,
// and top-level keys can carry a small grey hint at the end of their line.
// Top-level keys with an explanation get a dashed underline: in read-only
// JSON they are buttons that open it. An editor draws its text twice, once
// under the textarea for the colours and once over it with only the keys
// clickable, so a click on a key opens its explanation instead of moving
// the caret.
import type { ComponentChildren } from 'preact';
import type { KeyDoc } from '../claims/glossary.ts';
import type { Hints } from '../mint/hints.ts';
import { openKeyTip } from './keytip.tsx';

const TOKEN = /("(?:[^"\\]|\\.)*"?)(\s*:)?|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false|null)\b|([{}[\],])/g;

export interface HighlightOptions {
  hints?: Hints;
  docs?: Record<string, KeyDoc>;
  /**
   * How keys with an explanation are drawn: `mark` underlines them (under an
   * editor's textarea), `button` makes them buttons (read-only JSON), and
   * `hit` draws invisible click targets (over an editor's textarea).
   */
  keys?: 'mark' | 'button' | 'hit';
}

export function highlightJson(text: string, { hints = {}, docs = {}, keys = 'mark' }: HighlightOptions = {}): ComponentChildren[] {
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
        let key: string | undefined;
        if (depthAtStart === 1 && depth === 1 && topLevelKey === undefined) {
          try {
            key = topLevelKey = JSON.parse(string) as string;
          } catch {
            /* an unfinished key */
          }
        }
        const doc = key !== undefined && Object.hasOwn(docs, key) ? docs[key] : undefined;
        if (doc && keys === 'button') {
          out.push(
            <button
              type="button"
              class="j-key has-doc"
              aria-haspopup="dialog"
              onClick={(event) => openKeyTip(key!, doc, event.currentTarget)}
            >
              <DocKey raw={string} />
            </button>,
            colon,
          );
        } else if (doc && keys === 'hit') {
          out.push(
            <span
              class="key-hit"
              data-key={key}
              // Keep focus (and the caret) in the editor underneath.
              onMouseDown={(event) => event.preventDefault()}
              onClick={(event) => openKeyTip(key!, doc, event.currentTarget)}
            >
              {string}
            </span>,
            colon,
          );
        } else if (doc) {
          out.push(
            <span class="j-key" data-key={key}>
              <DocKey raw={string} />
            </span>,
            colon,
          );
        } else {
          out.push(<span class="j-key">{string}</span>, colon);
        }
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

/** A key with an explanation: the dashed underline goes under the name, not its quotes. */
function DocKey({ raw }: { raw: string }) {
  return (
    <>
      "<span class="doc-mark">{raw.slice(1, -1)}</span>"
    </>
  );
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
