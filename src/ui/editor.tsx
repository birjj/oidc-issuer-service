// A JSON editor: a transparent textarea over a highlighted copy of its text,
// so the browser does the editing and we only do the colours.
import type { Hints } from '../mint/hints.ts';
import { highlightJson } from './json.tsx';

export type Part = 'header' | 'payload' | 'signature';

interface Props {
  id: string;
  label: string;
  part: Part;
  value: string;
  onInput: (value: string) => void;
  hints?: Hints;
  error?: string;
}

export function JsonEditor({ id, label, part, value, onInput, hints, error }: Props) {
  // A trailing newline needs something after it to take up a line.
  const shown = value.endsWith('\n') ? `${value} ` : value;
  return (
    <section class={`part part-${part}`}>
      <label class="part-label" for={id}>
        <span class="dot" />
        {label}
      </label>
      <div class={`editor${error ? ' has-error' : ''}`}>
        <div class="editor-inner">
          <pre class="editor-highlight" aria-hidden="true">
            {highlightJson(shown, hints)}
          </pre>
          <textarea
            id={id}
            value={value}
            spellcheck={false}
            autocapitalize="off"
            autocomplete="off"
            wrap="off"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            onInput={(event) => onInput(event.currentTarget.value)}
            onKeyDown={indentOnTab}
          />
        </div>
      </div>
      {error && (
        <p class="field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </section>
  );
}

/** Tab indents by two spaces; Escape then Tab still leaves the field. */
function indentOnTab(event: KeyboardEvent) {
  const textarea = event.currentTarget as HTMLTextAreaElement;
  if (event.key === 'Escape') {
    textarea.dataset.tabOut = 'true';
    return;
  }
  if (event.key !== 'Tab' || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
  if (textarea.dataset.tabOut) {
    delete textarea.dataset.tabOut;
    return;
  }
  event.preventDefault();
  // execCommand keeps the browser's undo history intact.
  document.execCommand('insertText', false, '  ');
}
