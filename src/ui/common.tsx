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

export function Warning() {
  return (
    <p class="warning" role="note">
      <strong>Anyone can mint tokens for this issuer.</strong> Its private keys are public (on purpose), so never trust it in
      a real account, cloud role or production system.
    </p>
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
