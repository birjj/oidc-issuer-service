// The site in a real browser: a relying party (openid-client) runs the
// implicit flow against /authorize, and the Mint and Verify pages agree with
// jose about the tokens they show.
import { createRemoteJWKSet, jwtVerify } from 'jose';
import * as client from 'openid-client';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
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

  it('runs the example login on the landing page, with the Verifier as the relying party', async () => {
    const page = await browser.newPage();
    await page.goto(site.issuer);
    await page.getByRole('link', { name: 'Try an example login' }).click();
    await page.getByRole('button', { name: 'Mint and return to' }).click();
    await page.waitForURL(/\/verify#id_token=/);
    await page.getByText('Valid token').waitFor();
    await page.close();
  });

  it('returns access_denied when the Author denies', async () => {
    const { current, nonce, state } = await authorize('fragment', async (page) => {
      await page.getByRole('button', { name: 'Deny and return an error' }).click();
    });
    await expect(client.implicitAuthentication(config, current, nonce, { expectedState: state })).rejects.toMatchObject({
      error: 'access_denied',
    });
  });

  it('lets an edited token through to the relying party, which rejects it', async () => {
    const { current, nonce, state } = await authorize('fragment', async (page: Page) => {
      const payload = JSON.parse(await page.locator('#payload').inputValue());
      payload.exp = payload.iat - 60;
      await page.locator('#payload').fill(JSON.stringify(payload, null, 2));
      await page.waitForFunction(() => document.querySelector('[data-testid=token]')?.textContent?.length);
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
    await page.goto(`${site.issuer}/mint`);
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

    await page.close();
  });

  it('shows every Bad Token, and the Verifier rejects and names them', async () => {
    const page = await browser.newPage();
    await page.goto(`${site.issuer}/bad-tokens`);
    await expect(page.getByRole('article').count()).resolves.toBe(11);
    await page.locator('#alg-none').getByRole('link', { name: 'Verify' }).click();
    await page.getByRole('heading', { name: 'Rejected: alg: none' }).waitFor();

    await page.goto(`${site.issuer}/traps#expired`); // the old address
    await page.waitForURL('**/bad-tokens#expired');
    await page.locator('#expired').getByRole('link', { name: 'Edit', exact: true }).click();
    await page.getByText('Bad token: Expired').waitFor();
    const jwks = createRemoteJWKSet(new URL(`${site.issuer}/.well-known/jwks.json`));
    // The note shows a moment before the token has been signed again.
    await vi.waitFor(async () => {
      const token = await page.getByTestId('token').textContent();
      await expect(jwtVerify(token!, jwks)).rejects.toMatchObject({ claim: 'exp' });
    });
    await page.close();
  });

  it('explains keys when they are clicked', async () => {
    const page = await browser.newPage();
    await page.goto(`${site.issuer}/bad-tokens`);
    await page.locator('#expired').getByRole('button', { name: '"exp"' }).click();
    await page.getByTestId('keytip').getByText('Expiration time').waitFor();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('keytip').isVisible()).resolves.toBe(false);

    // A press outside closes it at once, without waiting for the release.
    await page.locator('#expired').getByRole('button', { name: '"exp"' }).click();
    await page.getByTestId('keytip').waitFor();
    await page.mouse.move(4, 4);
    await page.mouse.down();
    await expect(page.getByTestId('keytip').isVisible()).resolves.toBe(false);
    await page.mouse.up();

    // In an editor, a click that lands on a key opens it too, and leaves the caret where it was.
    await page.goto(`${site.issuer}/mint`);
    await expect(page.getByRole('button', { name: 'Minimal' }).getAttribute('aria-pressed')).resolves.toBe('true');
    const caret = () => page.locator('#payload').evaluate((el: HTMLTextAreaElement) => el.selectionStart);
    await page.locator('#payload').focus();
    await page.locator('#payload').evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(1, 1));
    const key = page.locator('.editor-keys [data-key="iat"]');
    const box = await key.boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.getByTestId('keytip').getByText('Issued at').waitFor();
    await expect(caret()).resolves.toBe(1);
    await page.keyboard.type('x');
    await expect(page.getByTestId('keytip').isVisible()).resolves.toBe(false);
    await page.close();
  });

  it('shows one flow at a time', async () => {
    const page = await browser.newPage();
    const shown = () => page.locator('.flow:visible').evaluateAll((flows: Element[]) => flows.map((flow) => flow.id));
    await page.goto(`${site.issuer}/how-oidc-works#hybrid`);
    await page.getByRole('tab', { selected: true, name: 'Hybrid flow' }).waitFor();
    await expect(shown()).resolves.toEqual(['hybrid']);
    await page.getByRole('tab', { name: 'Implicit flow' }).click();
    await expect(shown()).resolves.toEqual(['implicit']);
    await page.keyboard.press('ArrowLeft');
    await expect(shown()).resolves.toEqual(['authorization-code']);
    expect(new URL(page.url()).hash).toBe('#authorization-code');
    await page.close();
  });

  it('restores the editor from a share link', async () => {
    const page = await browser.newPage();
    await page.goto(`${site.issuer}/mint`);
    await page.locator('#payload').fill('{ "sub": "shared" }');
    await page.waitForFunction(() => location.hash.startsWith('#s='));
    const link = page.url();
    const other = await browser.newPage();
    await other.goto(link);
    await expect(other.locator('#payload').inputValue()).resolves.toBe('{ "sub": "shared" }');

    // Share links from before Mint had its own page point at the front page.
    const old = await browser.newPage();
    await old.goto(link.replace('/mint#', '/#'));
    await old.waitForURL('**/mint#s=*');
    await vi.waitFor(async () => expect(await old.locator('#payload').inputValue()).toBe('{ "sub": "shared" }'));
    await old.close();
    await page.close();
    await other.close();
  });
});
