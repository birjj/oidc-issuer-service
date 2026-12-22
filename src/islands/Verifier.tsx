// The Verifier: checks a Token against this Issuer's published JWKS and
// names the Bad Token behind a rejection. Drawn at build time with an empty
// token box; in the browser it takes the token from `#token=`.
import type { JWK } from 'jose';
import { useEffect, useState } from 'preact/hooks';
import { PATHS } from '../issuer/metadata.ts';
import { headerHints, payloadHints } from '../mint/hints.ts';
import { badTokenById } from '../bad-tokens/catalogue.ts';
import { verifyToken, type Check, type Verification } from '../verify/verify.ts';
import peekVerify from '../illustrations/peek-verify.svg?url';
import { Icon, ISSUER, nowSeconds, Rich } from '../ui/common.tsx';
import { formatJson, highlightJson } from '../ui/json.tsx';
import { Peeker } from '../ui/tool.tsx';

function tokenFromHash(): string {
  const match = /^#token=(.*)$/.exec(location.hash);
  return match ? decodeURIComponent(match[1]!) : '';
}

const ICONS: Record<Check['status'], 'pass' | 'fail' | 'skip'> = { pass: 'pass', fail: 'fail', skip: 'skip', info: 'skip' };

function Verdict({ result }: { result: Verification }) {
  const badToken = result.badToken ? badTokenById(result.badToken) : undefined;
  const failures = result.checks.filter((c) => c.status === 'fail').length;
  return (
    <section class={`sheet verdict ${result.valid ? 'is-valid' : 'is-invalid'}`} aria-live="polite">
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
              <Icon kind={ICONS[check.status]} label={check.status} />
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
    <section class="sheet decoded">
      <section class="part part-header">
        <h3 class="part-label">
          Header
        </h3>
        <pre class="code-block">{highlightJson(formatJson(result.header), { hints: headerHints(result.header), part: 'header', keys: 'button' })}</pre>
      </section>
      <section class="part part-payload">
        <h3 class="part-label">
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
      <section class="token-panel verify-panel">
        <Peeker src={peekVerify} />
        <label class="panel-label" for="token">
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
      </section>
      {keys && !Array.isArray(keys) && (
        <p class="field-error" role="alert">
          {keys.error}
        </p>
      )}
      {result && (
        <div class="results">
          <Verdict result={result} />
          <Decoded result={result} />
        </div>
      )}
    </>
  );
}
