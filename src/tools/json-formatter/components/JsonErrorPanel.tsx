import { AlertCircle, Wrench } from 'lucide-react';
import type { JsonParseError } from '../engine/parser';

interface JsonErrorPanelProps {
  error: JsonParseError;
  onRepair: () => void;
}

export function JsonErrorPanel({ error, onRepair }: JsonErrorPanelProps) {
  const caretOffset = Math.max(0, error.column - 1);

  return (
    <div className="h-full w-full overflow-auto p-4">
      <div
        className="rounded-[8px] border p-4 max-w-[680px]"
        style={{
          backgroundColor: 'var(--color-error-bg)',
          borderColor: 'var(--color-error-border)',
        }}
      >
        <div className="flex items-start gap-2.5">
          <AlertCircle
            size={18}
            strokeWidth={1.75}
            className="shrink-0 mt-0.5"
            style={{ color: 'var(--color-error)' }}
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3
                className="text-[14px] font-semibold m-0"
                style={{ color: 'var(--color-error)' }}
              >
                JSON 语法错误（第 {error.line} 行，第 {error.column} 列）
              </h3>
              <button
                type="button"
                onClick={onRepair}
                className="h-7 px-3 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors"
                style={{
                  backgroundColor: 'var(--color-brand)',
                  color: 'var(--color-text-inverse)',
                }}
              >
                <Wrench size={13} strokeWidth={1.75} />
                一键智能修复
              </button>
            </div>

            <p
              className="text-[13px] mt-1.5 mb-3"
              style={{ color: 'var(--color-text-primary)' }}
            >
              {error.message}
            </p>

            {error.snippet && (
              <div
                className="rounded-[6px] border p-3 overflow-x-auto font-mono-code text-[12px]"
                style={{
                  backgroundColor: 'var(--color-bg-surface)',
                  borderColor: 'var(--color-border-subtle)',
                  color: 'var(--color-text-primary)',
                }}
              >
                <div className="whitespace-pre">{error.snippet}</div>
                <div className="whitespace-pre" style={{ color: 'var(--color-error)' }}>
                  {' '.repeat(caretOffset)}^
                </div>
              </div>
            )}

            <p className="text-[12px] mt-3 mb-0" style={{ color: 'var(--color-text-secondary)' }}>
              提示：支持自动修复常见非标准 JSON（如末尾多余逗号、单引号、缺少引号的键名、JS 注释等）。
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
