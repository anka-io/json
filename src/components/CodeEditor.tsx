import { useEffect, useRef } from 'react';
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
  placeholder as cmPlaceholder,
  Decoration,
  type DecorationSet,
} from '@codemirror/view';
import { EditorState, StateEffect, StateField } from '@codemirror/state';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import {
  bracketMatching,
  foldGutter,
  foldKeymap,
  HighlightStyle,
  syntaxHighlighting,
} from '@codemirror/language';
import { json } from '@codemirror/lang-json';
import { searchKeymap, highlightSelectionMatches } from '@codemirror/search';
import { tags } from '@lezer/highlight';

const setErrorLineEffect = StateEffect.define<number | null>();

const errorLineDecoration = Decoration.line({ class: 'cm-error-line' });

const errorLineField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(decorations, tr) {
    decorations = decorations.map(tr.changes);
    for (const e of tr.effects) {
      if (e.is(setErrorLineEffect)) {
        if (e.value == null || e.value < 1 || e.value > tr.state.doc.lines) {
          return Decoration.none;
        }
        const line = tr.state.doc.line(e.value);
        return Decoration.set([errorLineDecoration.range(line.from)]);
      }
    }
    return decorations;
  },
  provide: (f) => EditorView.decorations.from(f),
});

const jsonHighlightStyle = HighlightStyle.define([
  { tag: tags.propertyName, color: 'var(--json-key)', fontWeight: '500' },
  { tag: tags.string, color: 'var(--json-string)' },
  { tag: tags.number, color: 'var(--json-number)' },
  { tag: tags.bool, color: 'var(--json-boolean)', fontWeight: '500' },
  { tag: tags.null, color: 'var(--json-null)', fontStyle: 'italic' },
  {
    tag: [tags.brace, tags.squareBracket, tags.punctuation, tags.separator],
    color: 'var(--json-punctuation)',
  },
]);

const baseEditorTheme = EditorView.theme({
  '&': {
    height: '100%',
    backgroundColor: 'var(--color-bg-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-mono)',
    fontSize: 'var(--text-code)',
  },
  '.cm-scroller': {
    fontFamily: 'var(--font-mono)',
    lineHeight: '1.65',
  },
  '.cm-content': {
    caretColor: 'var(--color-brand)',
    padding: '12px 12px 24px 0',
  },
  '.cm-line': {
    padding: '0 10px 0 12px',
  },
  '.cm-gutters': {
    backgroundColor: 'var(--color-bg-surface)',
    color: 'var(--color-text-muted)',
    borderRight: '1px solid var(--color-border-subtle)',
    minWidth: '52px',
    paddingLeft: '8px',
    paddingRight: '4px',
  },
  '.cm-lineNumbers': {
    minWidth: '28px',
  },
  '.cm-lineNumbers .cm-gutterElement': {
    padding: '0 6px 0 4px',
    textAlign: 'right',
    minWidth: '28px',
    fontSize: '12px',
    fontVariantNumeric: 'tabular-nums',
  },
  '.cm-foldGutter': {
    width: '16px',
  },
  '.cm-foldGutter .cm-gutterElement': {
    padding: '0',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    lineHeight: '1',
  },
  '.cm-activeLineGutter': {
    backgroundColor: 'var(--json-line-hover)',
    color: 'var(--color-text-primary)',
    fontWeight: '500',
  },
  '.cm-activeLine': {
    backgroundColor: 'var(--json-line-hover)',
  },
  '.cm-cursor, .cm-dropCursor': {
    borderLeftColor: 'var(--color-brand)',
    borderLeftWidth: '2px',
  },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
    backgroundColor: 'var(--color-brand-subtle)',
  },
  '.cm-placeholder': {
    color: 'var(--color-text-muted)',
    fontFamily: 'var(--font-sans)',
  },
  '.cm-foldGutter span': {
    color: 'var(--color-text-muted)',
    cursor: 'pointer',
    fontSize: '11px',
  },
});

interface CodeEditorProps {
  value: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  readOnly?: boolean;
  language?: 'json' | 'plain';
  errorLine?: number | null;
  onCursorChange?: (line: number, col: number) => void;
}

export function CodeEditor({
  value,
  onChange,
  placeholder = '在此输入或粘贴 JSON 数据，或拖拽 .json 文件到此处...',
  readOnly = false,
  language = 'json',
  errorLine = null,
  onCursorChange,
}: CodeEditorProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const onCursorChangeRef = useRef(onCursorChange);

  onChangeRef.current = onChange;
  onCursorChangeRef.current = onCursorChange;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const extensions = [
      lineNumbers(),
      foldGutter(),
      highlightActiveLine(),
      highlightActiveLineGutter(),
      bracketMatching(),
      highlightSelectionMatches(),
      history(),
      ...(language === 'json' ? [json()] : []),
      syntaxHighlighting(jsonHighlightStyle),
      baseEditorTheme,
      errorLineField,
      cmPlaceholder(placeholder),
      EditorView.lineWrapping,
      keymap.of([indentWithTab, ...defaultKeymap, ...historyKeymap, ...foldKeymap, ...searchKeymap]),
      EditorState.readOnly.of(readOnly),
      EditorView.updateListener.of((update) => {
        if (update.docChanged && onChangeRef.current) {
          onChangeRef.current(update.state.doc.toString());
        }
        if ((update.selectionSet || update.docChanged) && onCursorChangeRef.current) {
          const head = update.state.selection.main.head;
          const line = update.state.doc.lineAt(head);
          onCursorChangeRef.current(line.number, head - line.from + 1);
        }
      }),
    ];

    const state = EditorState.create({
      doc: value,
      extensions,
    });

    const view = new EditorView({ state, parent: host });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readOnly, placeholder, language]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
      });
    }
  }, [value]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({ effects: setErrorLineEffect.of(errorLine) });
  }, [errorLine]);

  return <div ref={hostRef} className="h-full w-full min-h-0 overflow-hidden" />;
}
