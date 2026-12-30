import { useState } from 'react';
import { ArrowRight, CheckCircle2, Copy } from 'lucide-react';
import type { DiffKind, SemanticChange } from '../engine/diff';

interface SemanticDiffListProps {
  changes: SemanticChange[];
  onCopyText: (text: string, label: string) => void;
}

export function SemanticDiffList({ changes, onCopyText }: SemanticDiffListProps) {
  const [filter, setFilter] = useState<'all' | DiffKind>('all');

  if (changes.length === 0) {
    return (
      <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center">
        <div
          className="w-11 h-11 rounded-[12px] flex items-center justify-center mb-3"
          style={{
            backgroundColor: 'var(--color-success-bg)',
            color: 'var(--color-success)',
          }}
        >
          <CheckCircle2 size={22} strokeWidth={1.8} />
        </div>
        <p className="text-[14px] font-semibold m-0" style={{ color: 'var(--color-text-primary)' }}>
          两段 JSON 语义完全一致
        </p>
        <p className="text-[12px] mt-1 m-0" style={{ color: 'var(--color-text-muted)' }}>
          所有字段键名、层级结构与数值（含 64 位大数）均无差异
        </p>
      </div>
    );
  }

  const filtered = filter === 'all' ? changes : changes.filter((c) => c.kind === filter);
  const counts = {
    all: changes.length,
    added: changes.filter((c) => c.kind === 'added').length,
    removed: changes.filter((c) => c.kind === 'removed').length,
    modified: changes.filter((c) => c.kind === 'modified').length,
  };

  const filterTabs: { id: 'all' | DiffKind; label: string }[] = [
    { id: 'all', label: `全部 (${counts.all})` },
    { id: 'added', label: `新增 (${counts.added})` },
    { id: 'removed', label: `删除 (${counts.removed})` },
    { id: 'modified', label: `修改 (${counts.modified})` },
  ];

  return (
    <div className="h-full w-full flex flex-col min-h-0">
      {/* Filter Pill Strip */}
      <div
        className="shrink-0 px-3.5 py-2 border-b flex items-center gap-1.5 overflow-x-auto no-scrollbar"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
        }}
      >
        {filterTabs.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className="h-6 px-2.5 rounded-full text-[11px] font-medium transition-colors shrink-0 tabular-nums-only"
              style={{
                backgroundColor: active ? 'var(--color-brand)' : 'var(--color-bg-surface)',
                color: active ? 'var(--color-text-inverse)' : 'var(--color-text-secondary)',
                border: active ? '1px solid var(--color-brand)' : '1px solid var(--color-border-subtle)',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Changes List */}
      <div className="flex-1 min-h-0 overflow-auto divide-y" style={{ borderColor: 'var(--color-border-subtle)' }}>
        {filtered.map((chg) => {
          const badgeConfig =
            chg.kind === 'added'
              ? { label: '+ 新增', bg: 'var(--diff-add-bg)', color: 'var(--diff-add-text)' }
              : chg.kind === 'removed'
                ? { label: '- 删除', bg: 'var(--diff-del-bg)', color: 'var(--diff-del-text)' }
                : { label: '~ 修改', bg: 'var(--diff-mod-bg)', color: 'var(--diff-mod-text)' };

          return (
            <div
              key={chg.id}
              className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-[var(--json-line-hover)] transition-colors"
              style={{ borderColor: 'var(--color-border-subtle)' }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded-[5px]"
                  style={{ backgroundColor: badgeConfig.bg, color: badgeConfig.color }}
                >
                  {badgeConfig.label}
                </span>
                <button
                  type="button"
                  onClick={() => onCopyText(chg.jsonPath, `已复制路径 ${chg.jsonPath}`)}
                  title="点击复制 JSONPath"
                  className="group/p inline-flex items-center gap-1 font-mono-code text-[12px] font-medium truncate hover:underline decoration-dotted underline-offset-2"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  <span className="truncate">{chg.jsonPath}</span>
                  <Copy
                    size={11}
                    strokeWidth={1.8}
                    className="shrink-0 opacity-0 group-hover/p:opacity-70 transition-opacity"
                  />
                </button>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap font-mono-code text-[12px] min-w-0">
                {chg.leftValue !== undefined && (
                  <span
                    className="px-2 py-0.5 rounded-[5px] break-all max-w-[320px] truncate"
                    title={chg.leftValue}
                    style={{
                      backgroundColor: 'var(--diff-del-bg)',
                      color: 'var(--diff-del-text)',
                    }}
                  >
                    {chg.leftValue}
                  </span>
                )}
                {chg.kind === 'modified' && (
                  <ArrowRight
                    size={13}
                    strokeWidth={1.8}
                    className="shrink-0"
                    style={{ color: 'var(--color-text-muted)' }}
                  />
                )}
                {chg.rightValue !== undefined && (
                  <span
                    className="px-2 py-0.5 rounded-[5px] break-all max-w-[320px] truncate"
                    title={chg.rightValue}
                    style={{
                      backgroundColor: 'var(--diff-add-bg)',
                      color: 'var(--diff-add-text)',
                    }}
                  >
                    {chg.rightValue}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
