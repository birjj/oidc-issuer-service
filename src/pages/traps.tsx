// The Traps: a catalogue of mistakes relying parties make when validating
// ID tokens, each with an example token minted when the page opens.
import { render, type ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { HEADER_DOCS, PAYLOAD_DOCS } from '../claims/glossary.ts';
import { PATHS } from '../issuer/metadata.ts';
import { throwawayKeys } from '../jwt/keys.ts';
import { mint, type Minted } from '../jwt/mint.ts';
import { formatRelative, headerHints } from '../mint/hints.ts';
import { encodeShare } from '../mint/share.ts';
import { applyTrap, TRAPS, type EditorState, type ExcerptLine, type Trap } from '../traps/catalogue.ts';
import { ISSUER, nowSeconds, Rich, Shell, useCopy } from '../ui/common.tsx';
import { formatJson } from '../ui/json.tsx';
import { openKeyTip } from '../ui/keytip.tsx';
import { initialState } from '../ui/minter.ts';

interface Example {
  state: EditorState;
  minted: Minted;
}

const GROUPS = [
  { id: 'claims', title: 'Claims', lead: 'Signed properly by this issuer, but one claim is wrong.' },
  { id: 'signature', title: 'Signature', lead: 'The claims are fine, but the signature can’t be trusted.' },
] as const;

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
              <button type="button" class="j-key has-doc" onClick={(e) => openKeyTip(line.key, doc, e.currentTarget)}>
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

function ShortToken({ minted }: { minted: Minted }) {
  const short = (part: string) => (part.length > 16 ? `${part.slice(0, 12)}…` : part);
  return (
    <p class="token-short" title="The token, shortened. Copy it for the whole thing.">
      <span class="t-header">{short(minted.header)}</span>
      <span class="t-dot">.</span>
      <span class="t-payload">{short(minted.payload)}</span>
      <span class="t-dot">.</span>
      <span class="t-signature">{short(minted.signature)}</span>
    </p>
  );
}

function TrapCard({ trap, example, now }: { trap: Trap; example?: Example; now: number }) {
  const { copied, copy } = useCopy();
  const editLink = example
    ? `/${encodeShare({
        header: formatJson(example.state.header),
        payload: formatJson(example.state.payload),
        signing: example.state.signing,
        trap: trap.id,
      })}`
    : undefined;

  return (
    <article class="card trap-card" id={trap.id} aria-labelledby={`${trap.id}-name`}>
      <header>
        <h3 id={`${trap.id}-name`}>{trap.name}</h3>
        <p class="trap-description">
          <Rich text={trap.description} />
        </p>
      </header>
      {example && <Excerpt trap={trap} state={example.state} now={now} />}
      <div class="trap-token">
        {example ? <ShortToken minted={example.minted} /> : <p class="token-short muted">Minting…</p>}
        <div class="trap-actions">
          <a class="text-button" href={example ? `${PATHS.verify}#token=${example.minted.token}` : undefined}>
            Verify
          </a>
          <a class="text-button" href={editLink}>
            Edit in Mint
          </a>
          <button
            type="button"
            class="button small"
            disabled={!example}
            onClick={() => example && copy('token', example.minted.token)}
          >
            {copied === 'token' ? 'Copied' : 'Copy token'}
          </button>
        </div>
      </div>
      <p class="trap-explanation">
        <Rich text={trap.explanation} />
      </p>
      <div class="good-bad">
        <div class="good">
          <h4>
            <span aria-hidden="true">✓</span> A careful relying party
          </h4>
          <p>
            <Rich text={trap.good} />
          </p>
        </div>
        <div class="bad">
          <h4>
            <span aria-hidden="true">✕</span> A vulnerable one
          </h4>
          <p>
            <Rich text={trap.bad} />
          </p>
        </div>
      </div>
    </article>
  );
}

function TrapsPage() {
  const [now] = useState(nowSeconds);
  const [examples, setExamples] = useState<Record<string, Example>>({});

  useEffect(() => {
    void (async () => {
      const ctx = { issuer: ISSUER, now, throwaway: await throwawayKeys() };
      const base = initialState();
      const entries = await Promise.all(
        TRAPS.map(async (trap) => {
          const state = applyTrap(trap, base, ctx);
          return [trap.id, { state, minted: await mint(state.header, state.payload, state.signing) }] as const;
        }),
      );
      setExamples(Object.fromEntries(entries));
      // The cards exist now, so a link to one of them can land.
      if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
    })();
  }, [now]);

  return (
    <Shell page="traps">
      <h1>Traps</h1>
      <p class="lead">
        Mistakes that are easy to make when validating ID tokens. Each comes with a token, minted when you open the page,
        that a careful relying party rejects.
      </p>
      {GROUPS.map((group) => (
        <section class="trap-group" aria-labelledby={`group-${group.id}`}>
          <h2 id={`group-${group.id}`}>{group.title}</h2>
          <p class="group-lead">{group.lead}</p>
          {TRAPS.filter((t) => t.group === group.id).map((trap) => (
            <TrapCard trap={trap} example={examples[trap.id]} now={now} />
          ))}
        </section>
      ))}
    </Shell>
  );
}

render(<TrapsPage />, document.getElementById('app')!);
