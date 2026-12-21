// The explanation of a JSON key, shown in a popover next to it. Keys that
// have one carry `data-doc` (which part they belong to) and `data-key`,
// whether the page drew them or an island did: one listener on the document
// handles them all, so a key works as soon as this script runs. The popover
// lives in the browser's top layer, so a scrolling box never clips it. It
// closes on Escape or a press outside, and follows its key when the page
// scrolls.
import { HEADER_DOCS, PAYLOAD_DOCS, type KeyDoc } from '../claims/glossary.ts';

const DOCS: Record<string, Record<string, KeyDoc>> = { header: HEADER_DOCS, payload: PAYLOAD_DOCS };

let tip: HTMLElement | undefined;
let anchor: Element | undefined;
// A click on the key whose tip is open first closes it (on pointerdown),
// then reaches the key: that click should not reopen it.
let lastClosed: Element | undefined;
let frame = 0;

/** Draws the popover. Called once, from the page layout. */
export function initKeyTips(element: HTMLElement) {
  tip = element;
  document.addEventListener('pointerdown', onPointerDown, true);
  // A press on a key over an editor must not take focus (or the caret) from it.
  document.addEventListener('mousedown', (event) => {
    if (event.target instanceof Element && event.target.closest('.key-hit')) event.preventDefault();
  });
  document.addEventListener('click', onClick);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && anchor) closeKeyTip();
  });
}

export function closeKeyTip() {
  if (!anchor || !tip) return;
  anchor = undefined;
  tip.hidePopover();
  cancelAnimationFrame(frame);
  window.removeEventListener('scroll', follow, { capture: true });
  window.removeEventListener('resize', follow);
}

// The browser's own light dismiss waits for the pointer to come back up,
// which feels slow. Close on the press instead.
function onPointerDown(event: PointerEvent) {
  lastClosed = undefined;
  if (!anchor || !tip || !(event.target instanceof Node) || tip.contains(event.target)) return;
  if (anchor.contains(event.target)) lastClosed = anchor;
  closeKeyTip();
}

function onClick(event: MouseEvent) {
  const key = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-doc][data-key]') : null;
  if (!key) return;
  if (key === lastClosed) {
    lastClosed = undefined;
    return;
  }
  // From the keyboard, a second press closes it.
  if (key === anchor) return closeKeyTip();
  const name = key.dataset.key!;
  const doc = DOCS[key.dataset.doc!]?.[name];
  if (doc) open(key, name, doc);
}

function open(key: Element, name: string, doc: KeyDoc) {
  if (!tip) return;
  const [title, text, source] = tip.children as unknown as [HTMLElement, HTMLElement, HTMLAnchorElement];
  title.replaceChildren(code(name), ` ${doc.name}`);
  text.replaceChildren(...rich(doc.text));
  source.href = doc.source.url;
  source.textContent = doc.source.label;

  const wasOpen = anchor !== undefined;
  anchor = key;
  if (!tip.matches(':popover-open')) tip.showPopover();
  place();
  if (!wasOpen) {
    window.addEventListener('scroll', follow, { passive: true, capture: true });
    window.addEventListener('resize', follow);
  }
}

/** Below the key, or above it if there is no room below. */
function place() {
  if (!anchor || !tip) return;
  const rect = anchor.getBoundingClientRect();
  const width = tip.offsetWidth;
  const height = tip.offsetHeight;
  const left = Math.min(Math.max(8, rect.left - 10), window.innerWidth - width - 8);
  const below = rect.bottom + 8;
  const top = below + height > window.innerHeight - 8 && rect.top - height - 8 > 8 ? rect.top - height - 8 : below;
  tip.style.left = `${left}px`;
  tip.style.top = `${top}px`;
}

// Follow the key when the page or a box scrolls; close if it scrolls away.
function follow() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    if (!anchor.isConnected || rect.bottom < 0 || rect.top > window.innerHeight) closeKeyTip();
    else place();
  });
}

function code(text: string) {
  const element = document.createElement('code');
  element.textContent = text;
  return element;
}

/** `backticks` mark code. */
function rich(text: string): (string | Node)[] {
  return text.split('`').map((part, i) => (i % 2 === 1 ? code(part) : part));
}
