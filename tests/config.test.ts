import { describe, expect, it } from 'vitest';
import { resolveIssuer } from '../src/issuer/config.ts';

describe('resolveIssuer', () => {
  it('prefers an explicit ISSUER', () => {
    expect(resolveIssuer({ ISSUER: 'https://oidc.example.com', URL: 'https://other.example' })).toBe(
      'https://oidc.example.com',
    );
  });

  it('uses Netlify URL in production and DEPLOY_PRIME_URL elsewhere', () => {
    const env = { URL: 'https://oidc.example.com', DEPLOY_PRIME_URL: 'https://deploy-preview-3--x.netlify.app' };
    expect(resolveIssuer({ ...env, CONTEXT: 'production' })).toBe('https://oidc.example.com');
    expect(resolveIssuer({ ...env, CONTEXT: 'deploy-preview' })).toBe('https://deploy-preview-3--x.netlify.app');
  });

  it('falls back to localhost', () => {
    expect(resolveIssuer({})).toBe('http://localhost:5173');
  });

  it('strips trailing slashes, because iss is compared exactly', () => {
    expect(resolveIssuer({ ISSUER: 'https://oidc.example.com/' })).toBe('https://oidc.example.com');
    expect(resolveIssuer({ ISSUER: 'https://example.com/issuer/' })).toBe('https://example.com/issuer');
  });

  it('rejects issuers that relying parties would refuse', () => {
    expect(() => resolveIssuer({ ISSUER: 'http://oidc.example.com' })).toThrow(/https/);
    expect(() => resolveIssuer({ ISSUER: 'https://oidc.example.com/?x=1' })).toThrow(/query/);
    expect(() => resolveIssuer({ ISSUER: 'not a url' })).toThrow(/valid URL/);
  });
});
