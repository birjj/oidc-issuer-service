// Pieces shared by every page.
import '@fontsource-variable/inter/index.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '../styles.css';
import type { ComponentChildren } from 'preact';
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { PATHS } from '../issuer/metadata.ts';
import { KeyTipHost } from './keytip.tsx';

export const ISSUER = __ISSUER__;
export const ISSUER_HOST = new URL(ISSUER).host;
export const SOURCE_URL = 'https://github.com/birjj/oidc-issuer-service';

/** Text from the copy: `backticks` become code and {issuer} this Issuer. */
export function Rich({ text }: { text: string }) {
  const parts = text.replaceAll('{issuer}', ISSUER).split('`');
  return <>{parts.map((part, i) => (i % 2 === 1 ? <code key={i}>{part}</code> : part))}</>;
}

type Page = 'mint' | 'verify' | 'authorize' | 'traps';

export function SiteHeader({ page }: { page: Page }) {
  const link = (href: string, label: string, current: boolean) => (
    <a href={href} aria-current={current ? 'page' : undefined}>
      {label}
    </a>
  );
  return (
    <header class="site-header">
      <a class="brand" href="/">
        {ISSUER_HOST}
      </a>
      <nav>
        {link('/', 'Mint', page === 'mint')}
        {link('/verify', 'Verify', page === 'verify')}
        {link(PATHS.traps, 'Traps', page === 'traps')}
      </nav>
    </header>
  );
}

export function Warning() {
  return (
    <p class="warning" role="note">
      <strong>Anyone can mint tokens for this issuer.</strong> Its private keys are public, so never trust it in a real
      account, cloud role or production system.
    </p>
  );
}

export function Footer() {
  return (
    <footer class="site-footer">
      <a href={PATHS.discovery}>Discovery document</a>
      <a href={PATHS.jwks}>JWKS</a>
      <a href={PATHS.privateJwks}>Private keys</a>
      <a href={SOURCE_URL}>Source</a>
    </footer>
  );
}

/** Mint and /authorize use the full width for their two columns; other pages read better narrower. */
export function Shell({ page, children }: { page: Page; children: ComponentChildren }) {
  const wide = page === 'mint' || page === 'authorize';
  return (
    <div class="shell">
      <SiteHeader page={page} />
      <main class={wide ? 'wide' : 'narrow'}>{children}</main>
      <Footer />
      <KeyTipHost />
    </div>
  );
}

/** Copies text and reports which button did it, for a moment. */
export function useCopy() {
  const [copied, setCopied] = useState<string>();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = useCallback(async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(id);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(undefined), 1500);
  }, []);
  return { copied, copy };
}

export const nowSeconds = () => Math.floor(Date.now() / 1000);
