// The Verifier: checks a Token against this Issuer's published JWKS and
// names the Bad Token behind a rejection. Drawn at build time with an empty
// token box; in the browser it takes the token from `#token=`.
import type { JWK } from 'jose';
import { useEffect, useState } from 'preact/hooks';
import { PATHS } from '../issuer/metadata.ts';
import { headerHints, payloadHints } from '../mint/hints.ts';
import { badTokenById } from '../bad-tokens/catalogue.ts';
import { verifyToken, type Check, type Verification } from '../verify/verify.ts';
import { ISSUER, nowSeconds, Rich } from '../ui/common.tsx';
import { formatJson, highlightJson } from '../ui/json.tsx';

function tokenFromHash(): string {
  const match = /^#token=(.*)$/.exec(location.hash);
  return match ? decodeURIComponent(match[1]!) : '';
}

const ICONS: Record<Check['status'], string> = { pass: '✓', fail: '✕', skip: '–', info: 'i' };

function Verdict({ result }: { result: Verification }) {
  const badToken = result.badToken ? badTokenById(result.badToken) : undefined;
  const failures = result.checks.filter((c) => c.status === 'fail').length;
  return (
    <section class={`card verdict ${result.valid ? 'is-valid' : 'is-invalid'}`} aria-live="polite">
      <h2 class="verdict-title">
        {result.valid ? (
          'Valid token'
        ) : badToken ? (
          <>
            Rejected: <a href={`${PATHS.badTokens}#${badToken.id}`}>{badToken.name}</a>
          </>
        ) : (
          `Rejected: ${failures} ${failures === 1 ? 'check' : 'checks'} failed`
        )}
      </h2>
      <ul class="checks">
        {result.checks.map((check) => {
          const checkBadToken = check.badToken ? badTokenById(check.badToken) : undefined;
          return (
            <li class={`check check-${check.status}`} data-check={check.id}>
              <span class="check-icon" aria-label={check.status}>
                {ICONS[check.status]}
              </span>
              <span class="check-label">{check.label}</span>
              <span class="check-detail">
                <Rich text={check.detail} />
                {checkBadToken && (
                  <>
                    {' '}
                    <a href={`${PATHS.badTokens}#${checkBadToken.id}`}>See: {checkBadToken.name}</a>
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Decoded({ result }: { result: Verification }) {
  if (!result.header || !result.payload) return null;
  return (
    <section class="card decoded">
      <section class="part part-header">
        <h3 class="part-label">
          <span class="dot" />
          Header
        </h3>
        <pre class="code-block">{highlightJson(formatJson(result.header), { hints: headerHints(result.header), part: 'header', keys: 'button' })}</pre>
      </section>
      <section class="part part-payload">
        <h3 class="part-label">
          <span class="dot" />
          Payload
        </h3>
        <pre class="code-block">{highlightJson(formatJson(result.payload), {
            hints: payloadHints(result.payload, nowSeconds()),
            part: 'payload',
            keys: 'button',
          })}</pre>
      </section>
    </section>
  );
}

/** The token as typed, coloured by part; drawn under a transparent textarea. */
function ColoredToken({ text }: { text: string }) {
  const classes = ['t-header', 't-payload', 't-signature'];
  const parts = text.split('.');
  return (
    <>
      {parts.map((part, i) => (
        <>
          {i > 0 && <span class="t-dot">.</span>}
          <span class={classes[i] ?? 'muted'}>{part}</span>
        </>
      ))}
      {/* A trailing newline needs something after it to take up a line. */}
      {text.endsWith('\n') && ' '}
    </>
  );
}

export default function Verifier() {
  const [token, setToken] = useState('');
  useEffect(() => setToken(tokenFromHash()), []);
  const [keys, setKeys] = useState<JWK[] | { error: string }>();
  const [result, setResult] = useState<Verification>();

  useEffect(() => {
    fetch(PATHS.jwks)
      .then((res) => (res.ok ? (res.json() as Promise<{ keys: JWK[] }>) : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then(
        (jwks) => setKeys(jwks.keys),
        (error: Error) => setKeys({ error: `Couldn’t load the JWKS: ${error.message}` }),
      );
  }, []);

  useEffect(() => {
    if (!keys || !Array.isArray(keys) || token.trim() === '') {
      setResult(undefined);
      return;
    }
    let current = true;
    void verifyToken(token, { issuer: ISSUER, keys, now: nowSeconds() }).then((r) => current && setResult(r));
    return () => {
      current = false;
    };
  }, [token, keys]);

  return (
    <>
      <section class="card">
        <label class="field-label" for="token">
          Token
        </label>
        <div class="token-input">
          <p class="token-input-colors" aria-hidden="true">
            <ColoredToken text={token} />
          </p>
          <textarea
            id="token"
            value={token}
            placeholder="eyJhbGciOi…"
            spellcheck={false}
            autocomplete="off"
            onInput={(event) => setToken(event.currentTarget.value)}
          />
        </div>
        <p class="muted small">
          Checked against <a href={PATHS.jwks}>this issuer’s JWKS</a>, the same way a careful relying party would do it.
        </p>
      </section>
      {keys && !Array.isArray(keys) && (
        <p class="field-error" role="alert">
          {keys.error}
        </p>
      )}
      {result && <Verdict result={result} />}
      {result && <Decoded result={result} />}
    </>
  );
}
