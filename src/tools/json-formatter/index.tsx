import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignLeft,
  ArrowDownAZ,
  Check,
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
  Sparkles,
  Trash2,
  Upload,
  Wrench,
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

export default function JsonFormatterPage() {
  const splitRatio = useAppStore((s) => s.splitRatio);
  const setSplitRatio = useAppStore((s) => s.setSplitRatio);
  const addHistory = useAppStore((s) => s.addHistory);
  const pushToast = useAppStore((s) => s.pushToast);

  const [rawInput, setRawInput] = useState<string>('');
  const [preserveEscapes, setPreserveEscapes] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<RightViewMode>('tree');
  const [rightFullscreen, setRightFullscreen] = useState<boolean>(false);
  const [sortOrder, setSortOrder] = useState<'none' | 'asc' | 'desc'>('none');
  const [unicodeEscaped, setUnicodeEscaped] = useState<boolean>(false);
  const [collapseSignal, setCollapseSignal] = useState<{
    mode: 'expand' | 'collapse' | 'default';
    version: number;
  }>({ mode: 'default', version: 0 });
  const [cursorPos, setCursorPos] = useState({ line: 1, col: 1 });
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Listen for History Drawer restore events
  useEffect(() => {
    const onRestore = (e: Event) => {
      const detail = (e as CustomEvent<{ content: string }>).detail;
      if (detail?.content !== undefined) {
        setRawInput(detail.content);
      }
    };
    window.addEventListener(RESTORE_HISTORY_EVENT, onRestore);
    return () => window.removeEventListener(RESTORE_HISTORY_EVENT, onRestore);
  }, []);

  const parseResult = useMemo(() => {
    if (!rawInput.trim()) return null;
    return parseJsonAst(rawInput);
  }, [rawInput]);

  const formattedCode = useMemo(() => {
    if (!parseResult || !parseResult.ok) return '';
    return serializeJsonAst(parseResult.ast, {
      indent: 2,
      preserveEscapes,
      sortKeys: sortOrder,
      escapeUnicode: unicodeEscaped,
    });
  }, [parseResult, preserveEscapes, sortOrder, unicodeEscaped]);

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

  const handleFormat = () => {
    if (!rawInput.trim()) return;
    const formatted = formatJsonString(rawInput, {
      indent: 2,
      preserveEscapes,
      sortKeys: sortOrder,
      escapeUnicode: unicodeEscaped,
    });
    if (formatted !== null) {
      setRawInput(formatted);
      addHistory('json-formatter', formatted);
      pushToast('success', '已完成格式化');
    } else {
      pushToast('error', '当前 JSON 存在语法错误，可尝试「一键修复」');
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
      indent: 2,
      preserveEscapes,
      sortKeys: nextOrder,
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
    setSortOrder('none');
    setUnicodeEscaped(false);
  };

  const handleLoadSample = () => {
    setRawInput(SAMPLE_JSON);
    addHistory('json-formatter', SAMPLE_JSON);
  };

  const handleFileUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setRawInput(text);
      addHistory('json-formatter', text);
      pushToast('success', `已导入 ${file.name}`);
    };
    reader.readAsText(file);
  };

  // Tree inline edit callbacks -> update AST -> serialize back to rawInput
  const handleEditValue = useCallback(
    (path: PathSegment[], nextRawInput: string) => {
      if (!parseResult || !parseResult.ok) return;
      const nextNode = parseInlineValue(nextRawInput);
      const nextAst = updateNodeAtPath(parseResult.ast, path, nextNode);
      setRawInput(serializeJsonAst(nextAst, { indent: 2, preserveEscapes }));
    },
    [parseResult, preserveEscapes],
  );

  const handleRenameKey = useCallback(
    (parentPath: PathSegment[], entryIndex: number, newKey: string) => {
      if (!parseResult || !parseResult.ok) return;
      const nextAst = renameKeyAtPath(parseResult.ast, parentPath, entryIndex, newKey);
      setRawInput(serializeJsonAst(nextAst, { indent: 2, preserveEscapes }));
    },
    [parseResult, preserveEscapes],
  );

  const handleDeleteNode = useCallback(
    (path: PathSegment[]) => {
      if (!parseResult || !parseResult.ok) return;
      const nextAst = deleteNodeAtPath(parseResult.ast, path);
      setRawInput(serializeJsonAst(nextAst, { indent: 2, preserveEscapes }));
      pushToast('info', '已删除节点');
    },
    [parseResult, preserveEscapes, pushToast],
  );

  const iconBtnClass =
    'w-6 h-6 xl:w-7 xl:h-7 shrink-0 inline-flex items-center justify-center rounded-[4px] transition-colors hover:bg-[var(--color-bg-hover)] active:bg-[var(--color-bg-active)]';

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
      <div className="flex-1 min-h-0 relative">
        <CodeEditor
          value={rawInput}
          onChange={setRawInput}
          placeholder="请输入json数据..."
          errorLine={parseResult && !parseResult.ok ? parseResult.error.line : null}
          onCursorChange={(line, col) => setCursorPos({ line, col })}
        />

        {isDraggingFile && (
          <div
            className="absolute inset-2 rounded-[8px] border-2 border-dashed flex flex-col items-center justify-center gap-2 pointer-events-none"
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

      {/* Left Status Bar (26px) */}
      <div
        className="shrink-0 h-[26px] px-3 border-t flex items-center justify-between text-[12px] tabular-nums-only"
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
        <div className="flex items-center gap-2">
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
            onClick={() => fileInputRef.current?.click()}
            className="hover:text-[var(--color-text-primary)] inline-flex items-center gap-1 transition-colors"
          >
            <Upload size={12} strokeWidth={1.75} />
            导入文件
          </button>
        </div>
      </div>
    </div>
  );

  const rightPane = (
    <div className="h-full w-full flex flex-col min-h-0">
      {/* Right Pane Toolbar (40px, matching Json.cn icon rhythm + Fluent 2 alignment) */}
      <div
        className="shrink-0 h-[40px] px-2 xl:px-3 border-b flex items-center justify-between gap-1.5 overflow-x-auto no-scrollbar"
        style={{
          backgroundColor: 'var(--color-bg-surface)',
          borderColor: 'var(--color-border-subtle)',
        }}
      >
        {/* Left Action Icons */}
        <div className="flex items-center gap-0.5 xl:gap-1 shrink-0" style={{ color: 'var(--color-text-secondary)' }}>
          <button
            type="button"
            onClick={handleMinify}
            title="压缩 JSON（去除空白）"
            aria-label="压缩 JSON"
            className={iconBtnClass}
          >
            <Minimize2 size={15} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={handleEscape}
            title="转义 JSON 字符串"
            aria-label="转义 JSON"
            className={iconBtnClass}
          >
            <Quote size={15} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={handleUnescape}
            title="去除转义"
            aria-label="去除转义"
            className={iconBtnClass}
          >
            <RemoveFormatting size={15} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={handleFormat}
            title="格式化美化"
            aria-label="格式化美化"
            className={iconBtnClass}
          >
            <AlignLeft size={15} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={handleToggleSort}
            title="按键名排序（升序/降序）"
            aria-label="按键名排序"
            className={iconBtnClass}
            style={{ color: sortOrder !== 'none' ? 'var(--color-brand)' : undefined }}
          >
            <ArrowDownAZ size={15} strokeWidth={1.75} />
          </button>

          <div
            className="w-[1px] h-4 mx-0.5 xl:mx-1 shrink-0"
            style={{ backgroundColor: 'var(--color-border-subtle)' }}
          />

          <button
            type="button"
            onClick={handleClear}
            title="清空内容"
            aria-label="清空内容"
            className={iconBtnClass}
          >
            <Trash2 size={15} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={handleDownload}
            title="下载 .json 文件"
            aria-label="下载 JSON 文件"
            className={iconBtnClass}
          >
            <Download size={15} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => handleCopy(formattedCode || rawInput, '已复制格式化 JSON')}
            title="复制结果"
            aria-label="复制结果"
            className={iconBtnClass}
          >
            <Copy size={15} strokeWidth={1.75} />
          </button>

          <div
            className="w-[1px] h-4 mx-0.5 xl:mx-1 shrink-0"
            style={{ backgroundColor: 'var(--color-border-subtle)' }}
          />

          <button
            type="button"
            onClick={() => setCollapseSignal((s) => ({ mode: 'expand', version: s.version + 1 }))}
            title="全部展开"
            aria-label="全部展开"
            className={iconBtnClass}
          >
            <ChevronsUpDown size={15} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={() => setCollapseSignal((s) => ({ mode: 'collapse', version: s.version + 1 }))}
            title="全部折叠"
            aria-label="全部折叠"
            className={iconBtnClass}
          >
            <ChevronsDownUp size={15} strokeWidth={1.75} />
          </button>
          <button
            type="button"
            onClick={handleToggleUnicode}
            title="中文 ⇄ Unicode 转义"
            aria-label="中文与 Unicode 互转"
            className={iconBtnClass}
            style={{ color: unicodeEscaped ? 'var(--color-brand)' : undefined }}
          >
            <Languages size={15} strokeWidth={1.75} />
          </button>

          {/* Preserve Escapes Checkbox (matching Json.cn's green checkbox) */}
          <label className="ml-1 xl:ml-2 inline-flex items-center gap-1 text-[12px] xl:text-[13px] cursor-pointer select-none shrink-0">
            <button
              type="button"
              role="checkbox"
              aria-checked={preserveEscapes}
              onClick={() => setPreserveEscapes((v) => !v)}
              className="w-4 h-4 rounded-[4px] border inline-flex items-center justify-center transition-colors"
              style={{
                backgroundColor: preserveEscapes ? 'var(--color-brand)' : 'transparent',
                borderColor: preserveEscapes ? 'var(--color-brand)' : 'var(--color-border-default)',
                color: 'var(--color-text-inverse)',
              }}
            >
              {preserveEscapes && <Check size={12} strokeWidth={2.5} />}
            </button>
            <span style={{ color: 'var(--color-text-primary)' }}>保留转义</span>
          </label>
        </div>

        {/* Right Primary Mode Controls & Fullscreen */}
        <div className="flex items-center gap-1 xl:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleLoadSample}
            title="加载示例 JSON"
            aria-label="加载示例 JSON"
            className="h-7 px-1.5 xl:px-2.5 rounded-[6px] border text-[12px] font-medium inline-flex items-center gap-1 transition-colors hover:bg-[var(--color-bg-hover)]"
            style={{
              borderColor: 'var(--color-border-default)',
              color: 'var(--color-text-secondary)',
            }}
          >
            <Sparkles size={13} strokeWidth={1.75} style={{ color: 'var(--color-brand)' }} />
            <span className="hidden xl:inline">示例</span>
          </button>

          <button
            type="button"
            onClick={handleRepair}
            title="智能修复尾逗号、单引号、缺引号键名等非标准 JSON"
            aria-label="修复 JSON"
            className="h-7 px-1.5 xl:px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1 transition-colors"
            style={{
              backgroundColor: 'var(--color-brand)',
              color: 'var(--color-text-inverse)',
            }}
          >
            <Wrench size={13} strokeWidth={1.75} />
            <span className="hidden xl:inline">修复JSON</span>
            <span className="xl:hidden">修复</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode((m) => (m === 'tree' ? 'code' : 'tree'))}
            title={viewMode === 'tree' ? '切换至代码视图' : '切换至树形视图'}
            aria-label={viewMode === 'tree' ? '切换至代码视图' : '切换至树形视图'}
            className="h-7 px-1.5 xl:px-2.5 rounded-[6px] border text-[12px] font-medium inline-flex items-center gap-1 transition-colors hover:bg-[var(--color-brand-subtle)]"
            style={{
              borderColor: 'var(--color-brand)',
              color: 'var(--color-brand)',
            }}
          >
            {viewMode === 'tree' ? (
              <>
                <Code2 size={13} strokeWidth={1.75} />
                <span className="hidden xl:inline">代码视图</span>
                <span className="xl:hidden">代码</span>
              </>
            ) : (
              <>
                <FileJson2 size={13} strokeWidth={1.75} />
                <span className="hidden xl:inline">树形视图</span>
                <span className="xl:hidden">树形</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setRightFullscreen((f) => !f)}
            title={rightFullscreen ? '退出全屏' : '全屏查看'}
            aria-label={rightFullscreen ? '退出全屏' : '全屏查看'}
            className={iconBtnClass}
            style={{ color: 'var(--color-text-secondary)' }}
          >
            {rightFullscreen ? (
              <Minimize2 size={15} strokeWidth={1.75} />
            ) : (
              <Maximize2 size={15} strokeWidth={1.75} />
            )}
          </button>
        </div>
      </div>

      {/* Right Content Body */}
      <div className="flex-1 min-h-0 relative overflow-hidden">
        {!rawInput.trim() ? (
          <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center relative">
            <div
              className="absolute top-3 right-3 text-[12px] select-none"
              style={{ color: 'var(--color-text-muted)' }}
            >
              可点击键值进行编辑
            </div>
            <div
              className="w-11 h-11 rounded-[10px] flex items-center justify-center mb-3"
              style={{
                backgroundColor: 'var(--color-brand-subtle)',
                color: 'var(--color-brand)',
              }}
            >
              <FileJson2 size={22} strokeWidth={1.75} />
            </div>
            <p className="text-[14px] font-medium m-0" style={{ color: 'var(--color-text-primary)' }}>
              在左侧输入或粘贴 JSON 数据
            </p>
            <p className="text-[12px] mt-1 mb-4 max-w-[320px]" style={{ color: 'var(--color-text-muted)' }}>
              实时校验语法、64 位大数精度保真、支持树形视图点击键值直接编辑，全部在本地浏览器完成。
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleLoadSample}
                className="h-8 px-3.5 rounded-[6px] text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors"
                style={{
                  backgroundColor: 'var(--color-brand)',
                  color: 'var(--color-text-inverse)',
                }}
              >
                <Sparkles size={14} strokeWidth={1.75} />
                加载示例 JSON
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="h-8 px-3.5 rounded-[6px] border text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors hover:bg-[var(--color-bg-hover)]"
                style={{
                  borderColor: 'var(--color-border-default)',
                  color: 'var(--color-text-primary)',
                }}
              >
                <Upload size={14} strokeWidth={1.75} />
                导入本地文件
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
              collapseSignal={collapseSignal}
              onEditValue={handleEditValue}
              onRenameKey={handleRenameKey}
              onDeleteNode={handleDeleteNode}
              onCopyText={handleCopy}
            />
          ) : (
            <CodeEditor value={formattedCode} readOnly={true} />
          )
        ) : null}
      </div>

      {/* Right Status Bar (26px) */}
      <div
        className="shrink-0 h-[26px] px-3 border-t flex items-center justify-between text-[12px] tabular-nums-only"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-muted)',
        }}
      >
        <div className="flex items-center gap-2">
          {!rawInput.trim() ? (
            <span>等待输入</span>
          ) : parseResult?.ok ? (
            <span className="inline-flex items-center gap-1" style={{ color: 'var(--color-success)' }}>
              <span
                className="w-1.5 h-1.5 rounded-full inline-block"
                style={{ backgroundColor: 'var(--color-success)' }}
              />
              JSON 有效 · {parseResult.nodeCount} 个节点
            </span>
          ) : (
            <span className="inline-flex items-center gap-1" style={{ color: 'var(--color-error)' }}>
              <span
                className="w-1.5 h-1.5 rounded-full inline-block"
                style={{ backgroundColor: 'var(--color-error)' }}
              />
              语法错误（第 {parseResult?.error.line} 行）
            </span>
          )}
        </div>
        <span className="hidden sm:inline">64位大数保真 · 本地运行</span>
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
