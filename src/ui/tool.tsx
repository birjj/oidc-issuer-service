// The minting tool: the input card, the arrow, and the token card.
import type { ComponentChildren } from 'preact';
import { headerHints, payloadHints } from '../mint/hints.ts';
import { PRESETS } from '../mint/presets.ts';
import { TRAPS, trapById, type Trap } from '../traps/catalogue.ts';
import { nowSeconds, Rich } from './common.tsx';
import { JsonEditor } from './editor.tsx';
import { SIGNING_CHOICES, type Minter, type RequestValues, type SigningChoice } from './minter.ts';

export function InputCard({ minter, request, before }: { minter: Minter; request?: RequestValues; before?: ComponentChildren }) {
  const now = nowSeconds();
  const trap = minter.activeTrap ? trapById(minter.activeTrap) : undefined;
  return (
    <section class="card input-card" id="tool" aria-label="Token inputs">
      {before}
      <div class="presets" role="group" aria-label="Presets">
        <span class="presets-label">Preset</span>
        {PRESETS.map((preset) => (
          <button
            type="button"
            class="pill"
            aria-pressed={minter.activePreset === preset.id}
            onClick={() => minter.pickPreset(preset.id)}
          >
            {preset.label}
          </button>
        ))}
      </div>
      {trap && (
        <p class="trap-in-use" role="status">
          Using the Trap <a href={`#trap-${trap.id}`}>{trap.name}</a>: <Rich text={trap.description} />
        </p>
      )}
      <JsonEditor
        id="header"
        label="Header"
        part="header"
        value={minter.headerText}
        onInput={minter.setHeaderText}
        hints={minter.header.ok ? headerHints(minter.header.value) : undefined}
        error={minter.header.ok ? undefined : minter.header.error}
      />
      <JsonEditor
        id="payload"
        label="Payload"
        part="payload"
        value={minter.payloadText}
        onInput={minter.setPayloadText}
        hints={minter.payload.ok ? payloadHints(minter.payload.value, now, request) : undefined}
        error={minter.payload.ok ? undefined : minter.payload.error}
      />
      <section class="part part-signature">
        <label class="part-label" for="signing">
          <span class="dot" />
          Signature
        </label>
        <div class="signing">
          <span class="signing-label" id="signing-label">
            Signed with
          </span>
          <select
            id="signing"
            aria-labelledby="signing-label"
            value={minter.choice}
            onChange={(event) => void minter.choose(event.currentTarget.value as SigningChoice)}
          >
            {SIGNING_CHOICES.map((choice) => (
              <option value={choice.value}>{choice.label}</option>
            ))}
          </select>
        </div>
      </section>
    </section>
  );
}

export function Arrow() {
  return (
    <div class="arrow" aria-hidden="true">
      <svg width="16" height="20" viewBox="0 0 16 20" fill="none">
        <path d="M8 1v17M2 12l6 6 6-6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </div>
  );
}

export function TokenCard({ minter, actions }: { minter: Minter; actions: ComponentChildren }) {
  const { result } = minter;
  return (
    <section class="card token-card" aria-label="Token">
      <div class="token-head">
        <h2>Token</h2>
        <ul class="legend" aria-label="Legend">
          <li class="part-header">
            <span class="dot" />
            Header
          </li>
          <li class="part-payload">
            <span class="dot" />
            Payload
          </li>
          <li class="part-signature">
            <span class="dot" />
            Signature
          </li>
        </ul>
      </div>
      {result.ok === false ? (
        <p class="token-error" role="alert">
          {result.error}
        </p>
      ) : (
        <p class="token" data-testid="token" aria-busy={result.ok === 'pending'}>
          {result.ok === true && (
            <>
              <span class="t-header">{result.minted.header}</span>
              <span class="t-dot">.</span>
              <span class="t-payload">{result.minted.payload}</span>
              <span class="t-dot">.</span>
              <span class="t-signature">{result.minted.signature}</span>
            </>
          )}
        </p>
      )}
      <div class="actions">{actions}</div>
    </section>
  );
}

export function TrapsCatalogue({ onUse }: { onUse: (trap: Trap) => void }) {
  const groups = [
    { id: 'claims', title: 'Claims' },
    { id: 'signature', title: 'Signature' },
  ] as const;
  const hash = typeof location === 'undefined' ? '' : location.hash;
  return (
    <section class="traps" id="traps" aria-labelledby="traps-title">
      <h2 id="traps-title">Traps</h2>
      <div class="card traps-card">
        {groups.map((group) => (
          <div class="trap-group" role="group" aria-label={group.title}>
            <h3>{group.title}</h3>
            <dl>
              {TRAPS.filter((t) => t.group === group.id).map((trap) => (
                <div class="trap" id={`trap-${trap.id}`}>
                  <dt>{trap.name}</dt>
                  <dd>
                    <p class="trap-description">
                      <Rich text={trap.description} />
                    </p>
                    <details open={hash === `#trap-${trap.id}`}>
                      <summary>More detail</summary>
                      <p>
                        <Rich text={trap.explanation} />
                      </p>
                      <h4>What good looks like</h4>
                      <p>
                        <Rich text={trap.good} />
                      </p>
                      <h4 class="bad">What bad looks like</h4>
                      <p class="bad">
                        <Rich text={trap.bad} />
                      </p>
                    </details>
                    <button type="button" class="button small" onClick={() => onUse(trap)}>
                      Use this trap
                    </button>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Uses a Trap and brings the tool back into view. */
export function trapAndScroll(minter: Minter) {
  return (trap: Trap) => {
    void minter.pickTrap(trap);
    document.getElementById('tool')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
}
