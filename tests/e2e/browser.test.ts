// The site in a real browser: a relying party (openid-client) runs the
// implicit flow against /authorize, and the Mint and Verify pages agree with
// jose about the tokens they show.
import { createRemoteJWKSet, jwtVerify } from 'jose';
import * as client from 'openid-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadPlaywright, type Browser, type Page, type Route } from '../support/playwright.ts';
import { buildAndServeSite, type Site } from '../support/site.ts';

const playwright = loadPlaywright();
const CALLBACK = 'https://rp.example/callback';

describe.skipIf(!playwright)('in a browser', () => {
  let site: Site;
  let browser: Browser;
  let config: client.Configuration;

  beforeAll(async () => {
    site = await buildAndServeSite();
    browser = await playwright!.chromium.launch();
    browser.newPage = ((newPage) => async () => {
      const page = await newPage();
      page.setDefaultTimeout(10_000);
      return page;
    })(browser.newPage.bind(browser));
    config = await client.discovery(new URL(site.issuer), 'my-app', undefined, undefined, {
      execute: [client.allowInsecureRequests],
    });
    client.useIdTokenResponseType(config);
  }, 120_000);

  afterAll(async () => {
    await browser?.close();
    await site?.close();
  });

  /** Opens /authorize for a fresh request and captures what comes back to the relying party. */
  async function authorize(responseMode: 'fragment' | 'form_post', act: (page: Page) => Promise<void>) {
    const nonce = client.randomNonce();
    const state = client.randomState();
    const url = client.buildAuthorizationUrl(config, {
      redirect_uri: CALLBACK,
      scope: 'openid email',
      nonce,
      state,
      response_mode: responseMode,
    });
    const page = await browser.newPage();
    let returned: Request | undefined;
    await page.route(`${CALLBACK}**`, async (route: Route) => {
      const request = route.request();
      returned =
        request.method() === 'POST'
          ? new Request(CALLBACK, {
              method: 'POST',
              headers: { 'content-type': (await request.headerValue('content-type')) ?? '' },
              body: request.postData() ?? '',
            })
          : undefined;
      await route.fulfill({ contentType: 'text/html', body: '<p>Back at the relying party</p>' });
    });
    await page.goto(url.href);
    await act(page);
    await page.waitForURL(`${CALLBACK}**`);
    const current = returned ?? new URL(page.url());
    await page.close();
    return { current, nonce, state };
  }

  it.each(['fragment', 'form_post'] as const)('completes an implicit-flow login (%s)', async (mode) => {
    const { current, nonce, state } = await authorize(mode, async (page) => {
      await expect(page.getByRole('heading', { level: 1 }).textContent()).resolves.toBe('Mint a token for my-app');
      await page.getByRole('button', { name: 'Mint and return to rp.example' }).click();
    });
    const claims = await client.implicitAuthentication(config, current, nonce, { expectedState: state });
    expect(claims).toMatchObject({ iss: site.issuer, aud: 'my-app', nonce, email_verified: true });
  });

  it('returns access_denied when the Author denies', async () => {
    const { current, nonce, state } = await authorize('fragment', async (page) => {
      await page.getByRole('button', { name: 'Deny and return an error' }).click();
    });
    await expect(client.implicitAuthentication(config, current, nonce, { expectedState: state })).rejects.toMatchObject({
      error: 'access_denied',
    });
  });

  it('lets a Trap through to the relying party, which rejects it', async () => {
    const { current, nonce, state } = await authorize('fragment', async (page) => {
      await page.locator('#trap-expired').getByRole('button', { name: 'Use this trap' }).click();
      await page.getByRole('button', { name: 'Mint and return to rp.example' }).click();
    });
    await expect(client.implicitAuthentication(config, current, nonce, { expectedState: state })).rejects.toMatchObject({
      cause: { cause: { claim: 'exp' } },
    });
  });

  it('sends errors back for requests it cannot honour', async () => {
    const page = await browser.newPage();
    await page.route(`${CALLBACK}**`, (route: Route) => route.fulfill({ contentType: 'text/html', body: '' }));
    await page.goto(`${site.issuer}/authorize?client_id=my-app&redirect_uri=${encodeURIComponent(CALLBACK)}&response_type=code&state=s1`);
    await page.getByText('unsupported_response_type').waitFor();
    await page.getByRole('button', { name: 'Return the error to rp.example' }).click();
    await page.waitForURL(`${CALLBACK}?error=unsupported_response_type&**`);
    await page.close();
  });

  it('mints a token on the Mint page that verifies, and the Verifier agrees', async () => {
    const page = await browser.newPage();
    await page.goto(site.issuer);
    await page.getByRole('button', { name: 'GitHub Actions' }).click();
    await page.getByLabel('Signed with').selectOption('issuer-ES256');
    // The token is re-signed asynchronously.
    await page.waitForFunction(() => document.querySelector('[data-testid=token]')?.textContent?.startsWith('eyJhbGciOiJFUzI1Ni'));
    const token = await page.getByTestId('token').textContent();
    const { payload, protectedHeader } = await jwtVerify(token!, createRemoteJWKSet(new URL(`${site.issuer}/.well-known/jwks.json`)), {
      issuer: site.issuer,
      audience: 'sts.amazonaws.com',
    });
    expect(protectedHeader).toMatchObject({ alg: 'ES256', kid: 'jfagerberg-es256' });
    expect(payload.repository).toBe('example-org/example-repo');

    await page.getByRole('link', { name: 'Verify this token' }).click();
    await page.waitForURL(/\/verify#token=/);
    await page.getByText('Valid token').waitFor();

    await page.goto(site.issuer);
    await page.locator('#trap-alg-none').getByRole('button', { name: 'Use this trap' }).click();
    await page.waitForFunction(() => document.querySelector('[data-testid=token]')?.textContent?.endsWith('.'));
    await page.getByRole('link', { name: 'Verify this token' }).click();
    await page.getByRole('heading', { name: 'Rejected: alg: none' }).waitFor();
    await page.close();
  });

  it('restores the editor from a share link', async () => {
    const page = await browser.newPage();
    await page.goto(site.issuer);
    await page.locator('#payload').fill('{ "sub": "shared" }');
    await page.waitForFunction(() => location.hash.startsWith('#s='));
    const link = page.url();
    const other = await browser.newPage();
    await other.goto(link);
    await expect(other.locator('#payload').inputValue()).resolves.toBe('{ "sub": "shared" }');
    await page.close();
    await other.close();
  });
});
