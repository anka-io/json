import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignJustify,
  ArrowLeftRight,
  CheckCircle2,
  Columns2,
  Copy,
  Maximize2,
  Minimize2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { CodeEditor } from '@/components/CodeEditor';
import { useAppStore } from '@/core/store/useAppStore';
import { copyToClipboard } from '@/core/utils/io';
import { computeTextDiff, SAMPLE_TEXT_LEFT, SAMPLE_TEXT_RIGHT } from './engine/textDiff';

type ViewMode = 'split' | 'unified';
type MobileTab = 'left' | 'right' | 'result';

export default function TextDiffPage() {
  const pushToast = useAppStore((s) => s.pushToast);

  const [isCompact, setIsCompact] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false,
  );
  const [mobileTab, setMobileTab] = useState<MobileTab>('result');
  const [leftText, setLeftText] = useState<string>(SAMPLE_TEXT_LEFT);
  const [rightText, setRightText] = useState<string>(SAMPLE_TEXT_RIGHT);
  const [viewMode, setViewMode] = useState<ViewMode>(() =>
    typeof window !== 'undefined' && window.innerWidth < 1024 ? 'unified' : 'split',
  );
  const [ignoreWhitespace, setIgnoreWhitespace] = useState<boolean>(false);
  const [ignoreCase, setIgnoreCase] = useState<boolean>(false);
  const [fullscreen, setFullscreen] = useState<boolean>(false);
  const [topRatio, setTopRatio] = useState<number>(0.38);
  const [dragging, setDragging] = useState<boolean>(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    const update = () => {
      setIsCompact(mq.matches);
      if (mq.matches) setViewMode('unified');
    };
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: PointerEvent) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.height <= 0) return;
      setTopRatio(Math.min(0.68, Math.max(0.22, (e.clientY - rect.top) / rect.height)));
    };
    const onUp = () => setDragging(false);
    document.body.style.cursor = 'row-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [dragging]);

  const diff = useMemo(
    () => computeTextDiff(leftText, rightText, { ignoreWhitespace, ignoreCase }),
    [leftText, rightText, ignoreWhitespace, ignoreCase],
  );

  const handleCopyUnifiedDiff = async () => {
    const text = diff.unifiedLines
      .map((l) => `${l.kind === 'added' ? '+' : l.kind === 'removed' ? '-' : ' '} ${l.text}`)
      .join('\n');
    const ok = await copyToClipboard(text);
    if (ok) pushToast('success', '已复制差异内容');
  };

  const cardStyle = {
    backgroundColor: 'var(--color-bg-surface)',
    borderColor: 'var(--color-border-subtle)',
    boxShadow: 'var(--shadow-card)',
  };

  const renderInputCard = (label: string, value: string, setValue: (v: string) => void) => (
    <div
      className="h-full flex flex-col min-h-0 rounded-[10px] border overflow-hidden"
      style={cardStyle}
    >
      <div
        className="shrink-0 h-[38px] px-3 border-b flex items-center justify-between"
        style={{ borderColor: 'var(--color-border-subtle)' }}
      >
        <span className="text-[12.5px] font-semibold" style={{ color: 'var(--color-text-primary)' }}>
          {label}
        </span>
        <button
          type="button"
          onClick={() => setValue('')}
          disabled={!value}
          className="btn-ghost-action h-6 px-1.5 rounded-[5px] text-[11px] disabled:opacity-35"
          title={`清空${label}`}
          aria-label={`清空${label}`}
        >
          <Trash2 size={12} strokeWidth={1.8} />
        </button>
      </div>
      <div className="flex-1 min-h-0 overflow-hidden">
        <CodeEditor value={value} onChange={setValue} language="plain" placeholder={`输入${label}...`} />
      </div>
    </div>
  );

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

        <div className="flex items-center gap-2 shrink-0 text-[12px] flex-wrap">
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
            aria-label="交换左右文本"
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
            title="加载示例文本"
            aria-label="加载示例文本"
          >
            <Sparkles size={12} strokeWidth={1.8} style={{ color: 'var(--color-brand)' }} />
            <span className="hidden sm:inline">示例</span>
          </button>

          <button
            type="button"
            onClick={handleCopyUnifiedDiff}
            className="btn-primary h-7 px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1"
            title="复制差异补丁文本"
            aria-label="复制差异文本"
          >
            <Copy size={12} strokeWidth={1.85} />
            <span className="hidden sm:inline">复制差异</span>
          </button>

          {!isCompact && (
            <button
              type="button"
              onClick={() => setFullscreen((f) => !f)}
              className="btn-surface hidden lg:inline-flex w-7 h-7 rounded-[6px] items-center justify-center"
              title={fullscreen ? '退出全屏' : '最大化对比视图'}
              aria-label={fullscreen ? '退出全屏' : '最大化对比视图'}
            >
              {fullscreen ? <Minimize2 size={14} strokeWidth={1.8} /> : <Maximize2 size={14} strokeWidth={1.8} />}
            </button>
          )}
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
                    className="w-9 sm:w-10 shrink-0 px-1.5 sm:px-2 text-right select-none text-[11px] tabular-nums-only"
                    style={{ color: 'var(--color-text-muted)' }}
                  >
                    {line.leftLineNo ?? ''}
                  </span>
                  <span
                    className="w-9 sm:w-10 shrink-0 px-1.5 sm:px-2 text-right select-none text-[11px] tabular-nums-only border-r"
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
                  <pre className="flex-1 min-w-0 m-0 pr-3 whitespace-pre-wrap break-all" style={{ color }}>
                    {line.text}
                  </pre>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div
        className="shrink-0 h-[32px] px-3.5 border-t flex items-center justify-between gap-2 text-[12px] tabular-nums-only"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-muted)',
        }}
      >
        <span className="truncate">Myers 逐行差异 · 纯本地</span>
        <span className="shrink-0">
          +{diff.addedCount} · -{diff.removedCount} · {diff.unchangedCount} 同
        </span>
      </div>
    </div>
  );

  // Mobile / Tablet tabbed layout (< 1024px)
  if (isCompact) {
    return (
      <div className="h-full w-full p-2.5 flex flex-col gap-2.5 min-h-0">
        <div
          className="shrink-0 grid grid-cols-3 gap-1 p-1 rounded-[9px]"
          style={{ backgroundColor: 'var(--color-bg-control)' }}
          role="tablist"
        >
          {(
            [
              { id: 'left', label: '原始 A' },
              { id: 'right', label: '目标 B' },
              {
                id: 'result',
                label: diff.isEqual ? '差异结果' : `差异 (+${diff.addedCount}/-${diff.removedCount})`,
              },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={mobileTab === t.id}
              onClick={() => setMobileTab(t.id)}
              className="h-9 rounded-[7px] text-[12.5px] font-medium transition-all truncate px-1.5"
              style={{
                backgroundColor: mobileTab === t.id ? 'var(--color-bg-surface)' : 'transparent',
                color: mobileTab === t.id ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                boxShadow: mobileTab === t.id ? 'var(--shadow-sm)' : 'none',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 min-h-0">
          {mobileTab === 'left' && renderInputCard('原始文本 (A)', leftText, setLeftText)}
          {mobileTab === 'right' && renderInputCard('目标文本 (B)', rightText, setRightText)}
          {mobileTab === 'result' && resultCard}
        </div>
      </div>
    );
  }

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
        className="w-full min-h-0 grid grid-cols-2 gap-3"
        style={{ height: `calc(${(topRatio * 100).toFixed(2)}% - 6px)` }}
      >
        {renderInputCard('原始文本 (A)', leftText, setLeftText)}
        {renderInputCard('目标文本 (B)', rightText, setRightText)}
      </div>

      <div
        role="separator"
        tabIndex={0}
        aria-orientation="horizontal"
        aria-valuenow={Math.round(topRatio * 100)}
        aria-valuemin={22}
        aria-valuemax={68}
        aria-label="拖拽或使用上下方向键调整编辑区与对比结果高度，双击重置"
        title="拖拽调整上下高度，双击重置"
        onPointerDown={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDoubleClick={() => setTopRatio(0.38)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp') {
            e.preventDefault();
            setTopRatio((r) => Math.max(0.22, r - 0.04));
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            setTopRatio((r) => Math.min(0.68, r + 0.04));
          } else if (e.key === 'Home') {
            e.preventDefault();
            setTopRatio(0.38);
          }
        }}
        className="h-[12px] w-full shrink-0 cursor-row-resize flex items-center justify-center select-none touch-none"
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
