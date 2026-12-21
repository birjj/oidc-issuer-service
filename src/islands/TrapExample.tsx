// A Trap's example on /traps: the lines of its token that make it bad, and
// the token itself to verify, edit or copy. The page is drawn at build time
// with a token minted then; in the browser each example is minted again, so
// its times are current.
import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { HEADER_DOCS, PAYLOAD_DOCS } from '../claims/glossary.ts';
import { PATHS } from '../issuer/metadata.ts';
import { throwawayKeys, type ThrowawayKeys } from '../jwt/keys.ts';
import { mint, type Minted } from '../jwt/mint.ts';
import { formatRelative, headerHints } from '../mint/hints.ts';
import { encodeShare } from '../mint/share.ts';
import { applyTrap, trapById, type EditorState, type ExcerptLine, type Trap } from '../traps/catalogue.ts';
import { ISSUER, nowSeconds, useCopy } from '../ui/common.tsx';
import { formatJson } from '../ui/json.tsx';
import { initialState } from '../ui/minter.ts';

export interface Example {
  state: EditorState;
  minted: Minted;
  /** The time the hints are relative to. */
  now: number;
}

/** Mints a Trap's example token, from the Minimal Preset with fresh times. */
export async function mintExample(trap: Trap, now = nowSeconds()): Promise<Example> {
  // Making the throwaway key takes a moment; the Traps that don't use it
  // need not wait for it. (They never read it, so a stand-in will do.)
  const throwaway = trap.usesThrowawayKey ? await throwawayKeys() : ({} as ThrowawayKeys);
  const state = applyTrap(trap, initialState(undefined, 'minimal', now), { issuer: ISSUER, now, throwaway });
  return { state, minted: await mint(state.header, state.payload, state.signing), now };
}

const PART_NAMES = { header: 'Header', payload: 'Payload', signature: 'Signature' } as const;

/** Values as they would read in the token, with long strings and objects cut short. */
function abbreviate(value: unknown): string {
  const cut = (v: unknown): unknown => (typeof v === 'string' && v.length > 28 ? `${v.slice(0, 8)}…` : v);
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const entries = Object.entries(value);
    const shown = entries.slice(0, 3).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(cut(v))}`);
    return `{ ${shown.join(', ')}${entries.length > 3 ? ', …' : ''} }`;
  }
  return JSON.stringify(cut(value));
}

function hintFor(line: ExcerptLine, state: EditorState, now: number): string | undefined {
  const value = state[line.part][line.key];
  if (state.signing.kind === 'tampered' && line.part === 'payload') {
    const signed = state.signing.signedPayload[line.key];
    if (signed !== value) return `signed as ${JSON.stringify(signed)}`;
  }
  if (line.hint) return line.hint;
  if (line.part === 'payload' && ['iat', 'nbf', 'exp'].includes(line.key) && typeof value === 'number') {
    return line.key === 'exp' && value < now ? `expired ${formatRelative(value, now)}` : formatRelative(value, now);
  }
  if (line.part === 'header') return headerHints(state.header)[line.key];
  return undefined;
}

function Excerpt({ trap, state, now }: { trap: Trap; state: EditorState; now: number }) {
  const rows: ComponentChildren[] = [];
  let lastPart: string | undefined;
  const partLabel = (part: keyof typeof PART_NAMES) => {
    if (part === lastPart) return;
    lastPart = part;
    rows.push(
      <div class={`ex-part part-${part}`}>
        <span class="dot" />
        {PART_NAMES[part]}
      </div>,
    );
  };

  for (const line of trap.excerpt.lines) {
    partLabel(line.part);
    const docs = line.part === 'header' ? HEADER_DOCS : PAYLOAD_DOCS;
    const doc = docs[line.key];
    const hint = hintFor(line, state, now);
    rows.push(
      <div class={`ex-line part-${line.part}${line.bad ? ' bad' : ''}`}>
        {line.missing ? (
          <span class="ex-missing">no "{line.key}"</span>
        ) : (
          <span>
            {doc ? (
              <button type="button" class="j-key has-doc" aria-haspopup="dialog" data-doc={line.part} data-key={line.key}>
                "<span class="doc-mark">{line.key}</span>"
              </button>
            ) : (
              <span class="j-key">"{line.key}"</span>
            )}
            <span class="j-punct">: </span>
            <span class="j-value">{abbreviate(state[line.part][line.key])}</span>
          </span>
        )}
        {hint && <span class="ex-hint">{hint}</span>}
      </div>,
    );
  }

  const signature = trap.excerpt.signature;
  if (signature) {
    partLabel('signature');
    rows.push(
      <div class={`ex-line part-signature${signature.bad ? ' bad' : ''}`}>
        <span class="ex-prose">{signature.text}</span>
      </div>,
    );
  }

  return <div class="excerpt">{rows}</div>;
}

export default function TrapExample({ id, example: built }: { id: string; example: Example }) {
  const trap = trapById(id)!;
  const [example, setExample] = useState(built);
  const { copied, copy } = useCopy();
  useEffect(() => {
    void mintExample(trap).then(setExample);
  }, []);

  const { state, minted } = example;
  const editLink = `/${encodeShare({
    header: formatJson(state.header),
    payload: formatJson(state.payload),
    signing: state.signing,
    trap: trap.id,
  })}`;

  return (
    <>
      <Excerpt trap={trap} state={state} now={example.now} />
      <div class="trap-actions">
        <a class="text-button" href={`${PATHS.verify}#token=${minted.token}`}>
          Verify
        </a>
        <a class="text-button" href={editLink}>
          Edit
        </a>
        <button type="button" class="button small" onClick={() => copy('token', minted.token)}>
          {copied === 'token' ? 'Copied' : 'Copy token'}
        </button>
      </div>
    </>
  );
}
