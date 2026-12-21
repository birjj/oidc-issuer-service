// The explanation of a JSON key, shown in a popover next to it. One popover
// serves the whole page: it uses the browser's popover top layer, so it is
// never clipped by a scrolling box. It closes on Escape or a press outside,
// and follows its key when the page scrolls.

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { KeyDoc } from '../claims/glossary.ts';

interface OpenTip {
  key: string;
  doc: KeyDoc;
  anchor: Element;
}

type Listener = (tip: OpenTip | undefined) => void;
const listeners = new Set<Listener>();

// A click on the key whose tip is open first closes it (on pointerdown),
// then reaches the key: that click should not reopen it.
let lastClosed: Element | undefined;

export function openKeyTip(key: string, doc: KeyDoc, anchor: Element) {
  if (lastClosed === anchor) return;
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

  // The popover is manual: the browser's own light dismiss waits for the
  // pointer to come back up, which feels slow. Close on the press instead.
  const current = useRef<OpenTip>(undefined);
  current.current = tip;
  useEffect(() => {
    const el = ref.current!;
    const onPointerDown = (event: PointerEvent) => {
      const open = current.current;
      lastClosed = undefined;
      if (!open || el.contains(event.target as Node)) return;
      if (open.anchor.contains(event.target as Node)) lastClosed = open.anchor;
      closeKeyTip();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && current.current) closeKeyTip();
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown);
    };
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
    // Follow the key when the page or a box scrolls; close if it scrolls away.
    let frame = 0;
    const follow = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const rect = tip.anchor.getBoundingClientRect();
        if (!tip.anchor.isConnected || rect.bottom < 0 || rect.top > window.innerHeight) closeKeyTip();
        else place();
      });
    };
    window.addEventListener('scroll', follow, { passive: true, capture: true });
    window.addEventListener('resize', follow);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', follow, { capture: true });
      window.removeEventListener('resize', follow);
    };
  }, [tip]);

  return (
    <div ref={ref} popover="manual" class="keytip" role="dialog" aria-labelledby="keytip-title" data-testid="keytip">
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
