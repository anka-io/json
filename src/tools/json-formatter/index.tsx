import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignLeft,
  ArrowDownAZ,
  ChevronsDownUp,
  ChevronsUpDown,
  Code2,
  Copy,
  Download,
  FileJson2,
  Languages,
  Maximize2,
  Minimize2,
  Quote,
  RemoveFormatting,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import { SplitPane } from '@/components/SplitPane';
import { CodeEditor } from '@/components/CodeEditor';
import { RESTORE_HISTORY_EVENT } from '@/components/HistoryDrawer';
import { useAppStore } from '@/core/store/useAppStore';
import { copyToClipboard, downloadTextFile, formatBytes } from '@/core/utils/io';
import {
  deleteNodeAtPath,
  parseInlineValue,
  parseJsonAst,
  renameKeyAtPath,
  serializeJsonAst,
  updateNodeAtPath,
  type PathSegment,
} from './engine/parser';
import {
  chineseToUnicode,
  escapeJsonText,
  formatJsonString,
  minifyJsonString,
  repairJsonString,
  SAMPLE_JSON,
  unescapeJsonText,
  unicodeToChinese,
} from './engine/operations';
import { JsonTreeView } from './components/JsonTreeView';
import { JsonErrorPanel } from './components/JsonErrorPanel';

type RightViewMode = 'tree' | 'code';
type IndentOption = 2 | 4 | '\t';

export default function JsonFormatterPage() {
  const splitRatio = useAppStore((s) => s.splitRatio);
  const setSplitRatio = useAppStore((s) => s.setSplitRatio);
  const addHistory = useAppStore((s) => s.addHistory);
  const pendingRestore = useAppStore((s) => s.pendingRestore);
  const clearPendingRestore = useAppStore((s) => s.clearPendingRestore);
  const pushToast = useAppStore((s) => s.pushToast);

  const [rawInput, setRawInput] = useState<string>('');
  const deferredInput = useDeferredValue(rawInput);
  const [indentSize, setIndentSize] = useState<IndentOption>(2);
  const [preserveEscapes, setPreserveEscapes] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<RightViewMode>('tree');
  const [rightFullscreen, setRightFullscreen] = useState<boolean>(false);
  const [sortOrder, setSortOrder] = useState<'none' | 'asc' | 'desc'>('none');
  const [unicodeEscaped, setUnicodeEscaped] = useState<boolean>(false);
  const [treeSearch, setTreeSearch] = useState<string>('');
  const [hoveredPath, setHoveredPath] = useState<string>('$');
  const [collapseSignal, setCollapseSignal] = useState<{
    mode: 'expand' | 'collapse' | 'default';
    version: number;
  }>({ mode: 'default', version: 0 });
  const [isCollapsedAll, setIsCollapsedAll] = useState<boolean>(false);
  const [cursorPos, setCursorPos] = useState({ line: 1, col: 1 });
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onRestore = (e: Event) => {
      const detail = (e as CustomEvent<{ content: string }>).detail;
      if (detail?.content !== undefined) {
        setRawInput(detail.content);
        clearPendingRestore();
      }
    };
    window.addEventListener(RESTORE_HISTORY_EVENT, onRestore);
    return () => window.removeEventListener(RESTORE_HISTORY_EVENT, onRestore);
  }, [clearPendingRestore]);

  useEffect(() => {
    if (pendingRestore && pendingRestore.toolId === 'json-formatter') {
      setRawInput(pendingRestore.content);
      clearPendingRestore();
    }
  }, [pendingRestore, clearPendingRestore]);

  const parseResult = useMemo(() => {
    if (!deferredInput.trim()) return null;
    return parseJsonAst(deferredInput);
  }, [deferredInput]);

  const hasSyntaxError = Boolean(parseResult && !parseResult.ok);

  const formattedCode = useMemo(() => {
    if (!parseResult || !parseResult.ok) return '';
    return serializeJsonAst(parseResult.ast, {
      indent: indentSize,
      preserveEscapes,
      sortKeys: sortOrder,
      escapeUnicode: unicodeEscaped,
    });
  }, [parseResult, indentSize, preserveEscapes, sortOrder, unicodeEscaped]);

  const byteSize = useMemo(() => new Blob([rawInput]).size, [rawInput]);

  const handleCopy = useCallback(
    async (text: string, label = '已复制到剪贴板') => {
      if (!text) {
        pushToast('warning', '当前没有可复制的内容');
        return;
      }
      const ok = await copyToClipboard(text);
      if (ok) pushToast('success', label);
      else pushToast('error', '复制失败，请检查浏览器剪贴板权限');
    },
    [pushToast],
  );

  const handleFormat = (overrideIndent?: IndentOption) => {
    if (!rawInput.trim()) return;
    const targetIndent = overrideIndent ?? indentSize;
    const formatted = formatJsonString(rawInput, {
      indent: targetIndent,
      preserveEscapes,
      sortKeys: sortOrder,
      escapeUnicode: unicodeEscaped,
    });
    if (formatted !== null) {
      setRawInput(formatted);
      addHistory('json-formatter', formatted);
      pushToast('success', '已完成格式化');
    } else {
      pushToast('error', '当前 JSON 存在语法错误，可点击「修复」尝试自动修正');
    }
  };

  const handleIndentChange = (nextIndent: IndentOption) => {
    setIndentSize(nextIndent);
    if (!rawInput.trim()) return;
    const formatted = formatJsonString(rawInput, {
      indent: nextIndent,
      preserveEscapes,
      sortKeys: sortOrder,
      escapeUnicode: unicodeEscaped,
    });
    if (formatted !== null) {
      setRawInput(formatted);
    }
  };

  const handleMinify = () => {
    if (!rawInput.trim()) return;
    const minified = minifyJsonString(rawInput, preserveEscapes);
    if (minified !== null) {
      setRawInput(minified);
      pushToast('success', '已完成压缩');
    } else {
      pushToast('error', '压缩失败：JSON 语法无效');
    }
  };

  const handleEscape = () => {
    if (!rawInput) return;
    setRawInput(escapeJsonText(rawInput));
    pushToast('success', '已完成转义');
  };

  const handleUnescape = () => {
    if (!rawInput) return;
    const res = unescapeJsonText(rawInput);
    if (res !== null) {
      setRawInput(res);
      pushToast('success', '已去除转义');
    }
  };

  const handleToggleSort = () => {
    if (!rawInput.trim()) return;
    const nextOrder = sortOrder === 'asc' ? 'desc' : 'asc';
    setSortOrder(nextOrder);
    const sorted = formatJsonString(rawInput, {
      indent: indentSize,
      preserveEscapes,
      sortKeys: nextOrder,
      escapeUnicode: unicodeEscaped,
    });
    if (sorted !== null) {
      setRawInput(sorted);
      pushToast('success', nextOrder === 'asc' ? '已按键名升序排列' : '已按键名降序排列');
    }
  };

  const handleToggleUnicode = () => {
    if (!rawInput.trim()) return;
    const next = !unicodeEscaped;
    setUnicodeEscaped(next);
    setRawInput(next ? chineseToUnicode(rawInput) : unicodeToChinese(rawInput));
    pushToast('info', next ? '已将中文转为 Unicode 转义' : '已将 Unicode 还原为中文');
  };

  const handleRepair = () => {
    if (!rawInput.trim()) return;
    const repaired = repairJsonString(rawInput, 2);
    if (repaired !== null) {
      setRawInput(repaired);
      addHistory('json-formatter', repaired);
      pushToast('success', '已智能修复 JSON 语法错误');
    } else {
      pushToast('error', '无法自动修复，请检查原始数据结构');
    }
  };

  const handleDownload = () => {
    const content = formattedCode || rawInput;
    if (!content.trim()) {
      pushToast('warning', '当前没有可下载的内容');
      return;
    }
    addHistory('json-formatter', content);
    downloadTextFile(content, `openjson-${Date.now()}.json`);
    pushToast('success', '已下载 JSON 文件');
  };

  const handleClear = () => {
    setRawInput('');
    setTreeSearch('');
    setHoveredPath('$');
    setSortOrder('none');
    setUnicodeEscaped(false);
    setIsCollapsedAll(false);
  };

  const handleLoadSample = () => {
    setSortOrder('none');
    setUnicodeEscaped(false);
    setHoveredPath('$');
    setIsCollapsedAll(false);
    setRawInput(SAMPLE_JSON);
    addHistory('json-formatter', SAMPLE_JSON);
  };

  const handleToggleCollapseAll = () => {
    const nextCollapsed = !isCollapsedAll;
    setIsCollapsedAll(nextCollapsed);
    setCollapseSignal((s) => ({
      mode: nextCollapsed ? 'collapse' : 'expand',
      version: s.version + 1,
    }));
  };

  const handleFileUpload = (file: File) => {
    const MAX_FILE_BYTES = 15 * 1024 * 1024;
    if (file.size > MAX_FILE_BYTES) {
      pushToast('error', `文件体积过大（${formatBytes(file.size)}），浏览器本地解析建议不超过 15 MB`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setSortOrder('none');
      setUnicodeEscaped(false);
      setHoveredPath('$');
      setIsCollapsedAll(false);
      setRawInput(text);
      addHistory('json-formatter', text);
      pushToast('success', `已导入 ${file.name}`);
    };
    reader.onerror = () => {
      pushToast('error', `读取文件 ${file.name} 失败`);
    };
    reader.readAsText(file);
  };

  const handleEditValue = useCallback(
    (path: PathSegment[], nextRawInput: string, entryIndex?: number) => {
      if (!parseResult || !parseResult.ok) return;
      const nextNode = parseInlineValue(nextRawInput);
      const nextAst = updateNodeAtPath(parseResult.ast, path, nextNode, entryIndex);
      setRawInput(serializeJsonAst(nextAst, { indent: indentSize, preserveEscapes }));
    },
    [parseResult, indentSize, preserveEscapes],
  );

  const handleRenameKey = useCallback(
    (parentPath: PathSegment[], entryIndex: number, newKey: string) => {
      if (!parseResult || !parseResult.ok) return;
      const nextAst = renameKeyAtPath(parseResult.ast, parentPath, entryIndex, newKey);
      setRawInput(serializeJsonAst(nextAst, { indent: indentSize, preserveEscapes }));
    },
    [parseResult, indentSize, preserveEscapes],
  );

  const handleDeleteNode = useCallback(
    (path: PathSegment[], entryIndex?: number) => {
      if (!parseResult || !parseResult.ok) return;
      const nextAst = deleteNodeAtPath(parseResult.ast, path, entryIndex);
      setRawInput(serializeJsonAst(nextAst, { indent: indentSize, preserveEscapes }));
      pushToast('info', '已删除节点');
    },
    [parseResult, indentSize, preserveEscapes, pushToast],
  );

  const subBtnClass =
    'btn-ghost-action h-8 sm:h-[26px] px-2 sm:px-1.5 xl:px-2 rounded-[5px] text-[12px] font-medium inline-flex items-center gap-1 shrink-0';

  const headerGhostBtnClass =
    'btn-ghost-action h-8 sm:h-7 px-2 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1 shrink-0';

  /* ========================================================================
   * LEFT PANE CARD — Symmetrical Header (44px) + Sub-bar (36px) + Editor + Footer (32px)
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
      {/* Left Card Header (44px) */}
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
            原始 JSON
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
          ) : parseResult?.ok ? (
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
          ) : (
            <span
              className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full font-medium shrink-0"
              style={{
                backgroundColor: 'var(--color-error-bg)',
                color: 'var(--color-error)',
              }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: 'var(--color-error)' }}
              />
              第 {parseResult?.error.line} 行错误
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0" style={{ color: 'var(--color-text-secondary)' }}>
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
            onClick={handleLoadSample}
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
            title="导入本地 .json 文件"
          >
            <Upload size={13} strokeWidth={1.8} />
            <span className="hidden sm:inline">导入</span>
          </button>
          <button
            type="button"
            onClick={handleClear}
            disabled={!rawInput}
            className={`${headerGhostBtnClass} disabled:opacity-40`}
            title="清空内容"
          >
            <Trash2 size={13} strokeWidth={1.8} />
            <span className="hidden sm:inline">清空</span>
          </button>
        </div>
      </div>

      {/* Left Sub-Action Bar (36px desktop, comfortable touch height on mobile) */}
      <div
        className="shrink-0 h-[42px] sm:h-[36px] px-2.5 xl:px-3 border-b flex items-center justify-between gap-1.5 overflow-x-auto no-scrollbar"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-secondary)',
        }}
      >
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="btn-surface-group">
            <button type="button" onClick={() => handleFormat()} title="格式化美化">
              <AlignLeft size={13} strokeWidth={1.8} />
              <span>格式化</span>
            </button>
            <button type="button" onClick={handleMinify} title="压缩为单行 JSON">
              <Minimize2 size={13} strokeWidth={1.8} />
              <span>压缩</span>
            </button>
          </div>
          <button type="button" onClick={handleEscape} className={subBtnClass} title="转义字符串">
            <Quote size={13} strokeWidth={1.8} />
            <span>转义</span>
          </button>
          <button type="button" onClick={handleUnescape} className={subBtnClass} title="去除转义">
            <RemoveFormatting size={13} strokeWidth={1.8} />
            <span>去转义</span>
          </button>
          <button
            type="button"
            onClick={handleToggleSort}
            className={subBtnClass}
            title="按键名排序（升序/降序）"
            style={{ color: sortOrder !== 'none' ? 'var(--color-brand)' : undefined }}
          >
            <ArrowDownAZ size={13} strokeWidth={1.8} />
            <span>{sortOrder === 'desc' ? '降序' : sortOrder === 'asc' ? '升序' : '排序'}</span>
          </button>
          <button
            type="button"
            onClick={handleRepair}
            title="智能修复尾逗号、单引号、缺引号键名等非标准 JSON"
            className={subBtnClass}
            style={
              hasSyntaxError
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

        {/* Compact Indent Size Switcher */}
        <select
          aria-label="缩进空格数"
          title="格式化缩进偏好"
          value={String(indentSize)}
          onChange={(e) => {
            const v = e.target.value;
            handleIndentChange(v === '\t' ? '\t' : (Number(v) as 2 | 4));
          }}
          className="h-[24px] px-1.5 rounded-[5px] border text-[11px] font-medium outline-none shrink-0 cursor-pointer transition-colors hover:border-[var(--color-border-strong)]"
          style={{
            backgroundColor: 'var(--color-bg-surface)',
            borderColor: 'var(--color-border-subtle)',
            color: 'var(--color-text-secondary)',
          }}
        >
          <option value="2">2 空格</option>
          <option value="4">4 空格</option>
          <option value={'\t'}>Tab</option>
        </select>
      </div>

      {/* Left Editor Body */}
      <div className="flex-1 min-h-0 relative overflow-hidden">
        <CodeEditor
          value={rawInput}
          onChange={setRawInput}
          placeholder="在此输入或粘贴 JSON 数据，或拖拽 .json 文件到此处..."
          errorLine={parseResult && !parseResult.ok ? parseResult.error.line : null}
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

      {/* Left Card Built-in Footer (32px) */}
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
        <span>UTF-8 · JSON</span>
      </div>
    </div>
  );

  /* ========================================================================
   * RIGHT PANE CARD — Symmetrical Header (44px) + Sub-bar (36px) + View + Footer (32px)
   * ======================================================================== */
  const rightPane = (
    <div className="h-full w-full flex flex-col min-h-0">
      {/* Right Card Header (44px) */}
      <div
        className="shrink-0 h-[44px] px-3.5 border-b flex items-center justify-between gap-2"
        style={{
          backgroundColor: 'var(--color-bg-surface)',
          borderColor: 'var(--color-border-subtle)',
        }}
      >
        {/* Modern Segmented View Mode Switcher */}
        <div
          className="inline-flex items-center p-0.5 rounded-[7px] shrink-0"
          style={{ backgroundColor: 'var(--color-bg-control)' }}
          role="tablist"
          aria-label="预览模式"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'tree'}
            onClick={() => setViewMode('tree')}
            className="h-[26px] px-2.5 rounded-[5px] text-[12px] font-medium inline-flex items-center gap-1 transition-all"
            style={{
              backgroundColor: viewMode === 'tree' ? 'var(--color-bg-surface)' : 'transparent',
              color:
                viewMode === 'tree' ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
              boxShadow: viewMode === 'tree' ? 'var(--shadow-sm)' : 'none',
            }}
          >
            <FileJson2 size={13} strokeWidth={1.8} />
            <span>树形</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'code'}
            onClick={() => setViewMode('code')}
            className="h-[26px] px-2.5 rounded-[5px] text-[12px] font-medium inline-flex items-center gap-1 transition-all"
            style={{
              backgroundColor: viewMode === 'code' ? 'var(--color-bg-surface)' : 'transparent',
              color:
                viewMode === 'code' ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
              boxShadow: viewMode === 'code' ? 'var(--shadow-sm)' : 'none',
            }}
          >
            <Code2 size={13} strokeWidth={1.8} />
            <span>代码</span>
          </button>
        </div>

        {/* Right Filter + Primary Copy / Download / Fullscreen */}
        <div className="flex items-center gap-1.5 min-w-0">
          {viewMode === 'tree' && parseResult?.ok && (
            <div
              className="hidden sm:flex items-center gap-1.5 h-7 px-2 rounded-[6px] border w-[130px] xl:w-[175px] transition-colors focus-within:border-[var(--color-brand)]"
              style={{
                backgroundColor: 'var(--color-bg-subtle)',
                borderColor: 'var(--color-border-subtle)',
              }}
            >
              <Search size={12} strokeWidth={1.8} style={{ color: 'var(--color-text-muted)' }} className="shrink-0" />
              <input
                type="text"
                value={treeSearch}
                onChange={(e) => setTreeSearch(e.target.value)}
                placeholder="筛选键/值..."
                aria-label="筛选 JSON 键或值"
                className="w-full bg-transparent border-0 outline-none text-[12px] min-w-0"
                style={{ color: 'var(--color-text-primary)' }}
              />
              {treeSearch && (
                <button
                  type="button"
                  onClick={() => setTreeSearch('')}
                  aria-label="清除筛选"
                  className="shrink-0 rounded-[3px] hover:bg-[var(--color-bg-hover)]"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  <X size={12} strokeWidth={2} />
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => handleCopy(formattedCode || rawInput, '已复制格式化 JSON')}
            className="btn-primary h-7 px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1 shrink-0"
          >
            <Copy size={13} strokeWidth={1.85} />
            <span>复制</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            title="下载 .json 文件"
            aria-label="下载 JSON 文件"
            className="btn-surface w-7 h-7 rounded-[6px] inline-flex items-center justify-center shrink-0"
          >
            <Download size={14} strokeWidth={1.8} />
          </button>

          <button
            type="button"
            onClick={() => setRightFullscreen((f) => !f)}
            title={rightFullscreen ? '退出全屏' : '全屏查看'}
            aria-label={rightFullscreen ? '退出全屏' : '全屏查看'}
            className="btn-surface w-7 h-7 rounded-[6px] inline-flex items-center justify-center shrink-0"
          >
            {rightFullscreen ? (
              <Minimize2 size={14} strokeWidth={1.8} />
            ) : (
              <Maximize2 size={14} strokeWidth={1.8} />
            )}
          </button>
        </div>
      </div>

      {/* Right Sub-Action Bar (36px) — Tree & View Controls */}
      <div
        className="shrink-0 h-[42px] sm:h-[36px] px-3 border-b flex items-center justify-between gap-2 overflow-x-auto no-scrollbar"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-secondary)',
        }}
      >
        <div className="flex items-center gap-1.5 shrink-0">
          {viewMode === 'tree' && (
            <button
              type="button"
              onClick={handleToggleCollapseAll}
              className="btn-surface h-8 sm:h-[26px] px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1 shrink-0"
              title={isCollapsedAll ? '展开全部节点' : '折叠全部子节点'}
            >
              {isCollapsedAll ? (
                <>
                  <ChevronsUpDown size={13} strokeWidth={1.8} />
                  <span>全部展开</span>
                </>
              ) : (
                <>
                  <ChevronsDownUp size={13} strokeWidth={1.8} />
                  <span>全部折叠</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={handleToggleUnicode}
            className={subBtnClass}
            title="中文 ⇄ Unicode 转义"
            style={{ color: unicodeEscaped ? 'var(--color-brand)' : undefined }}
          >
            <Languages size={13} strokeWidth={1.8} />
            <span>Unicode</span>
          </button>

          {/* Modern Toggle Switch for 保留转义 */}
          <label className="ml-1.5 inline-flex items-center gap-1.5 text-[12px] font-medium cursor-pointer select-none shrink-0">
            <button
              type="button"
              role="switch"
              aria-checked={preserveEscapes}
              onClick={() => setPreserveEscapes((v) => !v)}
              className="w-7 h-4 rounded-full p-0.5 transition-colors flex items-center"
              style={{
                backgroundColor: preserveEscapes ? 'var(--color-brand)' : 'var(--color-border-default)',
              }}
            >
              <span
                className="w-3 h-3 rounded-full bg-white transition-transform shadow-xs"
                style={{
                  transform: preserveEscapes ? 'translateX(12px)' : 'translateX(0px)',
                }}
              />
            </button>
            <span style={{ color: 'var(--color-text-secondary)' }}>保留转义</span>
          </label>
        </div>

        <span
          className="hidden xl:inline-block text-[11px] shrink-0 select-none"
          style={{ color: 'var(--color-text-muted)' }}
        >
          点击键值可直接编辑
        </span>
      </div>

      {/* Mobile Tree Search Strip (< 640px) */}
      {viewMode === 'tree' && parseResult?.ok && (
        <div
          className="sm:hidden shrink-0 px-3 py-2 border-b"
          style={{
            backgroundColor: 'var(--color-bg-surface)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          <div
            className="flex items-center gap-1.5 h-8 px-2.5 rounded-[6px] border focus-within:border-[var(--color-brand)]"
            style={{
              backgroundColor: 'var(--color-bg-subtle)',
              borderColor: 'var(--color-border-subtle)',
            }}
          >
            <Search size={13} strokeWidth={1.8} style={{ color: 'var(--color-text-muted)' }} className="shrink-0" />
            <input
              type="text"
              value={treeSearch}
              onChange={(e) => setTreeSearch(e.target.value)}
              placeholder="筛选 JSON 键或值..."
              aria-label="筛选 JSON 键或值"
              className="w-full bg-transparent border-0 outline-none text-[12.5px] min-w-0"
              style={{ color: 'var(--color-text-primary)' }}
            />
            {treeSearch && (
              <button
                type="button"
                onClick={() => setTreeSearch('')}
                aria-label="清除筛选"
                className="shrink-0 p-0.5 rounded-[4px] hover:bg-[var(--color-bg-hover)]"
                style={{ color: 'var(--color-text-muted)' }}
              >
                <X size={13} strokeWidth={2} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Right Content Body */}
      <div className="flex-1 min-h-0 relative overflow-hidden">
        {!rawInput.trim() ? (
          <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center">
            <div
              className="w-12 h-12 rounded-[12px] flex items-center justify-center mb-3.5"
              style={{
                backgroundColor: 'var(--color-brand-subtle)',
                color: 'var(--color-brand)',
              }}
            >
              <FileJson2 size={24} strokeWidth={1.75} />
            </div>
            <p className="text-[14px] font-semibold m-0" style={{ color: 'var(--color-text-primary)' }}>
              在左侧粘贴 JSON，实时解析预览
            </p>
            <p className="text-[12px] mt-1.5 mb-5 max-w-[340px] leading-relaxed" style={{ color: 'var(--color-text-muted)' }}>
              支持 64 位大数精度保真、树形视图点击键值原地编辑、实时字段筛选与一键修复非标准 JSON。
            </p>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleLoadSample}
                className="h-8 px-4 rounded-[7px] text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors"
                style={{
                  backgroundColor: 'var(--color-brand)',
                  color: 'var(--color-text-inverse)',
                }}
              >
                <Sparkles size={14} strokeWidth={1.8} />
                加载示例 JSON
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="h-8 px-4 rounded-[7px] border text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors hover:bg-[var(--color-bg-hover)]"
                style={{
                  borderColor: 'var(--color-border-default)',
                  color: 'var(--color-text-primary)',
                }}
              >
                <Upload size={14} strokeWidth={1.8} />
                导入文件
              </button>
            </div>
          </div>
        ) : parseResult && !parseResult.ok ? (
          <JsonErrorPanel error={parseResult.error} onRepair={handleRepair} />
        ) : parseResult && parseResult.ok ? (
          viewMode === 'tree' ? (
            <JsonTreeView
              ast={parseResult.ast}
              nodeCount={parseResult.nodeCount}
              preserveEscapes={preserveEscapes}
              searchQuery={treeSearch}
              collapseSignal={collapseSignal}
              onEditValue={handleEditValue}
              onRenameKey={handleRenameKey}
              onDeleteNode={handleDeleteNode}
              onCopyText={handleCopy}
              onHoverPath={setHoveredPath}
            />
          ) : (
            <CodeEditor value={formattedCode} readOnly={true} />
          )
        ) : null}
      </div>

      {/* Right Card Built-in Footer (32px) — Live clickable JSONPath + Node count */}
      <div
        className="shrink-0 h-[32px] px-3.5 border-t flex items-center justify-between gap-3 text-[12px] tabular-nums-only"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-muted)',
        }}
      >
        <div className="min-w-0 flex items-center gap-1.5">
          {parseResult?.ok && viewMode === 'tree' ? (
            <>
              <span
                className="text-[11px] font-medium select-none shrink-0"
                style={{ color: 'var(--color-text-muted)' }}
              >
                Path
              </span>
              <button
                type="button"
                onClick={() => handleCopy(hoveredPath, `已复制路径 ${hoveredPath}`)}
                title="点击复制当前 JSONPath"
                className="group/path inline-flex items-center gap-1.5 font-mono-code text-[11px] max-w-[165px] sm:max-w-[340px] px-1.5 py-0.5 rounded-[5px] border transition-colors hover:border-[var(--color-border-default)]"
                style={{
                  backgroundColor: 'var(--color-bg-surface)',
                  borderColor: 'var(--color-border-subtle)',
                  color: 'var(--color-text-secondary)',
                }}
              >
                <span className="truncate">{hoveredPath}</span>
                <Copy
                  size={11}
                  strokeWidth={1.8}
                  className="shrink-0 opacity-50 group-hover/path:opacity-100 transition-opacity"
                />
              </button>
            </>
          ) : (
            <span>{!rawInput.trim() ? '就绪' : parseResult?.ok ? '代码只读视图' : '等待修复'}</span>
          )}
        </div>
        <span className="shrink-0">
          {parseResult?.ok ? `${parseResult.nodeCount} 个节点 · ` : ''}64位大数保真
        </span>
      </div>
    </div>
  );

  return (
    <SplitPane
      left={leftPane}
      right={rightPane}
      leftLabel="原始 JSON"
      rightLabel="格式化视图"
      ratio={splitRatio}
      onRatioChange={setSplitRatio}
      rightFullscreen={rightFullscreen}
    />
  );
}
