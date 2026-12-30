import { useCallback, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlignLeft,
  Code2,
  Copy,
  Download,
  Filter,
  ListTree,
  Maximize2,
  Minimize2,
  Sparkles,
  Trash2,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import { SplitPane } from '@/components/SplitPane';
import { CodeEditor } from '@/components/CodeEditor';
import { useAppStore } from '@/core/store/useAppStore';
import { copyToClipboard, downloadTextFile, formatBytes } from '@/core/utils/io';
import {
  formatJsonString,
  minifyJsonString,
  repairJsonString,
} from '@/tools/json-formatter/engine/operations';
import { JsonErrorPanel } from '@/tools/json-formatter/components/JsonErrorPanel';
import {
  evaluateJsonPath,
  SAMPLE_JSONPATH_DATA,
  SAMPLE_JSONPATH_PRESETS,
} from './engine/evaluator';

type ResultViewMode = 'json' | 'paths';

const SYNTAX_HINTS = [
  { syntax: '$', desc: '根节点' },
  { syntax: '$.a.b', desc: '子属性' },
  { syntax: '$..key', desc: '递归查找' },
  { syntax: '[*]', desc: '全部元素' },
  { syntax: '[0:2] / [-1]', desc: '切片 / 末项' },
  { syntax: '[?(@.p < 100)]', desc: '条件过滤' },
];

export default function JsonPathPage() {
  const splitRatio = useAppStore((s) => s.splitRatio);
  const setSplitRatio = useAppStore((s) => s.setSplitRatio);
  const pushToast = useAppStore((s) => s.pushToast);

  const [rawInput, setRawInput] = useState<string>('');
  const [expression, setExpression] = useState<string>('$.store.books[*].title');
  const [viewMode, setViewMode] = useState<ResultViewMode>('json');
  const [unwrapSingle, setUnwrapSingle] = useState<boolean>(false);
  const [rightFullscreen, setRightFullscreen] = useState<boolean>(false);
  const [cursorPos, setCursorPos] = useState({ line: 1, col: 1 });
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const evalResult = useMemo(
    () => evaluateJsonPath(rawInput, expression, unwrapSingle),
    [rawInput, expression, unwrapSingle],
  );

  const byteSize = useMemo(() => new Blob([rawInput]).size, [rawInput]);
  const hasJsonError = evalResult.status === 'json_error';
  const hasExprError = evalResult.status === 'expr_error';

  const handleCopy = useCallback(
    async (text: string, label = '已复制到剪贴板') => {
      if (!text) {
        pushToast('warning', '当前没有可复制的内容');
        return;
      }
      const ok = await copyToClipboard(text);
      if (ok) pushToast('success', label);
      else pushToast('error', '复制失败');
    },
    [pushToast],
  );

  const handleDownload = () => {
    if (evalResult.status !== 'ready' || !evalResult.formattedOutput) {
      pushToast('warning', '当前没有可导出的匹配结果');
      return;
    }
    downloadTextFile(evalResult.formattedOutput, `jsonpath-result-${Date.now()}.json`);
    pushToast('success', '已导出匹配结果 JSON');
  };

  const handleFormat = () => {
    if (!rawInput.trim()) return;
    const formatted = formatJsonString(rawInput, { indent: 2 });
    if (formatted !== null) {
      setRawInput(formatted);
      pushToast('success', '已格式化源 JSON');
    } else {
      pushToast('error', 'JSON 语法无效，可尝试点击修复');
    }
  };

  const handleMinify = () => {
    if (!rawInput.trim()) return;
    const minified = minifyJsonString(rawInput);
    if (minified !== null) {
      setRawInput(minified);
      pushToast('success', '已压缩源 JSON');
    } else {
      pushToast('error', 'JSON 语法无效');
    }
  };

  const handleRepair = () => {
    if (!rawInput.trim()) return;
    const repaired = repairJsonString(rawInput, 2);
    if (repaired !== null) {
      setRawInput(repaired);
      pushToast('success', '已智能修复 JSON 语法');
    } else {
      pushToast('error', '无法自动修复，请检查数据结构');
    }
  };

  const handleLoadSample = (nextExpr?: string) => {
    setRawInput(SAMPLE_JSONPATH_DATA);
    if (nextExpr) setExpression(nextExpr);
  };

  const handlePresetClick = (expr: string) => {
    setExpression(expr);
    if (!rawInput.trim()) {
      setRawInput(SAMPLE_JSONPATH_DATA);
    }
  };

  const handleFileUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setRawInput(text);
      pushToast('success', `已导入 ${file.name}`);
    };
    reader.readAsText(file);
  };

  const subBtnClass =
    'btn-ghost-action h-[26px] px-2 rounded-[5px] text-[12px] font-medium inline-flex items-center gap-1 shrink-0';

  const headerGhostBtnClass =
    'btn-ghost-action h-7 px-2 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1 shrink-0';

  /* ========================================================================
   * LEFT PANE CARD — Source JSON Data
   * ======================================================================== */
  const leftPane = (
    <div
      className="h-full w-full flex flex-col min-h-0 relative"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingFile(true);
      }}
      onDragLeave={() => setIsDraggingFile(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingFile(false);
        const file = e.dataTransfer.files?.[0];
        if (file) handleFileUpload(file);
      }}
    >
      {/* Left Header (44px) */}
      <div
        className="shrink-0 h-[44px] px-3.5 border-b flex items-center justify-between gap-2"
        style={{
          backgroundColor: 'var(--color-bg-surface)',
          borderColor: 'var(--color-border-subtle)',
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="text-[13px] font-semibold tracking-tight shrink-0"
            style={{ color: 'var(--color-text-primary)' }}
          >
            源 JSON 数据
          </span>
          {!rawInput.trim() ? (
            <span
              className="text-[11px] px-2 py-0.5 rounded-full font-medium shrink-0"
              style={{
                backgroundColor: 'var(--color-bg-subtle)',
                color: 'var(--color-text-muted)',
              }}
            >
              待输入
            </span>
          ) : hasJsonError ? (
            <span
              className="text-[11px] px-2 py-0.5 rounded-full font-medium shrink-0"
              style={{
                backgroundColor: 'var(--color-error-bg)',
                color: 'var(--color-error)',
              }}
            >
              第 {evalResult.jsonError?.line} 行错误
            </span>
          ) : (
            <span
              className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full font-medium shrink-0"
              style={{
                backgroundColor: 'var(--color-success-bg)',
                color: 'var(--color-success)',
              }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: 'var(--color-success)' }}
              />
              有效
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.txt,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFileUpload(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => handleLoadSample()}
            className="btn-surface h-7 px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1 shrink-0"
            title="加载示例 JSON"
          >
            <Sparkles size={13} strokeWidth={1.8} style={{ color: 'var(--color-brand)' }} />
            <span>示例</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={headerGhostBtnClass}
            title="导入本地文件"
          >
            <Upload size={13} strokeWidth={1.8} />
            <span className="hidden sm:inline">导入</span>
          </button>
          <button
            type="button"
            onClick={() => setRawInput('')}
            disabled={!rawInput}
            className={`${headerGhostBtnClass} disabled:opacity-40`}
            title="清空"
          >
            <Trash2 size={13} strokeWidth={1.8} />
            <span className="hidden sm:inline">清空</span>
          </button>
        </div>
      </div>

      {/* Left Sub-bar (36px) */}
      <div
        className="shrink-0 h-[36px] px-3 border-b flex items-center gap-1.5 overflow-x-auto no-scrollbar"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
        }}
      >
        <div className="btn-surface-group">
          <button type="button" onClick={handleFormat} title="格式化美化">
            <AlignLeft size={13} strokeWidth={1.8} />
            <span>格式化</span>
          </button>
          <button type="button" onClick={handleMinify} title="压缩为单行 JSON">
            <Minimize2 size={13} strokeWidth={1.8} />
            <span>压缩</span>
          </button>
        </div>
        <button
          type="button"
          onClick={handleRepair}
          className={subBtnClass}
          style={
            hasJsonError
              ? {
                  backgroundColor: 'var(--color-brand)',
                  color: 'var(--color-text-inverse)',
                }
              : undefined
          }
        >
          <Wrench size={13} strokeWidth={1.8} />
          <span>修复</span>
        </button>
      </div>

      {/* Left CodeMirror Body */}
      <div className="flex-1 min-h-0 relative overflow-hidden">
        <CodeEditor
          value={rawInput}
          onChange={setRawInput}
          placeholder="在此输入或粘贴 JSON 数据，右侧输入 JSONPath 实时筛选..."
          errorLine={evalResult.jsonError ? evalResult.jsonError.line : null}
          onCursorChange={(line, col) => setCursorPos({ line, col })}
        />

        {isDraggingFile && (
          <div
            className="absolute inset-3 rounded-[10px] border-2 border-dashed flex flex-col items-center justify-center gap-2 pointer-events-none"
            style={{
              backgroundColor: 'var(--color-brand-subtle)',
              borderColor: 'var(--color-brand)',
              color: 'var(--color-brand)',
              zIndex: 'var(--z-sticky)',
            }}
          >
            <Upload size={24} strokeWidth={1.75} />
            <span className="text-[13px] font-medium">松开即可导入 JSON 文件</span>
          </div>
        )}
      </div>

      {/* Left Footer (32px) */}
      <div
        className="shrink-0 h-[32px] px-3.5 border-t flex items-center justify-between text-[12px] tabular-nums-only"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-muted)',
        }}
      >
        <div className="flex items-center gap-3">
          <span>
            行 {cursorPos.line}, 列 {cursorPos.col}
          </span>
          <span>{formatBytes(byteSize)}</span>
        </div>
        <span className="hidden sm:inline">64位大数保真查询</span>
      </div>
    </div>
  );

  /* ========================================================================
   * RIGHT PANE CARD — JSONPath Expression Bar + Presets + Results
   * ======================================================================== */
  const rightPane = (
    <div className="h-full w-full flex flex-col min-h-0">
      {/* Right Header (44px) — Interactive JSONPath Expression Input + Actions */}
      <div
        className="shrink-0 min-h-[44px] sm:h-[44px] px-3 sm:px-3.5 py-1.5 sm:py-0 border-b flex flex-wrap sm:flex-nowrap items-center justify-between gap-2"
        style={{
          backgroundColor: 'var(--color-bg-surface)',
          borderColor: 'var(--color-border-subtle)',
        }}
      >
        {/* JSONPath Expression Input Box */}
        <div
          className="flex-1 min-w-[180px] h-[30px] px-2.5 rounded-[7px] border flex items-center gap-2 transition-colors focus-within:border-[var(--color-brand)]"
          style={{
            backgroundColor: 'var(--color-bg-subtle)',
            borderColor: hasExprError ? 'var(--color-error)' : 'var(--color-border-default)',
          }}
        >
          <Filter
            size={13}
            strokeWidth={1.9}
            className="shrink-0"
            style={{ color: hasExprError ? 'var(--color-error)' : 'var(--color-brand)' }}
          />
          <input
            type="text"
            value={expression}
            onChange={(e) => setExpression(e.target.value)}
            placeholder="输入 JSONPath，如 $.store.books[*].title"
            aria-label="JSONPath 查询表达式"
            spellCheck={false}
            className="flex-1 min-w-0 bg-transparent border-0 outline-none font-mono-code text-[12.5px]"
            style={{ color: 'var(--color-text-primary)' }}
          />
          {expression && (
            <button
              type="button"
              onClick={() => setExpression('$')}
              aria-label="重置表达式为 $"
              title="重置为 $"
              className="shrink-0 p-0.5 rounded-[4px] hover:bg-[var(--color-bg-hover)]"
              style={{ color: 'var(--color-text-muted)' }}
            >
              <X size={12} strokeWidth={2} />
            </button>
          )}
          {evalResult.status === 'ready' && (
            <span
              className="shrink-0 text-[11px] font-medium px-1.5 py-0.5 rounded-full tabular-nums-only"
              style={{
                backgroundColor:
                  evalResult.matches.length > 0
                    ? 'var(--color-success-bg)'
                    : 'var(--color-bg-control)',
                color:
                  evalResult.matches.length > 0
                    ? 'var(--color-success)'
                    : 'var(--color-text-muted)',
              }}
            >
              {evalResult.matches.length} 项
            </span>
          )}
        </div>

        {/* Right Primary Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => handleCopy(evalResult.formattedOutput, '已复制匹配结果')}
            className="btn-primary h-7 px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1 shrink-0"
          >
            <Copy size={13} strokeWidth={1.85} />
            <span>复制</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            title="导出结果 .json"
            aria-label="导出结果 JSON"
            className="btn-surface w-7 h-7 rounded-[6px] inline-flex items-center justify-center shrink-0"
          >
            <Download size={14} strokeWidth={1.8} />
          </button>

          <button
            type="button"
            onClick={() => setRightFullscreen((f) => !f)}
            title={rightFullscreen ? '退出全屏' : '全屏查看'}
            aria-label={rightFullscreen ? '退出全屏' : '全屏查看'}
            className="btn-surface hidden lg:inline-flex w-7 h-7 rounded-[6px] items-center justify-center shrink-0"
          >
            {rightFullscreen ? (
              <Minimize2 size={14} strokeWidth={1.8} />
            ) : (
              <Maximize2 size={14} strokeWidth={1.8} />
            )}
          </button>
        </div>
      </div>

      {/* Right Sub-bar (36px) — View Toggle + Unwrap Switch + Quick Expression Presets */}
      <div
        className="shrink-0 h-[36px] px-3 border-b flex items-center justify-between gap-2 overflow-x-auto no-scrollbar"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
        }}
      >
        <div className="flex items-center gap-2 shrink-0">
          <div
            className="inline-flex items-center p-0.5 rounded-[6px] shrink-0"
            style={{ backgroundColor: 'var(--color-bg-control)' }}
            role="tablist"
            aria-label="结果展示模式"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'json'}
              onClick={() => setViewMode('json')}
              className="h-[22px] px-2 rounded-[4px] text-[11px] font-medium inline-flex items-center gap-1 transition-all"
              style={{
                backgroundColor: viewMode === 'json' ? 'var(--color-bg-surface)' : 'transparent',
                color:
                  viewMode === 'json' ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                boxShadow: viewMode === 'json' ? 'var(--shadow-sm)' : 'none',
              }}
            >
              <Code2 size={12} strokeWidth={1.8} />
              <span>结果 JSON</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'paths'}
              onClick={() => setViewMode('paths')}
              className="h-[22px] px-2 rounded-[4px] text-[11px] font-medium inline-flex items-center gap-1 transition-all"
              style={{
                backgroundColor: viewMode === 'paths' ? 'var(--color-bg-surface)' : 'transparent',
                color:
                  viewMode === 'paths' ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                boxShadow: viewMode === 'paths' ? 'var(--shadow-sm)' : 'none',
              }}
            >
              <ListTree size={12} strokeWidth={1.8} />
              <span>路径明细</span>
            </button>
          </div>

          {viewMode === 'json' && (
            <label
              className="inline-flex items-center gap-1.5 text-[11.5px] font-medium cursor-pointer select-none shrink-0"
              title="当仅匹配到 1 项结果时，直接返回该值而非单元素数组"
            >
              <button
                type="button"
                role="switch"
                aria-checked={unwrapSingle}
                onClick={() => setUnwrapSingle((v) => !v)}
                className="w-7 h-4 rounded-full p-0.5 transition-colors flex items-center"
                style={{
                  backgroundColor: unwrapSingle
                    ? 'var(--color-brand)'
                    : 'var(--color-border-default)',
                }}
              >
                <span
                  className="w-3 h-3 rounded-full bg-white transition-transform shadow-xs"
                  style={{ transform: unwrapSingle ? 'translateX(12px)' : 'translateX(0px)' }}
                />
              </button>
              <span style={{ color: 'var(--color-text-secondary)' }}>单值解包</span>
            </label>
          )}
        </div>

        {/* Clickable Preset Chips */}
        <div className="flex items-center gap-1 shrink-0">
          {SAMPLE_JSONPATH_PRESETS.map((preset) => {
            const active = expression.trim() === preset.expression;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => handlePresetClick(preset.expression)}
                title={`${preset.desc}: ${preset.expression}`}
                className="h-[22px] px-2 rounded-full text-[11px] font-medium transition-colors shrink-0 border"
                style={{
                  backgroundColor: active ? 'var(--color-brand-subtle)' : 'var(--color-bg-surface)',
                  borderColor: active ? 'var(--color-brand-border)' : 'var(--color-border-subtle)',
                  color: active ? 'var(--color-brand)' : 'var(--color-text-secondary)',
                }}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Result Body */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {evalResult.status === 'empty' ? (
          <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center overflow-auto">
            <div
              className="w-12 h-12 rounded-[12px] flex items-center justify-center mb-3.5"
              style={{
                backgroundColor: 'var(--color-brand-subtle)',
                color: 'var(--color-brand)',
              }}
            >
              <Filter size={22} strokeWidth={1.8} />
            </div>
            <p className="text-[14px] font-semibold m-0" style={{ color: 'var(--color-text-primary)' }}>
              使用 JSONPath 实时筛选与提取嵌套数据
            </p>
            <p
              className="text-[12px] mt-1.5 mb-5 max-w-[380px] leading-relaxed"
              style={{ color: 'var(--color-text-muted)' }}
            >
              支持递归搜索、数组切片、负索引、多条件过滤与正则匹配，并可查看每条结果的精确路径。
            </p>
            <button
              type="button"
              onClick={() => handleLoadSample('$.store.books[*].title')}
              className="btn-primary h-8 px-4 rounded-[7px] text-[13px] font-medium inline-flex items-center gap-1.5 mb-6"
            >
              <Sparkles size={14} strokeWidth={1.8} />
              加载示例并试查
            </button>

            {/* Mini Syntax Cheatsheet */}
            <div className="w-full max-w-[440px] grid grid-cols-2 sm:grid-cols-3 gap-2 text-left">
              {SYNTAX_HINTS.map((h) => (
                <div
                  key={h.syntax}
                  className="px-2.5 py-2 rounded-[7px] border"
                  style={{
                    backgroundColor: 'var(--color-bg-subtle)',
                    borderColor: 'var(--color-border-subtle)',
                  }}
                >
                  <div
                    className="font-mono-code text-[11.5px] font-medium truncate"
                    style={{ color: 'var(--color-brand)' }}
                  >
                    {h.syntax}
                  </div>
                  <div className="text-[11px] mt-0.5" style={{ color: 'var(--color-text-muted)' }}>
                    {h.desc}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : evalResult.status === 'json_error' && evalResult.jsonError ? (
          <JsonErrorPanel error={evalResult.jsonError} onRepair={handleRepair} />
        ) : evalResult.status === 'expr_error' ? (
          <div className="h-full w-full overflow-auto p-4">
            <div
              className="rounded-[8px] border p-4 max-w-[600px]"
              style={{
                backgroundColor: 'var(--color-error-bg)',
                borderColor: 'var(--color-error-border)',
              }}
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle
                  size={17}
                  strokeWidth={1.8}
                  className="shrink-0 mt-0.5"
                  style={{ color: 'var(--color-error)' }}
                />
                <div>
                  <h3 className="text-[13.5px] font-semibold m-0" style={{ color: 'var(--color-error)' }}>
                    JSONPath 表达式语法错误
                  </h3>
                  <p className="text-[12.5px] mt-1 mb-2" style={{ color: 'var(--color-text-primary)' }}>
                    {evalResult.exprError}
                  </p>
                  <p className="text-[11.5px] m-0 font-mono-code" style={{ color: 'var(--color-text-secondary)' }}>
                    示例：$.store.books[?(@.price &lt; 100)].title
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : viewMode === 'json' ? (
          <CodeEditor value={evalResult.formattedOutput} readOnly={true} />
        ) : evalResult.matches.length === 0 ? (
          <div
            className="h-full w-full flex flex-col items-center justify-center p-6 text-center text-[13px]"
            style={{ color: 'var(--color-text-muted)' }}
          >
            当前表达式未匹配到任何节点，可点击上方快捷示例尝试。
          </div>
        ) : (
          <div
            className="h-full w-full overflow-auto divide-y"
            style={{ borderColor: 'var(--color-border-subtle)' }}
          >
            {evalResult.matches.map((item, idx) => (
              <div
                key={`${item.jsonPath}-${idx}`}
                className="px-3.5 py-2.5 flex flex-col gap-1.5 hover:bg-[var(--json-line-hover)] transition-colors"
                style={{ borderColor: 'var(--color-border-subtle)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="text-[11px] font-mono-code px-1.5 py-0.5 rounded-[4px] shrink-0 tabular-nums-only"
                      style={{
                        backgroundColor: 'var(--color-bg-subtle)',
                        color: 'var(--color-text-muted)',
                      }}
                    >
                      #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(item.jsonPath, `已复制路径 ${item.jsonPath}`)}
                      title="点击复制精确 JSONPath"
                      className="font-mono-code text-[12px] font-medium truncate hover:underline decoration-dotted underline-offset-2"
                      style={{ color: 'var(--color-brand)' }}
                    >
                      {item.jsonPath}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(item.formatted, `已复制 #${idx + 1} 节点值`)}
                    title="复制节点值"
                    className="btn-ghost-action h-6 px-2 rounded-[5px] text-[11px] inline-flex items-center gap-1 shrink-0"
                  >
                    <Copy size={11} strokeWidth={1.8} />
                    <span>复制值</span>
                  </button>
                </div>
                <pre
                  className="m-0 font-mono-code text-[12.5px] leading-relaxed px-3 py-2 rounded-[6px] border overflow-auto max-h-[240px]"
                  style={{
                    backgroundColor: 'var(--color-bg-subtle)',
                    borderColor: 'var(--color-border-subtle)',
                    color: 'var(--color-text-primary)',
                  }}
                >
                  {item.formatted}
                </pre>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Right Footer (32px) */}
      <div
        className="shrink-0 h-[32px] px-3.5 border-t flex items-center justify-between text-[12px] tabular-nums-only"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-muted)',
        }}
      >
        <span className="truncate">支持 $ · .. · [*] · [0:2] · [?(@.price &lt; 100)]</span>
        <span className="shrink-0 ml-2">
          {evalResult.status === 'ready'
            ? `匹配 ${evalResult.matches.length} 项 · ${evalResult.durationMs.toFixed(1)} ms`
            : '纯本地求值'}
        </span>
      </div>
    </div>
  );

  return (
    <SplitPane
      left={leftPane}
      right={rightPane}
      leftLabel="源 JSON"
      rightLabel="查询结果"
      ratio={splitRatio}
      onRatioChange={setSplitRatio}
      rightFullscreen={rightFullscreen}
    />
  );
}
