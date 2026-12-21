// Authorization Requests: what a relying party sends to /authorize, and the
// responses this Issuer sends back. Only the implicit flow with
// `response_type=id_token` is supported. Nothing is sent back until the
// Author clicks, so any redirect_uri is accepted.
import type { Claims } from '../mint/presets.ts';

export type ResponseMode = 'fragment' | 'query' | 'form_post';

export interface ResponseTarget {
  redirectUri: string;
  mode: ResponseMode;
  state?: string;
}

export interface AuthorizationRequest extends ResponseTarget {
  clientId: string;
  mode: 'fragment' | 'form_post';
  nonce: string;
  scopes: string[];
  maxAge?: number;
  loginHint?: string;
}

export type ParsedRequest =
  /** No usable redirect_uri: the error can only be shown on the page. */
  | { kind: 'fatal'; error: string; description: string }
  /** The request is wrong but the error can be sent back to the relying party. */
  | { kind: 'error'; target: ResponseTarget; clientId: string; error: string; description: string }
  | { kind: 'ok'; request: AuthorizationRequest };

/** A response the browser carries back to the relying party. */
export type AuthorizationResponse =
  | { method: 'redirect'; url: string }
  | { method: 'form_post'; action: string; fields: Record<string, string> };

export function parseAuthorizationRequest(params: URLSearchParams): ParsedRequest {
  const get = (name: string) => {
    const value = params.get(name);
    return value === null || value === '' ? undefined : value;
  };

  const clientId = get('client_id');
  if (!clientId) return { kind: 'fatal', error: 'invalid_request', description: 'The request is missing a client_id.' };

  const redirectUri = get('redirect_uri');
  if (!redirectUri) return { kind: 'fatal', error: 'invalid_request', description: 'The request is missing a redirect_uri.' };
  let url: URL;
  try {
    url = new URL(redirectUri);
  } catch {
    return { kind: 'fatal', error: 'invalid_request', description: `redirect_uri has to be an absolute URL, but was: ${redirectUri}` };
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return { kind: 'fatal', error: 'invalid_request', description: `redirect_uri has to be http or https, not ${url.protocol}` };
  }
  if (url.hash) return { kind: 'fatal', error: 'invalid_request', description: "redirect_uri can't contain a fragment." };

  const state = get('state');
  const responseType = get('response_type');
  const requestedMode = get('response_mode');
  // Errors go back the way the relying party expects its response.
  const defaultMode: ResponseMode = responseType === undefined || responseType === 'id_token' ? 'fragment' : 'query';
  const errorMode: ResponseMode =
    requestedMode === 'fragment' || requestedMode === 'query' || requestedMode === 'form_post' ? requestedMode : defaultMode;
  const target: ResponseTarget = { redirectUri, mode: errorMode, state };
  const error = (code: string, description: string): ParsedRequest => ({ kind: 'error', target, clientId, error: code, description });

  if (params.has('request')) return error('request_not_supported', "This issuer doesn't support request objects.");
  if (params.has('request_uri')) return error('request_uri_not_supported', "This issuer doesn't support request_uri.");
  if (!responseType) return error('invalid_request', 'The request is missing a response_type.');
  if (responseType !== 'id_token') {
    return error(
      'unsupported_response_type',
      `This issuer only supports the implicit flow (response_type=id_token), not ${responseType}.`,
    );
  }
  if (requestedMode !== undefined && requestedMode !== 'fragment' && requestedMode !== 'form_post') {
    return error('invalid_request', `response_mode ${requestedMode} can't be used with response_type=id_token. Use fragment or form_post instead.`);
  }
  const scopes = (get('scope') ?? '').split(' ').filter(Boolean);
  if (!scopes.includes('openid')) return error('invalid_scope', 'The scope has to include openid.');
  const nonce = get('nonce');
  if (!nonce) return error('invalid_request', 'The implicit flow requires a nonce.');
  if ((get('prompt') ?? '').split(' ').includes('none')) {
    return error('interaction_required', "This issuer always needs someone to mint the token by hand, so prompt=none can't work.");
  }

  const maxAgeText = get('max_age');
  let maxAge: number | undefined;
  if (maxAgeText !== undefined) {
    maxAge = Number(maxAgeText);
    if (!Number.isInteger(maxAge) || maxAge < 0) return error('invalid_request', 'max_age has to be a non-negative integer.');
  }

  return {
    kind: 'ok',
    request: {
      clientId,
      redirectUri,
      mode: (requestedMode as 'fragment' | 'form_post' | undefined) ?? 'fragment',
      state,
      nonce,
      scopes,
      maxAge,
      loginHint: get('login_hint'),
    },
  };
}

/** The Claim Set an Authorization Request starts from. */
export function requestClaims(request: AuthorizationRequest, issuer: string, now: number): Claims {
  const subject = request.loginHint ?? 'test-subject';
  const claims: Claims = {
    iss: issuer,
    sub: subject,
    aud: request.clientId,
    iat: now,
    exp: now + 3600,
    nonce: request.nonce,
  };
  if (request.maxAge !== undefined) claims.auth_time = now;
  if (request.scopes.includes('profile')) {
    claims.name = 'Test Subject';
    claims.preferred_username = subject;
  }
  if (request.scopes.includes('email')) {
    claims.email = subject.includes('@') ? subject : 'test-subject@example.com';
    claims.email_verified = true;
  }
  return claims;
}

export function buildResponse(target: ResponseTarget, params: Record<string, string>): AuthorizationResponse {
  const fields: Record<string, string> = { ...params };
  if (target.state !== undefined) fields.state = target.state;

  if (target.mode === 'form_post') return { method: 'form_post', action: target.redirectUri, fields };

  const url = new URL(target.redirectUri);
  if (target.mode === 'query') {
    for (const [name, value] of Object.entries(fields)) url.searchParams.set(name, value);
  } else {
    url.hash = new URLSearchParams(fields).toString();
  }
  return { method: 'redirect', url: url.toString() };
}

export const tokenResponse = (target: ResponseTarget, idToken: string) => buildResponse(target, { id_token: idToken });

export const errorResponse = (target: ResponseTarget, error: string, description?: string) =>
  buildResponse(target, description ? { error, error_description: description } : { error });

/** Sends the browser on with a response. */
export function sendResponse(response: AuthorizationResponse, doc: Document = document): void {
  if (response.method === 'redirect') {
    doc.location.assign(response.url);
    return;
  }
  const form = doc.createElement('form');
  form.method = 'post';
  form.action = response.action;
  form.hidden = true;
  for (const [name, value] of Object.entries(response.fields)) {
    const input = doc.createElement('input');
    input.type = 'hidden';
    input.name = name;
    input.value = value;
    form.append(input);
  }
  doc.body.append(form);
  form.submit();
}
