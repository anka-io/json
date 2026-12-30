import { useCallback, useMemo, useRef, useState } from 'react';
import {
  AlignLeft,
  Braces,
  Copy,
  Download,
  Maximize2,
  Minimize2,
  Sparkles,
  Trash2,
  Upload,
  Wrench,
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
  generateTypesFromJson,
  SAMPLE_TYPES_JSON,
  type TargetLanguage,
} from './engine/generator';
import { CodeOutputView } from './components/CodeOutputView';

function MiniSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <label className="inline-flex items-center gap-1.5 text-[12px] font-medium cursor-pointer select-none shrink-0">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className="w-7 h-4 rounded-full p-0.5 transition-colors flex items-center"
        style={{
          backgroundColor: checked ? 'var(--color-brand)' : 'var(--color-border-default)',
        }}
      >
        <span
          className="w-3 h-3 rounded-full bg-white transition-transform shadow-xs"
          style={{ transform: checked ? 'translateX(12px)' : 'translateX(0px)' }}
        />
      </button>
      <span style={{ color: 'var(--color-text-secondary)' }}>{label}</span>
    </label>
  );
}

export default function JsonToTypesPage() {
  const splitRatio = useAppStore((s) => s.splitRatio);
  const setSplitRatio = useAppStore((s) => s.setSplitRatio);
  const pushToast = useAppStore((s) => s.pushToast);

  const [rawInput, setRawInput] = useState<string>('');
  const [language, setLanguage] = useState<TargetLanguage>('typescript');
  const [rootName, setRootName] = useState<string>('Root');
  const [rightFullscreen, setRightFullscreen] = useState<boolean>(false);
  const [cursorPos, setCursorPos] = useState({ line: 1, col: 1 });
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // Language-specific options
  const [tsUseTypeAlias, setTsUseTypeAlias] = useState(false);
  const [tsExport, setTsExport] = useState(true);
  const [tsReadonly, setTsReadonly] = useState(false);
  const [tsOptionalAll, setTsOptionalAll] = useState(false);

  const [goOmitEmpty, setGoOmitEmpty] = useState(false);
  const [goInlineStructs, setGoInlineStructs] = useState(false);

  const [javaStyle, setJavaStyle] = useState<'record' | 'class'>('record');
  const [javaLombok, setJavaLombok] = useState(true);
  const [javaJackson, setJavaJackson] = useState(true);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const result = useMemo(
    () =>
      generateTypesFromJson(rawInput, {
        language,
        rootName,
        tsUseTypeAlias,
        tsExport,
        tsReadonly,
        tsOptionalAll,
        goOmitEmpty,
        goInlineStructs,
        javaStyle,
        javaLombok,
        javaJackson,
      }),
    [
      rawInput,
      language,
      rootName,
      tsUseTypeAlias,
      tsExport,
      tsReadonly,
      tsOptionalAll,
      goOmitEmpty,
      goInlineStructs,
      javaStyle,
      javaLombok,
      javaJackson,
    ],
  );

  const byteSize = useMemo(() => new Blob([rawInput]).size, [rawInput]);
  const hasSyntaxError = Boolean(rawInput.trim() && result.error);

  const handleCopy = useCallback(async () => {
    if (!result.ok || !result.code) {
      pushToast('warning', '当前没有可复制的类型代码');
      return;
    }
    const ok = await copyToClipboard(result.code);
    if (ok) pushToast('success', `已复制 ${result.filename} 代码`);
    else pushToast('error', '复制失败');
  }, [result, pushToast]);

  const handleDownload = () => {
    if (!result.ok || !result.code) {
      pushToast('warning', '当前没有可下载的代码');
      return;
    }
    downloadTextFile(result.code, result.filename, 'text/plain;charset=utf-8');
    pushToast('success', `已下载 ${result.filename}`);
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

  const handleLoadSample = () => {
    setRawInput(SAMPLE_TYPES_JSON);
    if (rootName === 'Root') setRootName('UserPayload');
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
   * LEFT PANE CARD — Raw JSON Input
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
          ) : result.ok ? (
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
              第 {result.error?.line} 行错误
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
        className="shrink-0 h-[36px] px-3 border-b flex items-center gap-1 overflow-x-auto no-scrollbar"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-secondary)',
        }}
      >
        <div className="btn-surface-group">
          <button type="button" onClick={handleFormat}>
            <AlignLeft size={13} strokeWidth={1.8} />
            <span>格式化</span>
          </button>
          <button type="button" onClick={handleMinify}>
            <Minimize2 size={13} strokeWidth={1.8} />
            <span>压缩</span>
          </button>
        </div>
        <button
          type="button"
          onClick={handleRepair}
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

      {/* Left CodeMirror Body */}
      <div className="flex-1 min-h-0 relative overflow-hidden">
        <CodeEditor
          value={rawInput}
          onChange={setRawInput}
          placeholder="在此粘贴 JSON 接口返回数据，右侧即时生成强类型定义..."
          errorLine={result.error ? result.error.line : null}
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
        <span className="hidden sm:inline">64位整数自动推断 int64 / Long</span>
      </div>
    </div>
  );

  /* ========================================================================
   * RIGHT PANE CARD — Generated TypeScript / Go / Java Code
   * ======================================================================== */
  const langTabs: { id: TargetLanguage; label: string }[] = [
    { id: 'typescript', label: 'TypeScript' },
    { id: 'go', label: 'Go' },
    { id: 'java', label: 'Java' },
  ];

  const rightPane = (
    <div className="h-full w-full flex flex-col min-h-0">
      {/* Right Header (44px) */}
      <div
        className="shrink-0 min-h-[44px] sm:h-[44px] px-3 sm:px-3.5 py-1.5 sm:py-0 border-b flex flex-wrap sm:flex-nowrap items-center justify-between gap-2"
        style={{
          backgroundColor: 'var(--color-bg-surface)',
          borderColor: 'var(--color-border-subtle)',
        }}
      >
        {/* Language Segmented Control */}
        <div
          className="inline-flex items-center p-0.5 rounded-[7px] shrink-0"
          style={{ backgroundColor: 'var(--color-bg-control)' }}
          role="tablist"
          aria-label="目标编程语言"
        >
          {langTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={language === tab.id}
              onClick={() => setLanguage(tab.id)}
              className="h-[26px] px-2.5 rounded-[5px] text-[12px] font-medium transition-all"
              style={{
                backgroundColor: language === tab.id ? 'var(--color-bg-surface)' : 'transparent',
                color:
                  language === tab.id ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                boxShadow: language === tab.id ? 'var(--shadow-sm)' : 'none',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Root Type Name + Copy / Download / Fullscreen */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div
            className="hidden sm:flex items-center gap-1 h-7 px-2 rounded-[6px] border"
            style={{
              backgroundColor: 'var(--color-bg-subtle)',
              borderColor: 'var(--color-border-subtle)',
            }}
          >
            <span className="text-[11px] select-none" style={{ color: 'var(--color-text-muted)' }}>
              根名
            </span>
            <input
              type="text"
              value={rootName}
              onChange={(e) => setRootName(e.target.value)}
              placeholder="Root"
              aria-label="根类型名称"
              className="w-[82px] xl:w-[100px] bg-transparent border-0 outline-none font-mono-code text-[12px]"
              style={{ color: 'var(--color-text-primary)' }}
            />
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="btn-primary h-7 px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1 shrink-0"
          >
            <Copy size={13} strokeWidth={1.85} />
            <span>复制</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            title={`下载 ${result.filename}`}
            aria-label="下载代码文件"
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

      {/* Right Sub-bar (36px) — Context-aware language options */}
      <div
        className="shrink-0 h-[36px] px-2.5 sm:px-3 border-b flex items-center gap-2 sm:gap-3 overflow-x-auto no-scrollbar"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
        }}
      >
        <div
          className="flex sm:hidden items-center gap-1 h-[24px] px-2 rounded-[5px] border shrink-0"
          style={{
            backgroundColor: 'var(--color-bg-surface)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          <span className="text-[11px] select-none" style={{ color: 'var(--color-text-muted)' }}>
            根名
          </span>
          <input
            type="text"
            value={rootName}
            onChange={(e) => setRootName(e.target.value)}
            placeholder="Root"
            aria-label="根类型名称"
            className="w-[72px] bg-transparent border-0 outline-none font-mono-code text-[11.5px]"
            style={{ color: 'var(--color-text-primary)' }}
          />
        </div>
        {language === 'typescript' && (
          <>
            <div
              className="inline-flex items-center p-0.5 rounded-[6px] shrink-0"
              style={{ backgroundColor: 'var(--color-bg-control)' }}
            >
              <button
                type="button"
                onClick={() => setTsUseTypeAlias(false)}
                className="h-[22px] px-2 rounded-[4px] text-[11px] font-medium font-mono-code transition-all"
                style={{
                  backgroundColor: !tsUseTypeAlias ? 'var(--color-bg-surface)' : 'transparent',
                  color: !tsUseTypeAlias ? 'var(--color-text-primary)' : 'var(--color-text-muted)',
                  boxShadow: !tsUseTypeAlias ? 'var(--shadow-sm)' : 'none',
                }}
              >
                interface
              </button>
              <button
                type="button"
                onClick={() => setTsUseTypeAlias(true)}
                className="h-[22px] px-2 rounded-[4px] text-[11px] font-medium font-mono-code transition-all"
                style={{
                  backgroundColor: tsUseTypeAlias ? 'var(--color-bg-surface)' : 'transparent',
                  color: tsUseTypeAlias ? 'var(--color-text-primary)' : 'var(--color-text-muted)',
                  boxShadow: tsUseTypeAlias ? 'var(--shadow-sm)' : 'none',
                }}
              >
                type
              </button>
            </div>
            <MiniSwitch checked={tsExport} onChange={setTsExport} label="export" />
            <MiniSwitch checked={tsReadonly} onChange={setTsReadonly} label="readonly" />
            <MiniSwitch checked={tsOptionalAll} onChange={setTsOptionalAll} label="全可选 (?)" />
          </>
        )}

        {language === 'go' && (
          <>
            <MiniSwitch checked={goOmitEmpty} onChange={setGoOmitEmpty} label="全局 omitempty" />
            <MiniSwitch
              checked={goInlineStructs}
              onChange={setGoInlineStructs}
              label="内联嵌套结构体"
            />
          </>
        )}

        {language === 'java' && (
          <>
            <div
              className="inline-flex items-center p-0.5 rounded-[6px] shrink-0"
              style={{ backgroundColor: 'var(--color-bg-control)' }}
            >
              <button
                type="button"
                onClick={() => setJavaStyle('record')}
                className="h-[22px] px-2 rounded-[4px] text-[11px] font-medium font-mono-code transition-all"
                style={{
                  backgroundColor: javaStyle === 'record' ? 'var(--color-bg-surface)' : 'transparent',
                  color:
                    javaStyle === 'record' ? 'var(--color-text-primary)' : 'var(--color-text-muted)',
                  boxShadow: javaStyle === 'record' ? 'var(--shadow-sm)' : 'none',
                }}
              >
                record
              </button>
              <button
                type="button"
                onClick={() => setJavaStyle('class')}
                className="h-[22px] px-2 rounded-[4px] text-[11px] font-medium font-mono-code transition-all"
                style={{
                  backgroundColor: javaStyle === 'class' ? 'var(--color-bg-surface)' : 'transparent',
                  color:
                    javaStyle === 'class' ? 'var(--color-text-primary)' : 'var(--color-text-muted)',
                  boxShadow: javaStyle === 'class' ? 'var(--shadow-sm)' : 'none',
                }}
              >
                class
              </button>
            </div>
            {javaStyle === 'class' && (
              <MiniSwitch checked={javaLombok} onChange={setJavaLombok} label="Lombok @Data" />
            )}
            <MiniSwitch checked={javaJackson} onChange={setJavaJackson} label="@JsonProperty" />
          </>
        )}
      </div>

      {/* Right Code Output Body */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {!rawInput.trim() ? (
          <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center">
            <div
              className="w-12 h-12 rounded-[12px] flex items-center justify-center mb-3.5"
              style={{
                backgroundColor: 'var(--color-brand-subtle)',
                color: 'var(--color-brand)',
              }}
            >
              <Braces size={24} strokeWidth={1.75} />
            </div>
            <p className="text-[14px] font-semibold m-0" style={{ color: 'var(--color-text-primary)' }}>
              JSON 一键生成 TypeScript / Go / Java 类型定义
            </p>
            <p className="text-[12px] mt-1.5 mb-5 max-w-[360px] leading-relaxed" style={{ color: 'var(--color-text-muted)' }}>
              自动合并数组中异构对象的可选字段、区分 int / int64 / float64 精度，并自动生成 Go json tag 与 Jackson @JsonProperty 注解。
            </p>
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
              加载示例 JSON
            </button>
          </div>
        ) : result.error ? (
          <JsonErrorPanel error={result.error} onRepair={handleRepair} />
        ) : (
          <CodeOutputView code={result.code} language={language} />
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
        <span className="font-mono-code text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
          {result.filename}
        </span>
        <span>
          {result.ok ? `生成 ${result.typeCount} 个类型 · ${result.lineCount} 行` : '纯本地推断'}
        </span>
      </div>
    </div>
  );

  return (
    <SplitPane
      left={leftPane}
      right={rightPane}
      leftLabel="源 JSON"
      rightLabel="生成代码"
      ratio={splitRatio}
      onRatioChange={setSplitRatio}
      rightFullscreen={rightFullscreen}
    />
  );
}
