import { useEffect, useRef } from 'react';
import {
  Decoration,
  type DecorationSet,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
  placeholder as cmPlaceholder,
  WidgetType,
} from '@codemirror/view';
import { EditorSelection, EditorState, StateEffect, StateField } from '@codemirror/state';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { searchKeymap } from '@codemirror/search';
import type { RegexMatchItem } from '../engine/regexEngine';

interface HighlightPayload {
  matches: RegexMatchItem[];
  activeMatchIndex: number | null;
  enabled: boolean;
}

const setHighlightsEffect = StateEffect.define<HighlightPayload>();

class ZeroLengthMatchWidget extends WidgetType {
  constructor(private readonly active: boolean) {
    super();
  }

  eq(other: ZeroLengthMatchWidget): boolean {
    return other.active === this.active;
  }

  toDOM(): HTMLElement {
    const span = document.createElement('span');
    span.className = this.active
      ? 'cm-regex-match-zero cm-regex-match-zero-active'
      : 'cm-regex-match-zero';
    span.setAttribute('aria-hidden', 'true');
    return span;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

const evenMark = Decoration.mark({ class: 'cm-regex-match-even' });
const oddMark = Decoration.mark({ class: 'cm-regex-match-odd' });
const activeMark = Decoration.mark({ class: 'cm-regex-match-active' });

function buildMatchDecorations(docLength: number, payload: HighlightPayload): DecorationSet {
  if (!payload.enabled || payload.matches.length === 0) {
    return Decoration.none;
  }

  const ranges = [];
  for (const m of payload.matches) {
    const from = Math.max(0, Math.min(m.start, docLength));
    const to = Math.max(from, Math.min(m.end, docLength));
    const isActive = payload.activeMatchIndex === m.matchIndex;

    if (from === to) {
      ranges.push(
        Decoration.widget({
          widget: new ZeroLengthMatchWidget(isActive),
          side: 1,
        }).range(from),
      );
    } else {
      const mark = isActive ? activeMark : m.matchIndex % 2 === 0 ? evenMark : oddMark;
      ranges.push(mark.range(from, to));
    }
  }

  return Decoration.set(ranges, true);
}

const regexHighlightField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(decorations, tr) {
    let next = decorations.map(tr.changes);
    for (const effect of tr.effects) {
      if (effect.is(setHighlightsEffect)) {
        next = buildMatchDecorations(tr.state.doc.length, effect.value);
      }
    }
    return next;
  },
  provide: (field) => EditorView.decorations.from(field),
});

const editorTheme = EditorView.theme({
  '&': {
    height: '100%',
    backgroundColor: 'var(--color-bg-surface)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-mono)',
    fontSize: 'var(--text-code)',
  },
  '.cm-scroller': {
    fontFamily: 'var(--font-mono)',
    lineHeight: '1.85',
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
    minWidth: '42px',
    paddingLeft: '6px',
    paddingRight: '4px',
  },
  '.cm-lineNumbers .cm-gutterElement': {
    padding: '0 6px 0 4px',
    textAlign: 'right',
    minWidth: '28px',
    fontSize: '12px',
    fontVariantNumeric: 'tabular-nums',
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
});

export interface ScrollToMatchTarget {
  start: number;
  end: number;
  seq: number;
}

interface RegexTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  matches: RegexMatchItem[];
  activeMatchIndex: number | null;
  highlightEnabled: boolean;
  scrollTarget: ScrollToMatchTarget | null;
  placeholder?: string;
  onCursorChange?: (line: number, col: number) => void;
}

export function RegexTextEditor({
  value,
  onChange,
  matches,
  activeMatchIndex,
  highlightEnabled,
  scrollTarget,
  placeholder = '在此输入或粘贴待测试文本，支持拖拽 .txt / .log / .csv 文件...',
  onCursorChange,
}: RegexTextEditorProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const onCursorChangeRef = useRef(onCursorChange);

  onChangeRef.current = onChange;
  onCursorChangeRef.current = onCursorChange;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        highlightActiveLine(),
        highlightActiveLineGutter(),
        history(),
        editorTheme,
        regexHighlightField,
        cmPlaceholder(placeholder),
        EditorView.lineWrapping,
        keymap.of([indentWithTab, ...defaultKeymap, ...historyKeymap, ...searchKeymap]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current(update.state.doc.toString());
          }
          if ((update.selectionSet || update.docChanged) && onCursorChangeRef.current) {
            const head = update.state.selection.main.head;
            const line = update.state.doc.lineAt(head);
            onCursorChangeRef.current(line.number, head - line.from + 1);
          }
        }),
      ],
    });

    const view = new EditorView({ state, parent: host });
    viewRef.current = view;

    view.dispatch({
      effects: setHighlightsEffect.of({
        matches,
        activeMatchIndex,
        enabled: highlightEnabled,
      }),
    });

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placeholder]);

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
    view.dispatch({
      effects: setHighlightsEffect.of({
        matches,
        activeMatchIndex,
        enabled: highlightEnabled,
      }),
    });
  }, [matches, activeMatchIndex, highlightEnabled]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view || !scrollTarget) return;
    const docLen = view.state.doc.length;
    const from = Math.max(0, Math.min(scrollTarget.start, docLen));
    const to = Math.max(from, Math.min(scrollTarget.end, docLen));
    view.dispatch({
      selection: EditorSelection.range(from, to),
      effects: EditorView.scrollIntoView(EditorSelection.range(from, to), { y: 'center' }),
    });
  }, [scrollTarget]);

  return <div ref={hostRef} className="h-full w-full min-h-0 overflow-hidden" />;
}
