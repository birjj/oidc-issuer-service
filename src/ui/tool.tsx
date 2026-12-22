// The minting tool: the input card and the token card.
import type { ComponentChildren } from 'preact';
import { useMemo } from 'preact/hooks';
import { headerHints, payloadHints } from '../mint/hints.ts';
import { PRESETS } from '../mint/presets.ts';
import { PATHS } from '../issuer/metadata.ts';
import { badTokenById } from '../bad-tokens/catalogue.ts';
import peekMint from '../illustrations/peek-mint.svg?url';
import { Rich } from './common.tsx';
import { JsonEditor } from './editor.tsx';
import { SIGNING_CHOICES, type Minter, type RequestValues, type SigningChoice } from './minter.ts';

export function InputCard({ minter, request, before }: { minter: Minter; request?: RequestValues; before?: ComponentChildren }) {
  // Hints change only with the JSON they describe, so an editor whose text
  // did not change is not redrawn.
  const header = useMemo(() => (minter.header.ok ? headerHints(minter.header.value) : undefined), [minter.header]);
  const payload = useMemo(
    () => (minter.payload.ok ? payloadHints(minter.payload.value, minter.now, request) : undefined),
    [minter.payload, minter.now, request],
  );
  const badToken = minter.activeBadToken ? badTokenById(minter.activeBadToken) : undefined;
  return (
    <section class="sheet input-card" id="tool" aria-label="Token inputs">
      {before}
      <div class="presets" role="group" aria-label="Presets">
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
      {badToken && (
        <p class="bad-token-in-use" role="status">
          Bad token: <a href={`${PATHS.badTokens}#${badToken.id}`}>{badToken.name}</a>. <Rich text={badToken.description} />
        </p>
      )}
      <JsonEditor
        id="header"
        label="Header"
        part="header"
        value={minter.headerText}
        onInput={minter.setHeaderText}
        hints={header}
        error={minter.header.ok ? undefined : minter.header.error}
      />
      <JsonEditor
        id="payload"
        label="Payload"
        part="payload"
        value={minter.payloadText}
        onInput={minter.setPayloadText}
        hints={payload}
        error={minter.payload.ok ? undefined : minter.payload.error}
      />
      <section class="part part-signature">
        <h2 class="part-label">
          Signature{' '}
          <span class="signing-label" id="signing-label">
            signed with
          </span>
        </h2>
        <div class="signing">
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

/** Somebody behind a yellow panel, holding on to its top edge. */
export function Peeker({ src }: { src: string }) {
  return <img class="peeker" src={src} alt="" width="236" height="196" />;
}

export function TokenCard({ minter, actions }: { minter: Minter; actions: ComponentChildren }) {
  const { result } = minter;
  return (
    <div class="token-column">
      <section class="token-panel token-card" aria-label="Token">
        <Peeker src={peekMint} />
        <h2 class="panel-label">Token</h2>
        <div class="token-box">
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
        </div>
        <div class="actions">{actions}</div>
      </section>
    </div>
  );
}
