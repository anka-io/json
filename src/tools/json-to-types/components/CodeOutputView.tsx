import { useMemo, type ReactNode } from 'react';
import type { TargetLanguage } from '../engine/generator';

interface CodeOutputViewProps {
  code: string;
  language: TargetLanguage;
}

const KEYWORDS: Record<TargetLanguage, Set<string>> = {
  typescript: new Set(['export', 'interface', 'type', 'readonly']),
  go: new Set(['type', 'struct', 'package']),
  java: new Set(['import', 'public', 'private', 'record', 'class', 'return', 'void']),
};

const BUILTIN_TYPES: Record<TargetLanguage, Set<string>> = {
  typescript: new Set(['string', 'number', 'boolean', 'null', 'unknown', 'any']),
  go: new Set(['string', 'int', 'int64', 'float64', 'bool', 'any']),
  java: new Set(['String', 'Integer', 'Long', 'Double', 'Boolean', 'Object', 'List']),
};

const TOKEN_RE = /(`[^`]*`|"(?:\\.|[^"\\])*"|@[A-Za-z_][A-Za-z0-9_]*|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;

function highlightLine(line: string, lang: TargetLanguage): ReactNode {
  const kw = KEYWORDS[lang];
  const bt = BUILTIN_TYPES[lang];
  const parts: ReactNode[] = [];
  let lastIndex = 0;
  let key = 0;

  TOKEN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TOKEN_RE.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('`') || token.startsWith('"')) {
      parts.push(
        <span key={key++} style={{ color: 'var(--json-string)' }}>
          {token}
        </span>,
      );
    } else if (token.startsWith('@')) {
      parts.push(
        <span key={key++} className="font-medium" style={{ color: 'var(--json-boolean)' }}>
          {token}
        </span>,
      );
    } else if (kw.has(token)) {
      parts.push(
        <span key={key++} className="font-semibold" style={{ color: 'var(--color-brand)' }}>
          {token}
        </span>,
      );
    } else if (bt.has(token)) {
      parts.push(
        <span key={key++} style={{ color: 'var(--json-number)' }}>
          {token}
        </span>,
      );
    } else {
      parts.push(token);
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }
  return parts.length > 0 ? parts : ' ';
}

export function CodeOutputView({ code, language }: CodeOutputViewProps) {
  const lines = useMemo(() => code.split('\n'), [code]);

  return (
    <div
      className="h-full w-full overflow-auto font-mono-code leading-[1.65] py-3 select-text"
      style={{ fontSize: 'var(--text-code)' }}
    >
      <div className="min-w-max">
        {lines.map((line, idx) => (
          <div
            key={idx}
            className="flex hover:bg-[var(--json-line-hover)]"
          >
            <span
              className="w-[46px] shrink-0 pr-3 text-right select-none text-[12px] tabular-nums-only"
              style={{
                color: 'var(--color-text-muted)',
                borderRight: '1px solid var(--color-border-subtle)',
              }}
            >
              {idx + 1}
            </span>
            <pre
              className="flex-1 m-0 pl-3.5 pr-4 whitespace-pre"
              style={{ color: 'var(--color-text-primary)' }}
            >
              {highlightLine(line, language)}
            </pre>
          </div>
        ))}
      </div>
    </div>
  );
}
