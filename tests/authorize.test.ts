import { describe, expect, it } from 'vitest';
import {
  errorResponse,
  parseAuthorizationRequest,
  requestClaims,
  tokenResponse,
} from '../src/authorize/request.ts';

const valid = {
  client_id: 'my-app',
  redirect_uri: 'https://rp.example/callback?x=1',
  response_type: 'id_token',
  scope: 'openid',
  nonce: 'n-123',
  state: 's-456',
};

const parse = (params: Record<string, string>) => parseAuthorizationRequest(new URLSearchParams(params));

describe('parseAuthorizationRequest', () => {
  it('accepts an implicit-flow request', () => {
    const parsed = parse(valid);
    expect(parsed).toEqual({
      kind: 'ok',
      request: {
        clientId: 'my-app',
        redirectUri: 'https://rp.example/callback?x=1',
        mode: 'fragment',
        state: 's-456',
        nonce: 'n-123',
        scopes: ['openid'],
        maxAge: undefined,
        loginHint: undefined,
      },
    });
  });

  it('accepts form_post', () => {
    const parsed = parse({ ...valid, response_mode: 'form_post' });
    expect(parsed.kind === 'ok' && parsed.request.mode).toBe('form_post');
  });

  it.each([
    [{ client_id: '' }, /client_id/],
    [{ redirect_uri: '' }, /redirect_uri/],
    [{ redirect_uri: '/relative' }, /absolute/],
    [{ redirect_uri: 'javascript:alert(1)' }, /http or https/],
    [{ redirect_uri: 'https://rp.example/#frag' }, /fragment/],
  ])('cannot answer %j at all', (changes, message) => {
    const parsed = parse({ ...valid, ...changes });
    expect(parsed.kind).toBe('fatal');
    expect(parsed.kind === 'fatal' && parsed.description).toMatch(message);
  });

  it.each([
    [{ response_type: 'code' }, 'unsupported_response_type', 'query'],
    [{ response_type: 'id_token token' }, 'unsupported_response_type', 'query'],
    [{ response_type: '' }, 'invalid_request', 'fragment'],
    [{ response_mode: 'query' }, 'invalid_request', 'query'],
    [{ scope: 'profile' }, 'invalid_scope', 'fragment'],
    [{ nonce: '' }, 'invalid_request', 'fragment'],
    [{ prompt: 'none' }, 'interaction_required', 'fragment'],
    [{ max_age: '-1' }, 'invalid_request', 'fragment'],
    [{ request: 'eyJ...' }, 'request_not_supported', 'fragment'],
    [{ request_uri: 'https://rp.example/r' }, 'request_uri_not_supported', 'fragment'],
  ])('returns an error for %j', (changes, error, mode) => {
    const parsed = parse({ ...valid, ...changes });
    expect(parsed.kind).toBe('error');
    if (parsed.kind !== 'error') return;
    expect(parsed.error).toBe(error);
    expect(parsed.target).toEqual({ redirectUri: valid.redirect_uri, mode, state: 's-456' });
  });
});

describe('requestClaims', () => {
  it('carries the client ID, nonce and scope claims', () => {
    const parsed = parse({ ...valid, scope: 'openid profile email', max_age: '0', login_hint: 'bob@example.com' });
    if (parsed.kind !== 'ok') throw new Error('expected ok');
    expect(requestClaims(parsed.request, 'https://iss', 1000)).toEqual({
      iss: 'https://iss',
      sub: 'bob@example.com',
      aud: 'my-app',
      iat: 1000,
      exp: 4600,
      nonce: 'n-123',
      auth_time: 1000,
      name: 'Test Subject',
      preferred_username: 'bob@example.com',
      email: 'bob@example.com',
      email_verified: true,
    });
  });
});

describe('responses', () => {
  const target = { redirectUri: 'https://rp.example/cb?x=1', state: 's 1' };

  it('put the token in the fragment', () => {
    expect(tokenResponse({ ...target, mode: 'fragment' }, 'a.b.c')).toEqual({
      method: 'redirect',
      url: 'https://rp.example/cb?x=1#id_token=a.b.c&state=s+1',
    });
  });

  it('post the token as a form', () => {
    expect(tokenResponse({ ...target, mode: 'form_post' }, 'a.b.c')).toEqual({
      method: 'form_post',
      action: 'https://rp.example/cb?x=1',
      fields: { id_token: 'a.b.c', state: 's 1' },
    });
  });

  it('put errors in the query when asked', () => {
    expect(errorResponse({ ...target, mode: 'query' }, 'access_denied')).toEqual({
      method: 'redirect',
      url: 'https://rp.example/cb?x=1&error=access_denied&state=s+1',
    });
  });
});
