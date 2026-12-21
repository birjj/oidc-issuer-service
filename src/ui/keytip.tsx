// The explanation of a JSON key, shown in a popover next to it. One popover
// serves the whole page: it uses the browser's popover top layer, so it is
// never clipped by a scrolling box, and closes on Escape or a click outside.
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { KeyDoc } from '../claims/glossary.ts';

interface OpenTip {
  key: string;
  doc: KeyDoc;
  anchor: Element;
}

type Listener = (tip: OpenTip | undefined) => void;
const listeners = new Set<Listener>();

// A click on the key whose tip is open first closes it (light dismiss on
// pointerdown), then reaches the key: that click should not reopen it.
let lastClosed: { anchor: Element; at: number } | undefined;

export function openKeyTip(key: string, doc: KeyDoc, anchor: Element) {
  if (lastClosed && lastClosed.anchor === anchor && performance.now() - lastClosed.at < 400) return;
  for (const listener of listeners) listener({ key, doc, anchor });
}

export function closeKeyTip() {
  for (const listener of listeners) listener(undefined);
}

function Code({ text }: { text: string }) {
  return <>{text.split('`').map((part, i) => (i % 2 === 1 ? <code key={i}>{part}</code> : part))}</>;
}

export function KeyTipHost() {
  const [tip, setTip] = useState<OpenTip>();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listeners.add(setTip);
    return () => void listeners.delete(setTip);
  }, []);

  // Keep state in step when the browser closes the popover itself.
  useEffect(() => {
    const el = ref.current!;
    const onToggle = (event: Event) => {
      if ((event as ToggleEvent).newState === 'closed') {
        setTip((current) => {
          if (current) lastClosed = { anchor: current.anchor, at: performance.now() };
          return undefined;
        });
      }
    };
    el.addEventListener('toggle', onToggle);
    return () => el.removeEventListener('toggle', onToggle);
  }, []);

  useLayoutEffect(() => {
    const el = ref.current!;
    if (!tip) {
      if (el.matches(':popover-open')) el.hidePopover();
      return;
    }
    if (!el.matches(':popover-open')) el.showPopover();
    const place = () => {
      const rect = tip.anchor.getBoundingClientRect();
      const width = el.offsetWidth;
      const height = el.offsetHeight;
      const left = Math.min(Math.max(8, rect.left - 10), window.innerWidth - width - 8);
      const below = rect.bottom + 8;
      const top = below + height > window.innerHeight - 8 && rect.top - height - 8 > 8 ? rect.top - height - 8 : below;
      el.style.left = `${left}px`;
      el.style.top = `${top}px`;
    };
    place();
    const close = () => closeKeyTip();
    window.addEventListener('scroll', close, { passive: true, capture: true });
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, { capture: true });
      window.removeEventListener('resize', close);
    };
  }, [tip]);

  return (
    <div ref={ref} popover="auto" class="keytip" role="dialog" aria-labelledby="keytip-title" data-testid="keytip">
      {tip && (
        <>
          <p class="keytip-title" id="keytip-title">
            <code>{tip.key}</code> {tip.doc.name}
          </p>
          <p class="keytip-text">
            <Code text={tip.doc.text} />
          </p>
          <a class="keytip-source" href={tip.doc.source.url} target="_blank" rel="noreferrer">
            {tip.doc.source.label}
          </a>
        </>
      )}
    </div>
  );
}

/**
 * For editors: opens the explanation when a click in the textarea lands on
 * a key that has one, using the offsets the highlighter put on its spans.
 */
export function openKeyTipAtCaret(textarea: HTMLTextAreaElement, highlight: HTMLElement, docs: Record<string, KeyDoc>) {
  if (textarea.selectionStart !== textarea.selectionEnd) return;
  const caret = textarea.selectionStart;
  for (const span of highlight.querySelectorAll<HTMLElement>('[data-key]')) {
    const start = Number(span.dataset.start);
    const end = Number(span.dataset.end);
    const key = span.dataset.key!;
    if (caret >= start && caret < end && Object.hasOwn(docs, key)) {
      openKeyTip(key, docs[key]!, span);
      return;
    }
  }
  closeKeyTip();
}
