// A JSON editor: a transparent textarea over a highlighted copy of its text,
// so the browser does the editing and we only do the colours.
import { Component } from 'preact';
import type { KeyDoc } from '../claims/glossary.ts';
import type { Hints } from '../mint/hints.ts';
import { highlightJson } from './json.tsx';
import { closeKeyTip } from './keytip.tsx';

export type Part = 'header' | 'payload' | 'signature';

interface Props {
  id: string;
  label: string;
  part: Part;
  value: string;
  onInput: (value: string) => void;
  hints?: Hints;
  /** Explanations for top-level keys, opened by clicking a key. */
  docs?: Record<string, KeyDoc>;
  error?: string;
}

/** Redrawn only when its props change, so typing in one editor leaves the other alone. */
export class JsonEditor extends Component<Props> {
  shouldComponentUpdate(next: Props) {
    const keys = new Set([...Object.keys(this.props), ...Object.keys(next)]) as Set<keyof Props>;
    return [...keys].some((key) => this.props[key] !== next[key]);
  }

  render(props: Props) {
    return <Editor {...props} />;
  }
}

function Editor({ id, label, part, value, onInput, hints, docs = {}, error }: Props) {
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
            {highlightJson(shown, { hints, docs })}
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
            onInput={(event) => {
              closeKeyTip();
              onInput(event.currentTarget.value);
            }}
            onKeyDown={indentOnTab}
          />
          <pre class="editor-keys" aria-hidden="true">
            {highlightJson(shown, { hints, docs, keys: 'hit' })}
          </pre>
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
