// Pieces shared by the pages and the islands.
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';

export const ISSUER = __ISSUER__;
export const ISSUER_HOST = new URL(ISSUER).host;
export const SOURCE_URL = 'https://github.com/birjj/oidc-issuer-service';

/** Text from the copy: `backticks` become code and {issuer} this Issuer. */
export function Rich({ text }: { text: string }) {
  const parts = text.replaceAll('{issuer}', ISSUER).split('`');
  return <>{parts.map((part, i) => (i % 2 === 1 ? <code key={i}>{part}</code> : part))}</>;
}

/** What the site is, for under the title of the pages that mint. */
export function About() {
  return (
    <p>
      <strong>This OIDC issuer signs whatever you tell it to.</strong> Use it to test how a system handles OIDC tokens,
      including the ones it should reject.
    </p>
  );
}

export function Warning() {
  return (
    <p class="warning" role="note">
      <strong>Anyone can mint tokens for this issuer.</strong> Its private keys are public (on purpose), so never trust it in
      a real account, cloud role or production system.
    </p>
  );
}

const ICON_PATHS = {
  pass: 'M4 10.5L8.2 14.7L16 6',
  fail: 'M5.5 5.5L14.5 14.5M14.5 5.5L5.5 14.5',
  skip: 'M6 10H14',
};

/** A check mark, a cross, or a dash for what wasn't checked. */
export function Icon({ kind, label }: { kind: keyof typeof ICON_PATHS; label?: string }) {
  return (
    <svg class={`icon icon-${kind}`} viewBox="0 0 20 20" {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': 'true' })}>
      <path d={ICON_PATHS[kind]} />
    </svg>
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
