// The minting tool: the input card and the token card.
import type { ComponentChildren } from 'preact';
import { useMemo } from 'preact/hooks';
import { headerHints, payloadHints } from '../mint/hints.ts';
import { PRESETS } from '../mint/presets.ts';
import { HEADER_DOCS, PAYLOAD_DOCS } from '../claims/glossary.ts';
import { PATHS } from '../issuer/metadata.ts';
import { trapById } from '../traps/catalogue.ts';
import { nowSeconds, Rich } from './common.tsx';
import { JsonEditor } from './editor.tsx';
import { SIGNING_CHOICES, type Minter, type RequestValues, type SigningChoice } from './minter.ts';

export function InputCard({ minter, request, before }: { minter: Minter; request?: RequestValues; before?: ComponentChildren }) {
  // Hints change only with the JSON they describe, so an editor whose text
  // did not change is not redrawn.
  const header = useMemo(() => (minter.header.ok ? headerHints(minter.header.value) : undefined), [minter.header]);
  const payload = useMemo(
    () => (minter.payload.ok ? payloadHints(minter.payload.value, nowSeconds(), request) : undefined),
    [minter.payload, request],
  );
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
          From the Trap <a href={`${PATHS.traps}#${trap.id}`}>{trap.name}</a>: <Rich text={trap.description} />
        </p>
      )}
      <JsonEditor
        id="header"
        label="Header"
        part="header"
        value={minter.headerText}
        onInput={minter.setHeaderText}
        docs={HEADER_DOCS}
        hints={header}
        error={minter.header.ok ? undefined : minter.header.error}
      />
      <JsonEditor
        id="payload"
        label="Payload"
        part="payload"
        value={minter.payloadText}
        onInput={minter.setPayloadText}
        docs={PAYLOAD_DOCS}
        hints={payload}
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
