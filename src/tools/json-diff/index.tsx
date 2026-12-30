import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlignLeft,
  ArrowLeftRight,
  CheckCircle2,
  Columns2,
  Copy,
  GitCompareArrows,
  ListChecks,
  Maximize2,
  Minimize2,
  Sparkles,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react';
import { CodeEditor } from '@/components/CodeEditor';
import { useAppStore } from '@/core/store/useAppStore';
import { copyToClipboard } from '@/core/utils/io';
import { formatJsonString, repairJsonString } from '@/tools/json-formatter/engine/operations';
import { diffJsonStrings, SAMPLE_DIFF_LEFT, SAMPLE_DIFF_RIGHT } from './engine/diff';
import { SideBySideDiffView } from './components/SideBySideDiffView';
import { SemanticDiffList } from './components/SemanticDiffList';

type DiffViewMode = 'split' | 'semantic';
type MobileTab = 'left' | 'right' | 'result';

export default function JsonDiffPage() {
  const pushToast = useAppStore((s) => s.pushToast);

  const [leftInput, setLeftInput] = useState<string>('');
  const [rightInput, setRightInput] = useState<string>('');
  const deferredLeft = useDeferredValue(leftInput);
  const deferredRight = useDeferredValue(rightInput);
  const [ignoreKeyOrder, setIgnoreKeyOrder] = useState<boolean>(true);
  const [onlyChanges, setOnlyChanges] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<DiffViewMode>('split');
  const [diffFullscreen, setDiffFullscreen] = useState<boolean>(false);
  const [topRatio, setTopRatio] = useState<number>(0.4);
  const [draggingV, setDraggingV] = useState<boolean>(false);
  const [isCompact, setIsCompact] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false,
  );
  const [mobileTab, setMobileTab] = useState<MobileTab>('left');

  const containerRef = useRef<HTMLDivElement>(null);
  const leftFileRef = useRef<HTMLInputElement>(null);
  const rightFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    const update = () => setIsCompact(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!draggingV) return;
    const onMove = (e: PointerEvent) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.height <= 0) return;
      const next = (e.clientY - rect.top) / rect.height;
      setTopRatio(Math.min(0.68, Math.max(0.22, next)));
    };
    const onUp = () => setDraggingV(false);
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
  }, [draggingV]);

  const diffResult = useMemo(
    () => diffJsonStrings(deferredLeft, deferredRight, { ignoreKeyOrder, onlyChanges }),
    [deferredLeft, deferredRight, ignoreKeyOrder, onlyChanges],
  );

  const handleCopy = useCallback(
    async (text: string, label = '已复制到剪贴板') => {
      const ok = await copyToClipboard(text);
      if (ok) pushToast('success', label);
      else pushToast('error', '复制失败');
    },
    [pushToast],
  );

  const handleLoadSample = () => {
    setLeftInput(SAMPLE_DIFF_LEFT);
    setRightInput(SAMPLE_DIFF_RIGHT);
    if (isCompact) setMobileTab('result');
  };

  const handleSwap = () => {
    setLeftInput(rightInput);
    setRightInput(leftInput);
    pushToast('info', '已交换左右 JSON');
  };

  const handleClearAll = () => {
    setLeftInput('');
    setRightInput('');
  };

  const handleFormatSide = (side: 'left' | 'right') => {
    const src = side === 'left' ? leftInput : rightInput;
    if (!src.trim()) return;
    const formatted = formatJsonString(src, { indent: 2 });
    if (formatted !== null) {
      if (side === 'left') setLeftInput(formatted);
      else setRightInput(formatted);
      pushToast('success', side === 'left' ? '已格式化左侧 JSON' : '已格式化右侧 JSON');
    } else {
      pushToast('error', '语法无效，可尝试点击修复');
    }
  };

  const handleRepairSide = (side: 'left' | 'right') => {
    const src = side === 'left' ? leftInput : rightInput;
    if (!src.trim()) return;
    const repaired = repairJsonString(src, 2);
    if (repaired !== null) {
      if (side === 'left') setLeftInput(repaired);
      else setRightInput(repaired);
      pushToast('success', side === 'left' ? '已修复左侧 JSON' : '已修复右侧 JSON');
    } else {
      pushToast('error', '无法自动修复，请手动检查语法');
    }
  };

  const handleUploadSide = (side: 'left' | 'right', file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      if (side === 'left') setLeftInput(text);
      else setRightInput(text);
      pushToast('success', `已导入 ${file.name}`);
    };
    reader.readAsText(file);
  };

  const handleCopyDiffReport = () => {
    if (diffResult.status !== 'ready') {
      pushToast('warning', '请先输入两段有效的 JSON');
      return;
    }
    const report = JSON.stringify(
      {
        summary: diffResult.summary,
        changes: diffResult.changes.map(({ kind, jsonPath, leftValue, rightValue }) => ({
          kind,
          path: jsonPath,
          ...(leftValue !== undefined ? { before: leftValue } : {}),
          ...(rightValue !== undefined ? { after: rightValue } : {}),
        })),
      },
      null,
      2,
    );
    handleCopy(report, '已复制结构化 Diff 报告');
  };

  const cardStyle = {
    backgroundColor: 'var(--color-bg-surface)',
    borderColor: 'var(--color-border-subtle)',
    boxShadow: 'var(--shadow-card)',
  };

  const smallBtnClass =
    'btn-ghost-action h-6 px-1.5 rounded-[5px] text-[11px] font-medium inline-flex items-center gap-1 shrink-0';

  const renderInputCard = (side: 'left' | 'right') => {
    const isLeft = side === 'left';
    const value = isLeft ? leftInput : rightInput;
    const setValue = isLeft ? setLeftInput : setRightInput;
    const err = isLeft ? diffResult.leftError : diffResult.rightError;
    const fileRef = isLeft ? leftFileRef : rightFileRef;
    const label = isLeft ? '原始 JSON (A)' : '对比 JSON (B)';

    return (
      <div
        className="h-full w-full flex flex-col min-h-0 rounded-[10px] border overflow-hidden"
        style={cardStyle}
      >
        <div
          className="shrink-0 h-[40px] px-3 border-b flex items-center justify-between gap-2"
          style={{
            backgroundColor: 'var(--color-bg-surface)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="text-[12.5px] font-semibold truncate"
              style={{ color: 'var(--color-text-primary)' }}
            >
              {label}
            </span>
            {!value.trim() ? (
              <span
                className="text-[11px] px-1.5 py-0.5 rounded-full shrink-0"
                style={{
                  backgroundColor: 'var(--color-bg-subtle)',
                  color: 'var(--color-text-muted)',
                }}
              >
                待输入
              </span>
            ) : err ? (
              <span
                className="text-[11px] px-1.5 py-0.5 rounded-full shrink-0 font-medium"
                style={{
                  backgroundColor: 'var(--color-error-bg)',
                  color: 'var(--color-error)',
                }}
              >
                第 {err.line} 行错误
              </span>
            ) : (
              <span
                className="text-[11px] px-1.5 py-0.5 rounded-full shrink-0 font-medium"
                style={{
                  backgroundColor: 'var(--color-success-bg)',
                  color: 'var(--color-success)',
                }}
              >
                有效
              </span>
            )}
          </div>

          <div className="flex items-center gap-0.5 shrink-0" style={{ color: 'var(--color-text-secondary)' }}>
            <input
              ref={fileRef}
              type="file"
              accept=".json,.txt,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleUploadSide(side, file);
                e.target.value = '';
              }}
            />
            <button type="button" onClick={() => handleFormatSide(side)} className={smallBtnClass} title="格式化">
              <AlignLeft size={12} strokeWidth={1.8} />
              <span>格式化</span>
            </button>
            {err && (
              <button
                type="button"
                onClick={() => handleRepairSide(side)}
                className={smallBtnClass}
                style={{
                  backgroundColor: 'var(--color-brand)',
                  color: 'var(--color-text-inverse)',
                }}
              >
                <Wrench size={12} strokeWidth={1.8} />
                <span>修复</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className={smallBtnClass}
              title="导入本地文件"
              aria-label={`导入${label}文件`}
            >
              <Upload size={12} strokeWidth={1.8} />
            </button>
            <button
              type="button"
              onClick={() => setValue('')}
              disabled={!value}
              className={`${smallBtnClass} disabled:opacity-35`}
              title="清空"
              aria-label={`清空${label}`}
            >
              <Trash2 size={12} strokeWidth={1.8} />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-hidden">
          <CodeEditor
            value={value}
            onChange={setValue}
            placeholder={isLeft ? '在此粘贴原始 JSON (旧版)...' : '在此粘贴对比 JSON (新版)...'}
            errorLine={err ? err.line : null}
          />
        </div>
      </div>
    );
  };

  const diffCard = (
    <div
      className="h-full w-full flex flex-col min-h-0 rounded-[10px] border overflow-hidden"
      style={cardStyle}
    >
      {/* Diff Card Header (44px desktop, wraps cleanly on <640px mobile) */}
      <div
        className="shrink-0 min-h-[44px] px-3 sm:px-3.5 py-1.5 sm:py-0 border-b flex flex-wrap sm:flex-nowrap items-center justify-between gap-2"
        style={{
          backgroundColor: 'var(--color-bg-surface)',
          borderColor: 'var(--color-border-subtle)',
        }}
      >
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Segmented View Mode */}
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
                color:
                  viewMode === 'split' ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                boxShadow: viewMode === 'split' ? 'var(--shadow-sm)' : 'none',
              }}
            >
              <Columns2 size={13} strokeWidth={1.8} />
              <span>并排对比</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'semantic'}
              onClick={() => setViewMode('semantic')}
              className="h-[26px] px-2.5 rounded-[5px] text-[12px] font-medium inline-flex items-center gap-1 transition-all"
              style={{
                backgroundColor: viewMode === 'semantic' ? 'var(--color-bg-surface)' : 'transparent',
                color:
                  viewMode === 'semantic'
                    ? 'var(--color-text-primary)'
                    : 'var(--color-text-secondary)',
                boxShadow: viewMode === 'semantic' ? 'var(--shadow-sm)' : 'none',
              }}
            >
              <ListChecks size={13} strokeWidth={1.8} />
              <span>语义清单</span>
            </button>
          </div>

          {/* Live Summary Badges */}
          {diffResult.status === 'ready' && (
            <div className="hidden md:flex items-center gap-1.5 text-[11px] font-medium tabular-nums-only">
              {diffResult.summary.isEqual ? (
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full"
                  style={{
                    backgroundColor: 'var(--color-success-bg)',
                    color: 'var(--color-success)',
                  }}
                >
                  <CheckCircle2 size={12} strokeWidth={2} />
                  完全一致
                </span>
              ) : (
                <>
                  {diffResult.summary.added > 0 && (
                    <span
                      className="px-2 py-0.5 rounded-full"
                      style={{
                        backgroundColor: 'var(--diff-add-bg)',
                        color: 'var(--diff-add-text)',
                      }}
                    >
                      +{diffResult.summary.added} 新增
                    </span>
                  )}
                  {diffResult.summary.removed > 0 && (
                    <span
                      className="px-2 py-0.5 rounded-full"
                      style={{
                        backgroundColor: 'var(--diff-del-bg)',
                        color: 'var(--diff-del-text)',
                      }}
                    >
                      -{diffResult.summary.removed} 删除
                    </span>
                  )}
                  {diffResult.summary.modified > 0 && (
                    <span
                      className="px-2 py-0.5 rounded-full"
                      style={{
                        backgroundColor: 'var(--diff-mod-bg)',
                        color: 'var(--diff-mod-text)',
                      }}
                    >
                      ~{diffResult.summary.modified} 修改
                    </span>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <label className="inline-flex items-center gap-1.5 text-[12px] cursor-pointer select-none">
            <button
              type="button"
              role="switch"
              aria-checked={ignoreKeyOrder}
              onClick={() => setIgnoreKeyOrder((v) => !v)}
              className="w-7 h-4 rounded-full p-0.5 transition-colors flex items-center"
              style={{
                backgroundColor: ignoreKeyOrder ? 'var(--color-brand)' : 'var(--color-border-default)',
              }}
            >
              <span
                className="w-3 h-3 rounded-full bg-white transition-transform shadow-xs"
                style={{ transform: ignoreKeyOrder ? 'translateX(12px)' : 'translateX(0px)' }}
              />
            </button>
            <span style={{ color: 'var(--color-text-secondary)' }}>忽略键序</span>
          </label>

          {viewMode === 'split' && (
            <label className="inline-flex items-center gap-1.5 text-[12px] cursor-pointer select-none">
              <button
                type="button"
                role="switch"
                aria-checked={onlyChanges}
                onClick={() => setOnlyChanges((v) => !v)}
                className="w-7 h-4 rounded-full p-0.5 transition-colors flex items-center"
                style={{
                  backgroundColor: onlyChanges ? 'var(--color-brand)' : 'var(--color-border-default)',
                }}
              >
                <span
                  className="w-3 h-3 rounded-full bg-white transition-transform shadow-xs"
                  style={{ transform: onlyChanges ? 'translateX(12px)' : 'translateX(0px)' }}
                />
              </button>
              <span style={{ color: 'var(--color-text-secondary)' }}>仅看差异</span>
            </label>
          )}

          <div
            className="w-[1px] h-4 shrink-0"
            style={{ backgroundColor: 'var(--color-border-subtle)' }}
          />

          <button
            type="button"
            onClick={handleSwap}
            title="交换左右 JSON"
            className="btn-surface h-7 px-2 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1"
          >
            <ArrowLeftRight size={13} strokeWidth={1.8} />
            <span className="hidden xl:inline">交换</span>
          </button>

          <button
            type="button"
            onClick={handleLoadSample}
            title="加载对比示例"
            className="btn-surface h-7 px-2 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1"
          >
            <Sparkles size={13} strokeWidth={1.8} style={{ color: 'var(--color-brand)' }} />
            <span className="hidden sm:inline">示例</span>
          </button>

          <button
            type="button"
            onClick={handleCopyDiffReport}
            title="复制结构化 Diff 报告"
            className="btn-primary h-7 px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1"
          >
            <Copy size={13} strokeWidth={1.85} />
            <span className="hidden sm:inline">复制报告</span>
          </button>

          {!isCompact && (
            <button
              type="button"
              onClick={() => setDiffFullscreen((f) => !f)}
              title={diffFullscreen ? '退出全屏' : '最大化对比视图'}
              aria-label={diffFullscreen ? '退出全屏' : '最大化对比视图'}
              className="btn-surface w-7 h-7 rounded-[6px] inline-flex items-center justify-center"
            >
              {diffFullscreen ? (
                <Minimize2 size={14} strokeWidth={1.8} />
              ) : (
                <Maximize2 size={14} strokeWidth={1.8} />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Diff Result Body */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {diffResult.status === 'empty' ? (
          <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center">
            <div
              className="w-12 h-12 rounded-[12px] flex items-center justify-center mb-3"
              style={{
                backgroundColor: 'var(--color-brand-subtle)',
                color: 'var(--color-brand)',
              }}
            >
              <GitCompareArrows size={24} strokeWidth={1.75} />
            </div>
            <p className="text-[14px] font-semibold m-0" style={{ color: 'var(--color-text-primary)' }}>
              输入两段 JSON，即时查看语义与逐行差异
            </p>
            <p className="text-[12px] mt-1.5 mb-4 max-w-[380px] leading-relaxed" style={{ color: 'var(--color-text-muted)' }}>
              自动忽略无关缩进与字段顺序，支持 64 位长整型大数精准对比，并可一键导出结构化差异清单。
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleLoadSample}
                className="h-8 px-4 rounded-[7px] text-[13px] font-medium inline-flex items-center gap-1.5"
                style={{
                  backgroundColor: 'var(--color-brand)',
                  color: 'var(--color-text-inverse)',
                }}
              >
                <Sparkles size={14} strokeWidth={1.8} />
                加载对比示例
              </button>
              {(leftInput || rightInput) && (
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="h-8 px-3.5 rounded-[7px] border text-[13px] font-medium inline-flex items-center gap-1.5 hover:bg-[var(--color-bg-hover)]"
                  style={{
                    borderColor: 'var(--color-border-default)',
                    color: 'var(--color-text-secondary)',
                  }}
                >
                  <Trash2 size={14} strokeWidth={1.8} />
                  清空
                </button>
              )}
            </div>
          </div>
        ) : diffResult.status === 'error' ? (
          <div className="h-full w-full overflow-auto p-4 flex flex-col gap-3">
            {diffResult.leftError && (
              <div
                className="rounded-[8px] border p-3.5 flex items-start justify-between gap-3"
                style={{
                  backgroundColor: 'var(--color-error-bg)',
                  borderColor: 'var(--color-error-border)',
                }}
              >
                <div className="flex items-start gap-2 min-w-0">
                  <AlertCircle size={16} strokeWidth={1.8} className="mt-0.5 shrink-0" style={{ color: 'var(--color-error)' }} />
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold" style={{ color: 'var(--color-error)' }}>
                      原始 JSON (A) 语法错误（第 {diffResult.leftError.line} 行，第 {diffResult.leftError.column} 列）
                    </div>
                    <div className="text-[12px] mt-0.5" style={{ color: 'var(--color-text-primary)' }}>
                      {diffResult.leftError.message}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRepairSide('left')}
                  className="h-7 px-2.5 rounded-[6px] text-[12px] font-medium shrink-0 inline-flex items-center gap-1"
                  style={{
                    backgroundColor: 'var(--color-brand)',
                    color: 'var(--color-text-inverse)',
                  }}
                >
                  <Wrench size={12} strokeWidth={1.8} />
                  修复 A
                </button>
              </div>
            )}

            {diffResult.rightError && (
              <div
                className="rounded-[8px] border p-3.5 flex items-start justify-between gap-3"
                style={{
                  backgroundColor: 'var(--color-error-bg)',
                  borderColor: 'var(--color-error-border)',
                }}
              >
                <div className="flex items-start gap-2 min-w-0">
                  <AlertCircle size={16} strokeWidth={1.8} className="mt-0.5 shrink-0" style={{ color: 'var(--color-error)' }} />
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold" style={{ color: 'var(--color-error)' }}>
                      对比 JSON (B) 语法错误（第 {diffResult.rightError.line} 行，第 {diffResult.rightError.column} 列）
                    </div>
                    <div className="text-[12px] mt-0.5" style={{ color: 'var(--color-text-primary)' }}>
                      {diffResult.rightError.message}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRepairSide('right')}
                  className="h-7 px-2.5 rounded-[6px] text-[12px] font-medium shrink-0 inline-flex items-center gap-1"
                  style={{
                    backgroundColor: 'var(--color-brand)',
                    color: 'var(--color-text-inverse)',
                  }}
                >
                  <Wrench size={12} strokeWidth={1.8} />
                  修复 B
                </button>
              </div>
            )}
          </div>
        ) : viewMode === 'split' ? (
          <SideBySideDiffView rows={diffResult.rows} />
        ) : (
          <SemanticDiffList changes={diffResult.changes} onCopyText={handleCopy} />
        )}
      </div>

      {/* Built-in Footer (32px) */}
      <div
        className="shrink-0 h-[32px] px-3.5 border-t flex items-center justify-between text-[12px] tabular-nums-only"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-muted)',
        }}
      >
        <span>语义级 AST 对比 · {ignoreKeyOrder ? '已忽略键顺序' : '严格键顺序'}</span>
        <span>
          {diffResult.status === 'ready'
            ? diffResult.summary.isEqual
              ? '0 处差异 · 64位大数精准比对'
              : `共 ${diffResult.summary.total} 处差异 · 64位大数精准比对`
            : '64位大数精准比对'}
        </span>
      </div>
    </div>
  );

  // Mobile / Tablet compact tabbed layout (< 1024px)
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
              { id: 'right', label: '对比 B' },
              {
                id: 'result',
                label:
                  diffResult.status === 'ready' && diffResult.summary.total > 0
                    ? `差异 (${diffResult.summary.total})`
                    : '差异结果',
              },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={mobileTab === t.id}
              onClick={() => setMobileTab(t.id)}
              className="h-9 rounded-[7px] text-[13px] font-medium transition-all"
              style={{
                backgroundColor: mobileTab === t.id ? 'var(--color-bg-surface)' : 'transparent',
                color:
                  mobileTab === t.id ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                boxShadow: mobileTab === t.id ? 'var(--shadow-sm)' : 'none',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 min-h-0">
          {mobileTab === 'left' && renderInputCard('left')}
          {mobileTab === 'right' && renderInputCard('right')}
          {mobileTab === 'result' && diffCard}
        </div>
      </div>
    );
  }

  // Desktop vertical resizable 2-zone workbench
  if (diffFullscreen) {
    return <div className="h-full w-full p-3 flex flex-col min-h-0">{diffCard}</div>;
  }

  return (
    <div
      ref={containerRef}
      className="h-full w-full flex flex-col min-h-0 overflow-hidden"
      style={{ padding: 'var(--canvas-padding)' }}
    >
      {/* Top Editors Row */}
      <div
        className="w-full min-h-0 grid grid-cols-2 gap-3"
        style={{ height: `calc(${(topRatio * 100).toFixed(2)}% - 6px)` }}
      >
        {renderInputCard('left')}
        {renderInputCard('right')}
      </div>

      {/* Horizontal Pill Drag Handle (12px) */}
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
          setDraggingV(true);
        }}
        onDoubleClick={() => setTopRatio(0.4)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp') {
            e.preventDefault();
            setTopRatio((r) => Math.max(0.22, r - 0.04));
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            setTopRatio((r) => Math.min(0.68, r + 0.04));
          } else if (e.key === 'Home') {
            e.preventDefault();
            setTopRatio(0.4);
          }
        }}
        className="h-[12px] w-full shrink-0 cursor-row-resize flex items-center justify-center select-none touch-none"
      >
        <div
          className="h-[4px] w-12 rounded-full transition-all duration-150"
          style={{
            backgroundColor: draggingV ? 'var(--color-brand)' : 'var(--color-border-default)',
            opacity: draggingV ? 1 : 0.65,
            transform: draggingV ? 'scaleX(1.25)' : 'scaleX(1)',
          }}
        />
      </div>

      {/* Bottom Live Diff Card */}
      <div className="flex-1 min-h-0 w-full">{diffCard}</div>
    </div>
  );
}
