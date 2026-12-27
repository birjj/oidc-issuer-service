// The authorization endpoint. Shows the Authorization Request, lets the
// Author mint a Token for it, and sends nothing back until they click.
// Everything on the page comes from the request's query string, so this
// island is drawn in the browser only.
import { useMemo } from 'preact/hooks';
import {
  errorResponse,
  parseAuthorizationRequest,
  requestClaims,
  sendResponse,
  tokenResponse,
  type AuthorizationRequest,
  type ResponseTarget,
} from '../authorize/request.ts';
import { defaultHeader } from '../mint/presets.ts';
import { ISSUER, nowSeconds, useCopy, Warning } from '../ui/common.tsx';
import { formatJson } from '../ui/json.tsx';
import { useMinter, type MinterStart, type RequestValues } from '../ui/minter.ts';
import { InputCard, TokenCard } from '../ui/tool.tsx';

const hostOf = (uri: string) => new URL(uri).host;

function Facts({ target, responseType }: { target: ResponseTarget; responseType?: string }) {
  const url = new URL(target.redirectUri);
  return (
    <dl class="facts">
      <div>
        <dt>Returns to</dt>
        <dd>
          <code>
            {url.origin}
            {url.pathname}
          </code>
        </dd>
      </div>
      <div>
        <dt>Response</dt>
        <dd>
          {responseType && (
            <>
              <code>{responseType}</code> via{' '}
            </>
          )}
          <code>{target.mode}</code>
        </dd>
      </div>
      <div>
        <dt>state</dt>
        <dd>{target.state === undefined ? <span class="muted">none</span> : <code>{target.state}</code>}</dd>
      </div>
    </dl>
  );
}

function RequestPage({ request }: { request: AuthorizationRequest }) {
  const [values, start] = useMemo(() => {
    const now = nowSeconds();
    const claims = requestClaims(request, ISSUER, now);
    const values: RequestValues = {
      clientId: request.clientId,
      nonce: request.nonce,
      extra: claims.auth_time ? { auth_time: claims.auth_time } : undefined,
    };
    const start: MinterStart = {
      shared: { header: formatJson(defaultHeader()), payload: formatJson(claims), signing: { kind: 'issuer' } },
      now,
    };
    return [values, start] as const;
  }, [request]);
  const minter = useMinter(start, values);
  const { copied, copy } = useCopy();
  const token = minter.result.ok === true ? minter.result.minted.token : undefined;
  const host = hostOf(request.redirectUri);

  return (
    <>
      <div class="intro">
        <h1>
          Mint a token for <span class="client-id">{request.clientId}</span>
        </h1>
        <p>
          <strong>The app sent you here to log in, but this test issuer signs whatever you tell it to.</strong> Write who you
          want to be, and you’re sent back with the token.
        </p>
      </div>
      <div class="tool">
        <InputCard minter={minter} request={values} before={<Facts target={request} responseType="id_token" />} />
        <TokenCard
          minter={minter}
          actions={
            <>
              <button
                type="button"
                class="button primary"
                disabled={!token}
                onClick={() => token && sendResponse(tokenResponse(request, token))}
              >
                Mint and return to {host}
              </button>
              <button type="button" class="button" disabled={!token} onClick={() => token && copy('token', token)}>
                {copied === 'token' ? 'Copied' : 'Copy token'}
              </button>
              <button
                type="button"
                class="button"
                onClick={() => sendResponse(errorResponse(request, 'access_denied', "The request was denied on this issuer's page."))}
              >
                Deny and return an error
              </button>
            </>
          }
        />
      </div>
      <Warning />
    </>
  );
}

function ErrorPage({ target, clientId, error, description }: { target?: ResponseTarget; clientId?: string; error: string; description: string }) {
  return (
    <>
      <h1 class="lone-title">{target ? 'There’s a problem with this request' : 'This request can’t be answered'}</h1>
      <section class="sheet request-error">
        {target && <Facts target={target} />}
        <p>
          <code class="error-code">{error}</code> {description}
        </p>
        {target ? (
          <div class="actions">
            <button type="button" class="button primary" onClick={() => sendResponse(errorResponse(target, error, description))}>
              Return the error to {hostOf(target.redirectUri)}
            </button>
          </div>
        ) : (
          <p class="muted">Without a usable redirect_uri there’s nowhere to send the answer.</p>
        )}
        {clientId && (
          <p class="muted">
            Client: <code>{clientId}</code>
          </p>
        )}
      </section>
    </>
  );
}

export default function AuthorizeTool() {
  const parsed = useMemo(() => parseAuthorizationRequest(new URLSearchParams(location.search)), []);
  switch (parsed.kind) {
    case 'ok':
      return <RequestPage request={parsed.request} />;
    case 'error':
      return <ErrorPage {...parsed} />;
    case 'fatal':
      return <ErrorPage error={parsed.error} description={parsed.description} />;
  }
}
