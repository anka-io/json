import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignJustify,
  ArrowLeftRight,
  CheckCircle2,
  Columns2,
  Maximize2,
  Minimize2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { CodeEditor } from '@/components/CodeEditor';
import { useAppStore } from '@/core/store/useAppStore';
import { computeTextDiff, SAMPLE_TEXT_LEFT, SAMPLE_TEXT_RIGHT } from './engine/textDiff';

type ViewMode = 'split' | 'unified';

export default function TextDiffPage() {
  const pushToast = useAppStore((s) => s.pushToast);

  const [leftText, setLeftText] = useState<string>(SAMPLE_TEXT_LEFT);
  const [rightText, setRightText] = useState<string>(SAMPLE_TEXT_RIGHT);
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [ignoreWhitespace, setIgnoreWhitespace] = useState<boolean>(false);
  const [ignoreCase, setIgnoreCase] = useState<boolean>(false);
  const [fullscreen, setFullscreen] = useState<boolean>(false);
  const [topRatio, setTopRatio] = useState<number>(0.38);
  const [dragging, setDragging] = useState<boolean>(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: MouseEvent) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.height <= 0) return;
      setTopRatio(Math.min(0.68, Math.max(0.22, (e.clientY - rect.top) / rect.height)));
    };
    const onUp = () => setDragging(false);
    document.body.style.cursor = 'row-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [dragging]);

  const diff = useMemo(
    () => computeTextDiff(leftText, rightText, { ignoreWhitespace, ignoreCase }),
    [leftText, rightText, ignoreWhitespace, ignoreCase],
  );

  const cardStyle = {
    backgroundColor: 'var(--color-bg-surface)',
    borderColor: 'var(--color-border-subtle)',
    boxShadow: 'var(--shadow-card)',
  };

  const resultCard = (
    <div
      className="h-full w-full flex flex-col min-h-0 rounded-[10px] border overflow-hidden"
      style={cardStyle}
    >
      <div
        className="shrink-0 min-h-[44px] sm:h-[44px] px-3 sm:px-3.5 py-1.5 sm:py-0 border-b flex flex-wrap sm:flex-nowrap items-center justify-between gap-2"
        style={{ borderColor: 'var(--color-border-subtle)' }}
      >
        <div className="flex items-center gap-2.5 shrink-0">
          <div
            className="inline-flex items-center p-0.5 rounded-[7px]"
            style={{ backgroundColor: 'var(--color-bg-control)' }}
            role="tablist"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'split'}
              onClick={() => setViewMode('split')}
              className="h-[26px] px-2.5 rounded-[5px] text-[12px] font-medium inline-flex items-center gap-1 transition-all"
              style={{
                backgroundColor: viewMode === 'split' ? 'var(--color-bg-surface)' : 'transparent',
                color: viewMode === 'split' ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                boxShadow: viewMode === 'split' ? 'var(--shadow-sm)' : 'none',
              }}
            >
              <Columns2 size={13} strokeWidth={1.8} />
              <span>并排对比</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'unified'}
              onClick={() => setViewMode('unified')}
              className="h-[26px] px-2.5 rounded-[5px] text-[12px] font-medium inline-flex items-center gap-1 transition-all"
              style={{
                backgroundColor: viewMode === 'unified' ? 'var(--color-bg-surface)' : 'transparent',
                color: viewMode === 'unified' ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                boxShadow: viewMode === 'unified' ? 'var(--shadow-sm)' : 'none',
              }}
            >
              <AlignJustify size={13} strokeWidth={1.8} />
              <span>合并视图</span>
            </button>
          </div>

          <div className="hidden md:flex items-center gap-1.5 text-[11px] font-medium tabular-nums-only">
            {diff.isEqual ? (
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full"
                style={{ backgroundColor: 'var(--color-success-bg)', color: 'var(--color-success)' }}
              >
                <CheckCircle2 size={12} strokeWidth={2} />
                完全一致
              </span>
            ) : (
              <>
                <span
                  className="px-2 py-0.5 rounded-full"
                  style={{ backgroundColor: 'var(--diff-add-bg)', color: 'var(--diff-add-text)' }}
                >
                  +{diff.addedCount} 行
                </span>
                <span
                  className="px-2 py-0.5 rounded-full"
                  style={{ backgroundColor: 'var(--diff-del-bg)', color: 'var(--diff-del-text)' }}
                >
                  -{diff.removedCount} 行
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 text-[12px]">
          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={ignoreWhitespace}
              onChange={(e) => setIgnoreWhitespace(e.target.checked)}
              className="accent-[var(--color-brand)]"
            />
            <span style={{ color: 'var(--color-text-secondary)' }}>忽略空白</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={ignoreCase}
              onChange={(e) => setIgnoreCase(e.target.checked)}
              className="accent-[var(--color-brand)]"
            />
            <span style={{ color: 'var(--color-text-secondary)' }}>忽略大小写</span>
          </label>

          <button
            type="button"
            onClick={() => {
              setLeftText(rightText);
              setRightText(leftText);
              pushToast('info', '已交换左右文本');
            }}
            className="btn-surface h-7 px-2 rounded-[6px] text-[12px] inline-flex items-center gap-1"
            title="交换左右文本"
          >
            <ArrowLeftRight size={13} strokeWidth={1.8} />
          </button>

          <button
            type="button"
            onClick={() => {
              setLeftText(SAMPLE_TEXT_LEFT);
              setRightText(SAMPLE_TEXT_RIGHT);
            }}
            className="btn-surface h-7 px-2 rounded-[6px] text-[12px] inline-flex items-center gap-1"
          >
            <Sparkles size={12} strokeWidth={1.8} style={{ color: 'var(--color-brand)' }} />
            <span className="hidden sm:inline">示例</span>
          </button>

          <button
            type="button"
            onClick={() => setFullscreen((f) => !f)}
            className="btn-surface hidden lg:inline-flex w-7 h-7 rounded-[6px] items-center justify-center"
            title={fullscreen ? '退出全屏' : '最大化对比视图'}
          >
            {fullscreen ? <Minimize2 size={14} strokeWidth={1.8} /> : <Maximize2 size={14} strokeWidth={1.8} />}
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-auto font-mono-code text-[12.5px] leading-[22px]">
        {viewMode === 'split' ? (
          <div className="min-w-[600px]">
            {diff.splitRows.map((row, idx) => {
              const leftChanged = row.kind === 'removed' || row.kind === 'modified';
              const rightChanged = row.kind === 'added' || row.kind === 'modified';
              return (
                <div key={idx} className="grid grid-cols-2">
                  <div
                    className="flex min-w-0 border-r"
                    style={{
                      backgroundColor: leftChanged
                        ? 'var(--diff-del-bg)'
                        : row.kind === 'added'
                          ? 'var(--diff-empty-bg)'
                          : 'transparent',
                      borderColor: 'var(--color-border-subtle)',
                    }}
                  >
                    <span
                      className="w-10 shrink-0 px-2 text-right select-none text-[11px] tabular-nums-only"
                      style={{
                        backgroundColor: leftChanged ? 'var(--diff-del-gutter)' : 'var(--color-bg-subtle)',
                        color: leftChanged ? 'var(--diff-del-text)' : 'var(--color-text-muted)',
                      }}
                    >
                      {row.leftLineNo ?? ''}
                    </span>
                    <span
                      className="w-4 shrink-0 text-center select-none font-semibold"
                      style={{ color: 'var(--diff-del-text)' }}
                    >
                      {leftChanged ? '-' : ''}
                    </span>
                    <pre
                      className="flex-1 m-0 pr-3 whitespace-pre-wrap break-all"
                      style={{ color: leftChanged ? 'var(--diff-del-text)' : 'var(--color-text-primary)' }}
                    >
                      {row.leftText}
                    </pre>
                  </div>

                  <div
                    className="flex min-w-0"
                    style={{
                      backgroundColor: rightChanged
                        ? 'var(--diff-add-bg)'
                        : row.kind === 'removed'
                          ? 'var(--diff-empty-bg)'
                          : 'transparent',
                    }}
                  >
                    <span
                      className="w-10 shrink-0 px-2 text-right select-none text-[11px] tabular-nums-only"
                      style={{
                        backgroundColor: rightChanged ? 'var(--diff-add-gutter)' : 'var(--color-bg-subtle)',
                        color: rightChanged ? 'var(--diff-add-text)' : 'var(--color-text-muted)',
                      }}
                    >
                      {row.rightLineNo ?? ''}
                    </span>
                    <span
                      className="w-4 shrink-0 text-center select-none font-semibold"
                      style={{ color: 'var(--diff-add-text)' }}
                    >
                      {rightChanged ? '+' : ''}
                    </span>
                    <pre
                      className="flex-1 m-0 pr-3 whitespace-pre-wrap break-all"
                      style={{ color: rightChanged ? 'var(--diff-add-text)' : 'var(--color-text-primary)' }}
                    >
                      {row.rightText}
                    </pre>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div>
            {diff.unifiedLines.map((line, idx) => {
              const bg =
                line.kind === 'added'
                  ? 'var(--diff-add-bg)'
                  : line.kind === 'removed'
                    ? 'var(--diff-del-bg)'
                    : 'transparent';
              const color =
                line.kind === 'added'
                  ? 'var(--diff-add-text)'
                  : line.kind === 'removed'
                    ? 'var(--diff-del-text)'
                    : 'var(--color-text-primary)';
              return (
                <div key={idx} className="flex min-w-0" style={{ backgroundColor: bg }}>
                  <span
                    className="w-10 shrink-0 px-2 text-right select-none text-[11px] tabular-nums-only"
                    style={{ color: 'var(--color-text-muted)' }}
                  >
                    {line.leftLineNo ?? ''}
                  </span>
                  <span
                    className="w-10 shrink-0 px-2 text-right select-none text-[11px] tabular-nums-only border-r"
                    style={{
                      color: 'var(--color-text-muted)',
                      borderColor: 'var(--color-border-subtle)',
                    }}
                  >
                    {line.rightLineNo ?? ''}
                  </span>
                  <span className="w-5 shrink-0 text-center select-none font-semibold" style={{ color }}>
                    {line.kind === 'added' ? '+' : line.kind === 'removed' ? '-' : ''}
                  </span>
                  <pre className="flex-1 m-0 pr-3 whitespace-pre-wrap break-all" style={{ color }}>
                    {line.text}
                  </pre>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div
        className="shrink-0 h-[32px] px-3.5 border-t flex items-center justify-between text-[12px] tabular-nums-only"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-muted)',
        }}
      >
        <span>Myers 逐行差异算法 · 纯本地对比</span>
        <span>
          +{diff.addedCount} 新增 · -{diff.removedCount} 删除 · {diff.unchangedCount} 相同行
        </span>
      </div>
    </div>
  );

  if (fullscreen) {
    return (
      <div className="h-full w-full flex flex-col min-h-0" style={{ padding: 'var(--canvas-padding)' }}>
        {resultCard}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="h-full w-full flex flex-col min-h-0 overflow-hidden"
      style={{ padding: 'var(--canvas-padding)' }}
    >
      <div
        className="w-full min-h-0 grid grid-cols-1 lg:grid-cols-2 gap-3"
        style={{ height: `calc(${(topRatio * 100).toFixed(2)}% - 6px)` }}
      >
        {[
          { label: '原始文本 (A)', value: leftText, set: setLeftText },
          { label: '目标文本 (B)', value: rightText, set: setRightText },
        ].map((pane) => (
          <div
            key={pane.label}
            className="h-full flex flex-col min-h-0 rounded-[10px] border overflow-hidden"
            style={cardStyle}
          >
            <div
              className="shrink-0 h-[38px] px-3 border-b flex items-center justify-between"
              style={{ borderColor: 'var(--color-border-subtle)' }}
            >
              <span className="text-[12.5px] font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                {pane.label}
              </span>
              <button
                type="button"
                onClick={() => pane.set('')}
                disabled={!pane.value}
                className="btn-ghost-action h-6 px-1.5 rounded-[5px] text-[11px] disabled:opacity-35"
                title="清空"
              >
                <Trash2 size={12} strokeWidth={1.8} />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-hidden">
              <CodeEditor value={pane.value} onChange={pane.set} language="plain" placeholder={`输入${pane.label}...`} />
            </div>
          </div>
        ))}
      </div>

      <div
        role="separator"
        aria-orientation="horizontal"
        onMouseDown={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDoubleClick={() => setTopRatio(0.38)}
        className="h-[12px] w-full shrink-0 cursor-row-resize flex items-center justify-center select-none"
      >
        <div
          className="h-[4px] w-12 rounded-full transition-all"
          style={{
            backgroundColor: dragging ? 'var(--color-brand)' : 'var(--color-border-default)',
            opacity: dragging ? 1 : 0.65,
          }}
        />
      </div>

      <div className="flex-1 min-h-0 w-full">{resultCard}</div>
    </div>
  );
}
