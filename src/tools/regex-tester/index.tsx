import { useCallback, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeftToLine,
  BookOpen,
  BookMarked,
  Check,
  Code2,
  Copy,
  Download,
  ListChecks,
  Maximize2,
  Minimize2,
  Replace,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { SplitPane } from '@/components/SplitPane';
import { CodeEditor } from '@/components/CodeEditor';
import { useAppStore } from '@/core/store/useAppStore';
import { copyToClipboard, downloadTextFile, formatBytes } from '@/core/utils/io';
import {
  DEFAULT_REGEX_FLAGS,
  evaluateRegex,
  evaluateReplace,
  extractGroupNames,
  extractMatches,
  flagsToString,
  MAX_REGEX_MATCHES,
  REGEX_FLAG_LIST,
  SAMPLE_REGEX_PATTERN,
  SAMPLE_REGEX_TEXT,
  SAMPLE_REPLACE_TEMPLATE,
  type RegexFlags,
} from './engine/regexEngine';
import {
  REGEX_PRESET_CATEGORIES,
  REGEX_PRESETS,
  type RegexPreset,
  type RegexPresetCategory,
} from './engine/presets';
import {
  CODE_LANGUAGES,
  generateRegexCode,
  type CodeLanguage,
  type CodeMode,
} from './engine/codeGenerator';
import { REGEX_CHEATSHEET } from './engine/cheatsheet';
import {
  RegexTextEditor,
  type ScrollToMatchTarget,
} from './components/RegexTextEditor';

type RightTab = 'matches' | 'replace' | 'presets' | 'code' | 'cheatsheet';
type ExtractFormat = 'lines' | 'comma' | 'json';

const INITIAL_VISIBLE_MATCHES = 200;

export default function RegexTesterPage() {
  const splitRatio = useAppStore((s) => s.splitRatio);
  const setSplitRatio = useAppStore((s) => s.setSplitRatio);
  const pushToast = useAppStore((s) => s.pushToast);

  // Core regex state (pre-populated with realistic developer log example)
  const [pattern, setPattern] = useState<string>(SAMPLE_REGEX_PATTERN);
  const [flags, setFlags] = useState<RegexFlags>(DEFAULT_REGEX_FLAGS);
  const [testText, setTestText] = useState<string>(SAMPLE_REGEX_TEXT);
  const [replacement, setReplacement] = useState<string>(SAMPLE_REPLACE_TEMPLATE);
  const [interpretEscapes, setInterpretEscapes] = useState<boolean>(true);

  // UI & panel states
  const [rightTab, setRightTab] = useState<RightTab>('matches');
  const [highlightEnabled, setHighlightEnabled] = useState<boolean>(true);
  const [activeMatchIndex, setActiveMatchIndex] = useState<number | null>(null);
  const [scrollTarget, setScrollTarget] = useState<ScrollToMatchTarget | null>(null);
  const [visibleMatchCount, setVisibleMatchCount] = useState<number>(INITIAL_VISIBLE_MATCHES);
  const [rightFullscreen, setRightFullscreen] = useState<boolean>(false);
  const [cursorPos, setCursorPos] = useState({ line: 1, col: 1 });
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Extract options
  const [extractFormat, setExtractFormat] = useState<ExtractFormat>('lines');
  const [extractUnique, setExtractUnique] = useState<boolean>(false);
  const [extractGroupIndex, setExtractGroupIndex] = useState<number>(0);

  // Presets filter state
  const [presetCategory, setPresetCategory] = useState<RegexPresetCategory>('all');
  const [presetSearch, setPresetSearch] = useState<string>('');

  // Code generator state
  const [codeLang, setCodeLang] = useState<CodeLanguage>('javascript');
  const [codeMode, setCodeMode] = useState<CodeMode>('match');

  const patternInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const flagsStr = useMemo(() => flagsToString(flags), [flags]);

  const evalResult = useMemo(
    () => evaluateRegex(pattern, flags, testText, MAX_REGEX_MATCHES),
    [pattern, flags, testText],
  );

  const replaceResult = useMemo(
    () => evaluateReplace(pattern, flags, testText, replacement, interpretEscapes),
    [pattern, flags, testText, replacement, interpretEscapes],
  );

  const namedGroups = useMemo(() => {
    const map = extractGroupNames(pattern);
    return Array.from(map.entries()).map(([index, name]) => ({ index, name }));
  }, [pattern]);

  const maxGroupCount = useMemo(() => {
    if (evalResult.matches.length === 0) return 0;
    return evalResult.matches[0].groups.length;
  }, [evalResult.matches]);

  const effectiveGroupIndex = extractGroupIndex <= maxGroupCount ? extractGroupIndex : 0;

  const extractedOutput = useMemo(
    () =>
      extractMatches(evalResult.matches, {
        unique: extractUnique,
        format: extractFormat,
        groupIndex: effectiveGroupIndex,
      }),
    [evalResult.matches, extractUnique, extractFormat, effectiveGroupIndex],
  );

  const generatedCode = useMemo(
    () =>
      generateRegexCode({
        pattern,
        flags,
        replacement,
        language: codeLang,
        mode: codeMode,
      }),
    [pattern, flags, replacement, codeLang, codeMode],
  );

  const filteredPresets = useMemo(() => {
    const q = presetSearch.trim().toLowerCase();
    return REGEX_PRESETS.filter((p) => {
      if (presetCategory !== 'all' && p.category !== presetCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.pattern.toLowerCase().includes(q)
      );
    });
  }, [presetCategory, presetSearch]);

  const byteSize = useMemo(() => new Blob([testText]).size, [testText]);
  const lineCount = useMemo(() => (testText ? testText.split('\n').length : 0), [testText]);

  const markCopied = (key: string) => {
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1400);
  };

  const handleCopy = useCallback(
    async (text: string, label: string, key?: string) => {
      if (!text) {
        pushToast('warning', '当前没有可复制的内容');
        return;
      }
      const ok = await copyToClipboard(text);
      if (ok) {
        pushToast('success', label);
        if (key) markCopied(key);
      } else {
        pushToast('error', '复制失败');
      }
    },
    [pushToast],
  );

  const toggleFlag = (key: keyof RegexFlags) => {
    setFlags((prev) => ({ ...prev, [key]: !prev[key] }));
    setActiveMatchIndex(null);
  };

  const handleLoadSample = () => {
    setPattern(SAMPLE_REGEX_PATTERN);
    setFlags(DEFAULT_REGEX_FLAGS);
    setTestText(SAMPLE_REGEX_TEXT);
    setReplacement(SAMPLE_REPLACE_TEMPLATE);
    setActiveMatchIndex(null);
    setVisibleMatchCount(INITIAL_VISIBLE_MATCHES);
    pushToast('info', '已加载日志解析示例');
  };

  const handleClearAll = () => {
    setPattern('');
    setTestText('');
    setActiveMatchIndex(null);
  };

  const handleFileUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setTestText(content);
      setActiveMatchIndex(null);
      setVisibleMatchCount(INITIAL_VISIBLE_MATCHES);
      pushToast('success', `已导入 ${file.name}`);
    };
    reader.readAsText(file);
  };

  const handleSelectMatch = (matchIndex: number, start: number, end: number) => {
    setActiveMatchIndex(matchIndex);
    setScrollTarget((prev) => ({ start, end, seq: (prev?.seq ?? 0) + 1 }));
  };

  const handleApplyPreset = (preset: RegexPreset, withSample: boolean) => {
    setPattern(preset.pattern);
    setFlags({ ...preset.flags });
    setActiveMatchIndex(null);
    setVisibleMatchCount(INITIAL_VISIBLE_MATCHES);
    if (withSample || !testText.trim()) {
      setTestText(preset.sampleText);
    }
    if (preset.sampleReplacement !== undefined) {
      setReplacement(preset.sampleReplacement);
    }
    pushToast(
      'success',
      withSample ? `已载入「${preset.name}」与示例文本` : `已填入正则「${preset.name}」`,
    );
  };

  const insertIntoInput = (
    input: HTMLInputElement | null,
    currentVal: string,
    setter: (next: string) => void,
    snippet: string,
  ) => {
    if (!input) {
      setter(currentVal + snippet);
      return;
    }
    const start = input.selectionStart ?? currentVal.length;
    const end = input.selectionEnd ?? currentVal.length;
    const next = currentVal.slice(0, start) + snippet + currentVal.slice(end);
    setter(next);
    requestAnimationFrame(() => {
      input.focus();
      const cursor = snippet.endsWith('()')
        ? start + snippet.length - 1
        : snippet.endsWith(')') && snippet.includes('(')
          ? start + snippet.length - 1
          : start + snippet.length;
      input.setSelectionRange(cursor, cursor);
    });
  };

  const handleInsertSyntax = (groupId: string, insertText: string) => {
    if (groupId === 'replace') {
      setRightTab('replace');
      setTimeout(() => {
        insertIntoInput(replaceInputRef.current, replacement, setReplacement, insertText);
      }, 20);
      pushToast('info', `已插入替换变量 ${insertText}`);
      return;
    }
    insertIntoInput(patternInputRef.current, pattern, setPattern, insertText);
    pushToast('info', `已插入语法 ${insertText}`);
  };

  const handleExportMatches = () => {
    if (!extractedOutput) {
      pushToast('warning', '当前没有可导出的匹配结果');
      return;
    }
    const ext = extractFormat === 'json' ? 'json' : 'txt';
    const mime =
      extractFormat === 'json' ? 'application/json;charset=utf-8' : 'text/plain;charset=utf-8';
    downloadTextFile(extractedOutput, `regex-matches-${Date.now()}.${ext}`, mime);
    pushToast('success', `已导出匹配结果 .${ext}`);
  };

  const handleExportReplaced = () => {
    if (replaceResult.status !== 'ready') {
      pushToast('warning', '请先修正正则表达式语法');
      return;
    }
    downloadTextFile(
      replaceResult.output,
      `regex-replaced-${Date.now()}.txt`,
      'text/plain;charset=utf-8',
    );
    pushToast('success', '已导出替换结果 .txt');
  };

  const hasSyntaxError = evalResult.status === 'syntax_error';
  const matchCount = evalResult.matches.length;
  const displayedMatches = evalResult.matches.slice(0, visibleMatchCount);
  const regexLiteral = pattern ? `/${pattern}/${flagsStr}` : '';

  const headerGhostBtnClass =
    'btn-ghost-action h-7 px-2 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1 shrink-0';

  /* ========================================================================
   * LEFT PANE — Pattern Bar + Live Highlighted Test Text Editor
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
            正则表达式
          </span>

          {evalResult.status === 'empty_pattern' ? (
            <span
              className="text-[11px] px-2 py-0.5 rounded-full font-medium shrink-0"
              style={{
                backgroundColor: 'var(--color-bg-subtle)',
                color: 'var(--color-text-muted)',
              }}
            >
              待输入
            </span>
          ) : hasSyntaxError ? (
            <span
              className="text-[11px] px-2 py-0.5 rounded-full font-medium shrink-0"
              style={{
                backgroundColor: 'var(--color-error-bg)',
                color: 'var(--color-error)',
              }}
            >
              语法错误
            </span>
          ) : matchCount > 0 ? (
            <span
              className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full font-medium shrink-0 tabular-nums-only"
              style={{
                backgroundColor: 'var(--color-success-bg)',
                color: 'var(--color-success)',
              }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: 'var(--color-success)' }}
              />
              {matchCount}
              {evalResult.truncated ? '+' : ''} 处匹配
            </span>
          ) : (
            <span
              className="text-[11px] px-2 py-0.5 rounded-full font-medium shrink-0"
              style={{
                backgroundColor: 'var(--color-bg-subtle)',
                color: 'var(--color-text-muted)',
              }}
            >
              无匹配
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.log,.csv,.json,.md,.xml,.html,.yml,.yaml"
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
            title="加载日志解析示例"
          >
            <Sparkles size={13} strokeWidth={1.8} style={{ color: 'var(--color-brand)' }} />
            <span>示例</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={headerGhostBtnClass}
            title="导入本地文本文件"
            aria-label="导入本地文本文件"
          >
            <Upload size={13} strokeWidth={1.8} />
            <span className="hidden sm:inline">导入</span>
          </button>
          <button
            type="button"
            onClick={handleClearAll}
            disabled={!pattern && !testText}
            className={`${headerGhostBtnClass} disabled:opacity-40`}
            title="清空正则与测试文本"
            aria-label="清空正则与测试文本"
          >
            <Trash2 size={13} strokeWidth={1.8} />
            <span className="hidden sm:inline">清空</span>
          </button>
        </div>
      </div>

      {/* Regex Pattern Input & Flags Bar */}
      <div
        className="shrink-0 px-3 py-2 border-b flex flex-wrap sm:flex-nowrap items-center gap-2"
        style={{
          backgroundColor: 'var(--color-bg-surface)',
          borderColor: 'var(--color-border-subtle)',
        }}
      >
        <div
          className="flex-1 min-w-[200px] h-[34px] px-2.5 rounded-[7px] border flex items-center gap-1.5 transition-colors focus-within:border-[var(--color-brand)]"
          style={{
            backgroundColor: 'var(--color-bg-subtle)',
            borderColor: hasSyntaxError ? 'var(--color-error)' : 'var(--color-border-default)',
          }}
        >
          <span
            className="font-mono-code text-[14px] font-semibold select-none shrink-0"
            style={{ color: 'var(--color-text-muted)' }}
          >
            /
          </span>
          <input
            ref={patternInputRef}
            type="text"
            value={pattern}
            onChange={(e) => {
              setPattern(e.target.value);
              setActiveMatchIndex(null);
              setVisibleMatchCount(INITIAL_VISIBLE_MATCHES);
            }}
            placeholder="输入正则表达式，如 (?<email>[\w.-]+@[\w.-]+)"
            aria-label="正则表达式输入框"
            spellCheck={false}
            autoComplete="off"
            className="flex-1 min-w-0 bg-transparent border-0 outline-none font-mono-code text-[13px]"
            style={{ color: 'var(--color-text-primary)' }}
          />
          {pattern && (
            <button
              type="button"
              onClick={() => {
                setPattern('');
                setActiveMatchIndex(null);
                patternInputRef.current?.focus();
              }}
              aria-label="清空正则表达式"
              title="清空正则表达式"
              className="shrink-0 p-0.5 rounded-[4px] hover:bg-[var(--color-bg-hover)]"
              style={{ color: 'var(--color-text-muted)' }}
            >
              <X size={13} strokeWidth={2} />
            </button>
          )}
          <span
            className="font-mono-code text-[14px] font-semibold select-none shrink-0"
            style={{ color: 'var(--color-text-muted)' }}
          >
            /
          </span>
        </div>

        {/* Flags Toggle Group + Copy Literal */}
        <div className="flex items-center gap-1 shrink-0">
          <div
            className="inline-flex items-center gap-0.5 p-0.5 rounded-[7px] border"
            style={{
              backgroundColor: 'var(--color-bg-subtle)',
              borderColor: 'var(--color-border-subtle)',
            }}
            role="group"
            aria-label="正则表达式修饰符"
          >
            {REGEX_FLAG_LIST.map((f) => {
              const active = flags[f.key];
              return (
                <button
                  key={f.key}
                  type="button"
                  aria-pressed={active}
                  title={`${f.title} — ${f.desc}`}
                  onClick={() => toggleFlag(f.key)}
                  className="h-[26px] w-[26px] rounded-[5px] font-mono-code text-[12px] font-semibold transition-colors inline-flex items-center justify-center"
                  style={{
                    backgroundColor: active ? 'var(--color-brand-subtle)' : 'transparent',
                    color: active ? 'var(--color-brand)' : 'var(--color-text-muted)',
                    boxShadow: active ? 'inset 0 0 0 1px var(--color-brand-border)' : 'none',
                  }}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => handleCopy(regexLiteral, `已复制 ${regexLiteral}`, 'literal')}
            disabled={!pattern}
            title="复制完整正则字面量 /pattern/flags"
            aria-label="复制完整正则字面量"
            className="btn-surface h-[30px] w-[30px] rounded-[7px] inline-flex items-center justify-center shrink-0 disabled:opacity-40"
          >
            {copiedKey === 'literal' ? (
              <Check size={14} strokeWidth={2} style={{ color: 'var(--color-success)' }} />
            ) : (
              <Copy size={14} strokeWidth={1.8} />
            )}
          </button>
        </div>
      </div>

      {/* Inline Diagnostics (Syntax Error / ReDoS Warning / Truncation Notice) */}
      {hasSyntaxError && evalResult.error && (
        <div
          className="shrink-0 px-3 py-2 border-b flex items-start gap-2 text-[12px]"
          style={{
            backgroundColor: 'var(--color-error-bg)',
            borderColor: 'var(--color-error-border)',
            color: 'var(--color-error)',
          }}
        >
          <AlertCircle size={14} strokeWidth={1.9} className="shrink-0 mt-0.5" />
          <span className="font-mono-code break-all leading-snug">{evalResult.error}</span>
        </div>
      )}

      {!hasSyntaxError && evalResult.redosWarning && (
        <div
          className="shrink-0 px-3 py-1.5 border-b flex items-start gap-2 text-[12px]"
          style={{
            backgroundColor: 'var(--color-warning-bg)',
            borderColor: 'var(--color-border-subtle)',
            color: 'var(--color-warning)',
          }}
        >
          <AlertTriangle size={14} strokeWidth={1.9} className="shrink-0 mt-0.5" />
          <span className="leading-snug">{evalResult.redosWarning}</span>
        </div>
      )}

      {!hasSyntaxError && evalResult.truncated && (
        <div
          className="shrink-0 px-3 py-1.5 border-b flex items-center gap-2 text-[12px]"
          style={{
            backgroundColor: 'var(--color-info-bg)',
            borderColor: 'var(--color-border-subtle)',
            color: 'var(--color-info)',
          }}
        >
          <AlertCircle size={13} strokeWidth={1.9} className="shrink-0" />
          <span>匹配结果已达安全上限（{MAX_REGEX_MATCHES} 条），仅高亮与展示前 {MAX_REGEX_MATCHES} 项。</span>
        </div>
      )}

      {/* Left Sub-bar (36px) */}
      <div
        className="shrink-0 h-[36px] px-3 border-b flex items-center justify-between gap-2 overflow-x-auto no-scrollbar"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
        }}
      >
        <div className="flex items-center gap-3 shrink-0">
          <span
            className="text-[12px] font-medium"
            style={{ color: 'var(--color-text-secondary)' }}
          >
            测试文本
          </span>
          <label
            className="inline-flex items-center gap-1.5 text-[11.5px] font-medium cursor-pointer select-none"
            title="在编辑器中实时双色高亮所有匹配区间"
          >
            <button
              type="button"
              role="switch"
              aria-checked={highlightEnabled}
              onClick={() => setHighlightEnabled((v) => !v)}
              className="w-7 h-4 rounded-full p-0.5 transition-colors flex items-center"
              style={{
                backgroundColor: highlightEnabled
                  ? 'var(--color-brand)'
                  : 'var(--color-border-default)',
              }}
            >
              <span
                className="w-3 h-3 rounded-full bg-white transition-transform shadow-xs"
                style={{ transform: highlightEnabled ? 'translateX(12px)' : 'translateX(0px)' }}
              />
            </button>
            <span style={{ color: 'var(--color-text-secondary)' }}>实时高亮</span>
          </label>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {matchCount > 0 && (
            <button
              type="button"
              onClick={() =>
                handleCopy(
                  extractMatches(evalResult.matches, { format: 'lines' }),
                  `已复制 ${matchCount} 条匹配文本`,
                  'quick-matches',
                )
              }
              className="btn-ghost-action h-[26px] px-2 rounded-[5px] text-[12px] font-medium inline-flex items-center gap-1 shrink-0"
              title="按行复制全部匹配内容"
            >
              {copiedKey === 'quick-matches' ? (
                <Check size={12} strokeWidth={2} style={{ color: 'var(--color-success)' }} />
              ) : (
                <Copy size={12} strokeWidth={1.8} />
              )}
              <span>复制全部匹配</span>
            </button>
          )}
        </div>
      </div>

      {/* Left CodeMirror Live-Highlight Body */}
      <div className="flex-1 min-h-0 relative overflow-hidden">
        <RegexTextEditor
          value={testText}
          onChange={(next) => {
            setTestText(next);
            setActiveMatchIndex(null);
          }}
          matches={evalResult.matches}
          activeMatchIndex={activeMatchIndex}
          highlightEnabled={highlightEnabled}
          scrollTarget={scrollTarget}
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
            <span className="text-[13px] font-medium">松开即可导入文本文件进行正则测试</span>
          </div>
        )}
      </div>

      {/* Left Footer (32px) */}
      <div
        className="shrink-0 h-[32px] px-3.5 border-t flex items-center justify-between gap-2 text-[12px] tabular-nums-only"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-muted)',
        }}
      >
        <div className="flex items-center gap-3 min-w-0 truncate">
          <span>
            行 {cursorPos.line}, 列 {cursorPos.col}
          </span>
          <span>{lineCount} 行</span>
          <span className="hidden sm:inline">{formatBytes(byteSize)}</span>
        </div>
        <span className="shrink-0">
          {evalResult.status === 'ready'
            ? `${evalResult.durationMs.toFixed(1)} ms · ECMAScript`
            : '纯本地正则引擎'}
        </span>
      </div>
    </div>
  );

  /* ========================================================================
   * RIGHT PANE — 5-Tab Workspace (Matches / Replace / Presets / Code / Cheat)
   * ======================================================================== */
  const rightTabs: Array<{
    id: RightTab;
    label: string;
    icon: typeof ListChecks;
    badge?: string;
  }> = [
    {
      id: 'matches',
      label: '匹配明细',
      icon: ListChecks,
      badge: matchCount > 0 ? `${matchCount}${evalResult.truncated ? '+' : ''}` : undefined,
    },
    { id: 'replace', label: '文本替换', icon: Replace },
    { id: 'presets', label: '常用正则', icon: BookMarked },
    { id: 'code', label: '生成代码', icon: Code2 },
    { id: 'cheatsheet', label: '语法速查', icon: BookOpen },
  ];

  const replaceTokenChips = [
    { token: '$&', title: '完整匹配文本' },
    { token: '$1', title: '第 1 捕获组' },
    { token: '$2', title: '第 2 捕获组' },
    ...namedGroups.slice(0, 4).map((g) => ({
      token: `$<${g.name}>`,
      title: `命名捕获组 ${g.name}`,
    })),
    { token: '\\n', title: '换行符' },
    { token: '\\t', title: '制表符' },
    { token: '$$', title: '字面量 $' },
  ];

  const rightPane = (
    <div className="h-full w-full flex flex-col min-h-0">
      {/* Right Header (44px) — Tab Switcher + Fullscreen */}
      <div
        className="shrink-0 h-[44px] px-3 border-b flex items-center justify-between gap-2"
        style={{
          backgroundColor: 'var(--color-bg-surface)',
          borderColor: 'var(--color-border-subtle)',
        }}
      >
        <div
          className="inline-flex items-center p-0.5 rounded-[7px] overflow-x-auto no-scrollbar max-w-full"
          style={{ backgroundColor: 'var(--color-bg-control)' }}
          role="tablist"
          aria-label="正则分析面板"
        >
          {rightTabs.map((tab) => {
            const Icon = tab.icon;
            const active = rightTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setRightTab(tab.id)}
                className="h-[26px] px-2.5 rounded-[5px] text-[12px] font-medium inline-flex items-center gap-1.5 transition-all shrink-0 whitespace-nowrap"
                style={{
                  backgroundColor: active ? 'var(--color-bg-surface)' : 'transparent',
                  color: active ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                  boxShadow: active ? 'var(--shadow-sm)' : 'none',
                }}
              >
                <Icon
                  size={13}
                  strokeWidth={1.85}
                  style={{ color: active ? 'var(--color-brand)' : 'currentColor' }}
                />
                <span>{tab.label}</span>
                {tab.badge && (
                  <span
                    className="text-[10.5px] px-1.5 py-0 rounded-full tabular-nums-only font-semibold"
                    style={{
                      backgroundColor: active
                        ? 'var(--color-brand-subtle)'
                        : 'var(--color-bg-surface)',
                      color: active ? 'var(--color-brand)' : 'var(--color-text-muted)',
                    }}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setRightFullscreen((f) => !f)}
          title={rightFullscreen ? '退出全屏' : '最大化右侧面板'}
          aria-label={rightFullscreen ? '退出全屏' : '最大化右侧面板'}
          className="btn-surface hidden lg:inline-flex w-7 h-7 rounded-[6px] items-center justify-center shrink-0"
        >
          {rightFullscreen ? (
            <Minimize2 size={14} strokeWidth={1.8} />
          ) : (
            <Maximize2 size={14} strokeWidth={1.8} />
          )}
        </button>
      </div>

      {/* ====================================================================
       * TAB 1: MATCH DETAILS
       * ==================================================================== */}
      {rightTab === 'matches' && (
        <>
          {/* Extract Action Sub-bar (36px) */}
          <div
            className="shrink-0 h-[36px] px-3 border-b flex items-center justify-between gap-2 overflow-x-auto no-scrollbar"
            style={{
              backgroundColor: 'var(--color-bg-subtle)',
              borderColor: 'var(--color-border-subtle)',
            }}
          >
            <div className="flex items-center gap-2 shrink-0 text-[12px]">
              <select
                value={effectiveGroupIndex}
                onChange={(e) => setExtractGroupIndex(Number(e.target.value))}
                aria-label="选择提取目标"
                className="h-[24px] px-1.5 rounded-[5px] border text-[11.5px] outline-none"
                style={{
                  backgroundColor: 'var(--color-bg-surface)',
                  borderColor: 'var(--color-border-default)',
                  color: 'var(--color-text-primary)',
                }}
              >
                <option value={0}>完整匹配 ($&amp;)</option>
                {Array.from({ length: maxGroupCount }, (_, i) => {
                  const idx = i + 1;
                  const named = namedGroups.find((g) => g.index === idx);
                  return (
                    <option key={idx} value={idx}>
                      {named ? `$${idx} (${named.name})` : `分组 $${idx}`}
                    </option>
                  );
                })}
              </select>

              <select
                value={extractFormat}
                onChange={(e) => setExtractFormat(e.target.value as ExtractFormat)}
                aria-label="选择提取格式"
                className="h-[24px] px-1.5 rounded-[5px] border text-[11.5px] outline-none"
                style={{
                  backgroundColor: 'var(--color-bg-surface)',
                  borderColor: 'var(--color-border-default)',
                  color: 'var(--color-text-primary)',
                }}
              >
                <option value="lines">逐行文本</option>
                <option value="comma">逗号分隔</option>
                <option value="json">JSON 数组</option>
              </select>

              <label className="inline-flex items-center gap-1 cursor-pointer select-none text-[11.5px]">
                <input
                  type="checkbox"
                  checked={extractUnique}
                  onChange={(e) => setExtractUnique(e.target.checked)}
                  className="accent-[var(--color-brand)]"
                />
                <span style={{ color: 'var(--color-text-secondary)' }}>去重</span>
              </label>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => handleCopy(extractedOutput, '已复制提取结果', 'extract')}
                disabled={matchCount === 0}
                className="btn-primary h-[24px] px-2.5 rounded-[5px] text-[11.5px] font-medium inline-flex items-center gap-1 disabled:opacity-40"
              >
                {copiedKey === 'extract' ? (
                  <Check size={12} strokeWidth={2} />
                ) : (
                  <Copy size={12} strokeWidth={1.85} />
                )}
                <span>复制提取</span>
              </button>
              <button
                type="button"
                onClick={handleExportMatches}
                disabled={matchCount === 0}
                title="导出提取结果"
                aria-label="导出提取结果"
                className="btn-surface h-[24px] w-[24px] rounded-[5px] inline-flex items-center justify-center disabled:opacity-40"
              >
                <Download size={12} strokeWidth={1.8} />
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-auto">
            {evalResult.status === 'empty_pattern' ? (
              <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center">
                <div
                  className="w-11 h-11 rounded-[10px] flex items-center justify-center mb-3"
                  style={{
                    backgroundColor: 'var(--color-brand-subtle)',
                    color: 'var(--color-brand)',
                  }}
                >
                  <Search size={20} strokeWidth={1.8} />
                </div>
                <p
                  className="text-[14px] font-semibold m-0"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  输入正则表达式开始实时测试
                </p>
                <p
                  className="text-[12px] mt-1.5 mb-4 max-w-[340px] leading-relaxed"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  支持双色原地高亮、编号与命名捕获组拆解、正则替换预览、常用预设库及 6 语言代码生成。
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleLoadSample}
                    className="btn-primary h-8 px-3.5 rounded-[7px] text-[12.5px] font-medium inline-flex items-center gap-1.5"
                  >
                    <Sparkles size={13} strokeWidth={1.8} />
                    加载示例
                  </button>
                  <button
                    type="button"
                    onClick={() => setRightTab('presets')}
                    className="btn-surface h-8 px-3.5 rounded-[7px] text-[12.5px] font-medium inline-flex items-center gap-1.5"
                  >
                    <BookMarked size={13} strokeWidth={1.8} />
                    浏览常用正则
                  </button>
                </div>
              </div>
            ) : hasSyntaxError ? (
              <div className="p-4">
                <div
                  className="rounded-[8px] border p-4"
                  style={{
                    backgroundColor: 'var(--color-error-bg)',
                    borderColor: 'var(--color-error-border)',
                  }}
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle
                      size={16}
                      strokeWidth={1.9}
                      className="shrink-0 mt-0.5"
                      style={{ color: 'var(--color-error)' }}
                    />
                    <div className="min-w-0">
                      <h3
                        className="text-[13px] font-semibold m-0"
                        style={{ color: 'var(--color-error)' }}
                      >
                        正则表达式语法错误
                      </h3>
                      <p
                        className="font-mono-code text-[12px] mt-1.5 mb-2 break-all"
                        style={{ color: 'var(--color-text-primary)' }}
                      >
                        {evalResult.error}
                      </p>
                      <p
                        className="text-[11.5px] m-0 leading-relaxed"
                        style={{ color: 'var(--color-text-secondary)' }}
                      >
                        常见原因：圆括号/方括号未成对闭合、量词位置非法、或开启 Unicode（u）模式时包含多余反斜杠转义。
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : matchCount === 0 ? (
              <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center">
                <p
                  className="text-[13.5px] font-medium m-0"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  未在测试文本中匹配到任何结果
                </p>
                <p
                  className="text-[12px] mt-1.5 max-w-[340px]"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  可以检查大小写修饰符（i）、多行模式（m）或点击「常用正则」切换参考表达式。
                </p>
              </div>
            ) : (
              <div className="p-3 flex flex-col gap-2">
                {displayedMatches.map((m) => {
                  const isActive = activeMatchIndex === m.matchIndex;
                  const stripeColor =
                    m.matchIndex % 2 === 0
                      ? 'var(--regex-match-border-1)'
                      : 'var(--regex-match-border-2)';
                  return (
                    <div
                      key={`${m.matchIndex}-${m.start}-${m.end}`}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleSelectMatch(m.matchIndex, m.start, m.end)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectMatch(m.matchIndex, m.start, m.end);
                        }
                      }}
                      className="rounded-[8px] border p-2.5 transition-colors cursor-pointer"
                      style={{
                        backgroundColor: isActive
                          ? 'var(--color-brand-subtle)'
                          : 'var(--color-bg-surface)',
                        borderColor: isActive
                          ? 'var(--color-brand-border)'
                          : 'var(--color-border-subtle)',
                      }}
                    >
                      {/* Match Card Header */}
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2 min-w-0 flex-wrap">
                          <span
                            className="inline-flex items-center gap-1 text-[11px] font-mono-code font-semibold px-1.5 py-0.5 rounded-[4px] tabular-nums-only"
                            style={{
                              backgroundColor: 'var(--color-bg-subtle)',
                              color: 'var(--color-text-primary)',
                            }}
                          >
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: stripeColor }}
                            />
                            #{m.matchIndex + 1}
                          </span>
                          <span
                            className="text-[11px] font-mono-code tabular-nums-only"
                            style={{ color: 'var(--color-text-muted)' }}
                          >
                            位置 [{m.start}, {m.end}) · 行 {m.line}:{m.col}
                          </span>
                          {m.isZeroLength && (
                            <span
                              className="text-[10.5px] px-1.5 py-0.5 rounded-[4px] font-medium"
                              style={{
                                backgroundColor: 'var(--color-info-bg)',
                                color: 'var(--color-info)',
                              }}
                            >
                              零宽匹配
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCopy(m.text, `已复制匹配 #${m.matchIndex + 1}`);
                          }}
                          className="btn-ghost-action h-6 px-1.5 rounded-[5px] text-[11px] inline-flex items-center gap-1 shrink-0"
                          title="复制本条匹配文本"
                          aria-label={`复制匹配 #${m.matchIndex + 1}`}
                        >
                          <Copy size={11} strokeWidth={1.8} />
                          <span>复制</span>
                        </button>
                      </div>

                      {/* Matched Value */}
                      <pre
                        className="m-0 font-mono-code text-[12.5px] leading-relaxed px-2.5 py-1.5 rounded-[6px] border whitespace-pre-wrap break-all"
                        style={{
                          backgroundColor: 'var(--color-bg-subtle)',
                          borderColor: 'var(--color-border-subtle)',
                          color: m.isZeroLength
                            ? 'var(--color-text-muted)'
                            : 'var(--color-text-primary)',
                          fontStyle: m.isZeroLength ? 'italic' : 'normal',
                        }}
                      >
                        {m.isZeroLength ? '(空字符串 / 零宽位置)' : m.text}
                      </pre>

                      {/* Capture Groups */}
                      {m.groups.length > 0 && (
                        <div
                          className="mt-2 pt-2 border-t flex flex-col gap-1"
                          style={{ borderColor: 'var(--color-border-subtle)' }}
                        >
                          {m.groups.map((g) => (
                            <div
                              key={g.index}
                              className="flex items-start justify-between gap-2 text-[12px] py-0.5"
                            >
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span
                                  className="font-mono-code text-[11px] px-1.5 py-0.5 rounded-[4px] font-medium tabular-nums-only"
                                  style={{
                                    backgroundColor: 'var(--color-bg-control)',
                                    color: 'var(--color-text-secondary)',
                                  }}
                                >
                                  ${g.index}
                                </span>
                                {g.name && (
                                  <span
                                    className="font-mono-code text-[11px] px-1.5 py-0.5 rounded-[4px] font-medium"
                                    style={{
                                      backgroundColor: 'var(--color-brand-subtle)',
                                      color: 'var(--color-brand)',
                                    }}
                                  >
                                    {g.name}
                                  </span>
                                )}
                              </div>
                              <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
                                <code
                                  className="font-mono-code text-[12px] break-all"
                                  style={{
                                    color:
                                      g.value === undefined
                                        ? 'var(--color-text-muted)'
                                        : 'var(--color-text-primary)',
                                    fontStyle: g.value === undefined ? 'italic' : 'normal',
                                  }}
                                >
                                  {g.value === undefined
                                    ? 'undefined (未参与匹配)'
                                    : g.value === ''
                                      ? '"" (空串)'
                                      : g.value}
                                </code>
                                {g.value !== undefined && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleCopy(
                                        g.value ?? '',
                                        `已复制分组 ${g.name ?? `$${g.index}`}`,
                                      );
                                    }}
                                    className="btn-ghost-action w-6 h-6 rounded-[4px] inline-flex items-center justify-center shrink-0"
                                    title="复制该分组值"
                                    aria-label={`复制分组 ${g.name ?? g.index}`}
                                  >
                                    <Copy size={11} strokeWidth={1.8} />
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}

                {evalResult.matches.length > visibleMatchCount && (
                  <button
                    type="button"
                    onClick={() => setVisibleMatchCount((c) => c + 300)}
                    className="btn-surface h-8 rounded-[7px] text-[12px] font-medium mt-1"
                  >
                    加载更多（已显示 {visibleMatchCount} / {evalResult.matches.length}）
                  </button>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {/* ====================================================================
       * TAB 2: REPLACE PREVIEW
       * ==================================================================== */}
      {rightTab === 'replace' && (
        <>
          <div
            className="shrink-0 px-3 py-2.5 border-b flex flex-col gap-2"
            style={{
              backgroundColor: 'var(--color-bg-subtle)',
              borderColor: 'var(--color-border-subtle)',
            }}
          >
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <div
                className="flex-1 min-w-[180px] h-[32px] px-2.5 rounded-[7px] border flex items-center gap-1.5 transition-colors focus-within:border-[var(--color-brand)]"
                style={{
                  backgroundColor: 'var(--color-bg-surface)',
                  borderColor: 'var(--color-border-default)',
                }}
              >
                <span
                  className="text-[11.5px] font-medium shrink-0 select-none"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  替换为
                </span>
                <input
                  ref={replaceInputRef}
                  type="text"
                  value={replacement}
                  onChange={(e) => setReplacement(e.target.value)}
                  placeholder="输入替换模板，如 $1-$2 或 $<name>"
                  aria-label="正则替换模板"
                  spellCheck={false}
                  className="flex-1 min-w-0 bg-transparent border-0 outline-none font-mono-code text-[12.5px]"
                  style={{ color: 'var(--color-text-primary)' }}
                />
                {replacement && (
                  <button
                    type="button"
                    onClick={() => setReplacement('')}
                    aria-label="清空替换模板"
                    title="清空替换模板"
                    className="shrink-0 p-0.5 rounded-[4px] hover:bg-[var(--color-bg-hover)]"
                    style={{ color: 'var(--color-text-muted)' }}
                  >
                    <X size={12} strokeWidth={2} />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleCopy(replaceResult.output, '已复制替换结果', 'replace')}
                  disabled={replaceResult.status !== 'ready'}
                  className="btn-primary h-[30px] px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1 disabled:opacity-40"
                >
                  {copiedKey === 'replace' ? (
                    <Check size={13} strokeWidth={2} />
                  ) : (
                    <Copy size={13} strokeWidth={1.85} />
                  )}
                  <span>复制</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (replaceResult.status !== 'ready') return;
                    setTestText(replaceResult.output);
                    pushToast('success', '已将替换结果回填至左侧测试文本');
                  }}
                  disabled={replaceResult.status !== 'ready'}
                  title="将替换结果覆盖回左侧测试文本"
                  aria-label="回填到左侧测试文本"
                  className="btn-surface h-[30px] px-2 rounded-[6px] text-[12px] inline-flex items-center gap-1 disabled:opacity-40"
                >
                  <ArrowLeftToLine size={13} strokeWidth={1.8} />
                  <span className="hidden sm:inline">回填</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportReplaced}
                  disabled={replaceResult.status !== 'ready'}
                  title="导出替换结果 .txt"
                  aria-label="导出替换结果"
                  className="btn-surface h-[30px] w-[30px] rounded-[6px] inline-flex items-center justify-center disabled:opacity-40"
                >
                  <Download size={13} strokeWidth={1.8} />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1 flex-wrap">
                {replaceTokenChips.map((chip) => (
                  <button
                    key={chip.token}
                    type="button"
                    onClick={() =>
                      insertIntoInput(
                        replaceInputRef.current,
                        replacement,
                        setReplacement,
                        chip.token,
                      )
                    }
                    title={`点击插入：${chip.title}`}
                    className="h-[22px] px-1.5 rounded-[5px] border font-mono-code text-[11px] font-medium transition-colors hover:border-[var(--color-brand)]"
                    style={{
                      backgroundColor: 'var(--color-bg-surface)',
                      borderColor: 'var(--color-border-subtle)',
                      color: 'var(--color-text-secondary)',
                    }}
                  >
                    {chip.token}
                  </button>
                ))}
              </div>

              <label
                className="inline-flex items-center gap-1.5 text-[11.5px] cursor-pointer select-none shrink-0"
                title="将模板中的 \\n、\\t、\\r 解析为真实换行符与制表符"
              >
                <input
                  type="checkbox"
                  checked={interpretEscapes}
                  onChange={(e) => setInterpretEscapes(e.target.checked)}
                  className="accent-[var(--color-brand)]"
                />
                <span style={{ color: 'var(--color-text-secondary)' }}>解析 \n \t</span>
              </label>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-hidden">
            {replaceResult.status === 'syntax_error' ? (
              <div className="p-4 text-[12.5px]" style={{ color: 'var(--color-error)' }}>
                正则语法错误：{replaceResult.error}
              </div>
            ) : (
              <CodeEditor
                value={replaceResult.output}
                language="plain"
                readOnly={true}
                placeholder="替换结果将在此实时预览..."
              />
            )}
          </div>
        </>
      )}

      {/* ====================================================================
       * TAB 3: COMMON REGEX PRESETS
       * ==================================================================== */}
      {rightTab === 'presets' && (
        <>
          <div
            className="shrink-0 px-3 py-2 border-b flex flex-col gap-2"
            style={{
              backgroundColor: 'var(--color-bg-subtle)',
              borderColor: 'var(--color-border-subtle)',
            }}
          >
            <div
              className="h-[30px] px-2.5 rounded-[7px] border flex items-center gap-2 focus-within:border-[var(--color-brand)]"
              style={{
                backgroundColor: 'var(--color-bg-surface)',
                borderColor: 'var(--color-border-default)',
              }}
            >
              <Search size={13} strokeWidth={1.8} style={{ color: 'var(--color-text-muted)' }} />
              <input
                type="text"
                value={presetSearch}
                onChange={(e) => setPresetSearch(e.target.value)}
                placeholder="搜索常用正则（如 邮箱、手机号、IPv4、中文、密码）..."
                aria-label="搜索常用正则"
                className="flex-1 min-w-0 bg-transparent border-0 outline-none text-[12.5px]"
                style={{ color: 'var(--color-text-primary)' }}
              />
              {presetSearch && (
                <button
                  type="button"
                  onClick={() => setPresetSearch('')}
                  aria-label="清空搜索"
                  className="p-0.5 rounded-[4px] hover:bg-[var(--color-bg-hover)]"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  <X size={12} strokeWidth={2} />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {REGEX_PRESET_CATEGORIES.map((cat) => {
                const active = presetCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setPresetCategory(cat.id)}
                    className="h-[24px] px-2.5 rounded-full text-[11.5px] font-medium border transition-colors shrink-0"
                    style={{
                      backgroundColor: active
                        ? 'var(--color-brand-subtle)'
                        : 'var(--color-bg-surface)',
                      borderColor: active
                        ? 'var(--color-brand-border)'
                        : 'var(--color-border-subtle)',
                      color: active ? 'var(--color-brand)' : 'var(--color-text-secondary)',
                    }}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-auto p-3 flex flex-col gap-2">
            {filteredPresets.length === 0 ? (
              <div
                className="py-12 text-center text-[13px]"
                style={{ color: 'var(--color-text-muted)' }}
              >
                未找到匹配的常用正则，请尝试其他关键词。
              </div>
            ) : (
              filteredPresets.map((preset) => {
                const isCurrent = pattern === preset.pattern;
                const fStr = flagsToString(preset.flags);
                return (
                  <div
                    key={preset.id}
                    className="rounded-[8px] border p-3 transition-colors"
                    style={{
                      backgroundColor: isCurrent
                        ? 'var(--color-brand-subtle)'
                        : 'var(--color-bg-surface)',
                      borderColor: isCurrent
                        ? 'var(--color-brand-border)'
                        : 'var(--color-border-subtle)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <div className="min-w-0">
                        <div
                          className="text-[13px] font-semibold"
                          style={{ color: 'var(--color-text-primary)' }}
                        >
                          {preset.name}
                        </div>
                        <p
                          className="text-[11.5px] m-0 mt-0.5"
                          style={{ color: 'var(--color-text-muted)' }}
                        >
                          {preset.description}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleApplyPreset(preset, false)}
                          className="btn-surface h-6 px-2 rounded-[5px] text-[11px] font-medium"
                          title="仅填入正则表达式与修饰符"
                        >
                          填入正则
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApplyPreset(preset, true)}
                          className="btn-primary h-6 px-2 rounded-[5px] text-[11px] font-medium"
                          title="填入正则并载入配套测试样本"
                        >
                          载入测试
                        </button>
                      </div>
                    </div>

                    <div
                      className="mt-2 px-2.5 py-1.5 rounded-[6px] border font-mono-code text-[12px] break-all"
                      style={{
                        backgroundColor: 'var(--color-bg-subtle)',
                        borderColor: 'var(--color-border-subtle)',
                        color: 'var(--color-text-primary)',
                      }}
                    >
                      <span style={{ color: 'var(--color-text-muted)' }}>/</span>
                      {preset.pattern}
                      <span style={{ color: 'var(--color-text-muted)' }}>/</span>
                      <span style={{ color: 'var(--color-brand)' }}>{fStr}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}

      {/* ====================================================================
       * TAB 4: MULTI-LANGUAGE CODE GENERATOR
       * ==================================================================== */}
      {rightTab === 'code' && (
        <>
          <div
            className="shrink-0 px-3 py-2 border-b flex flex-wrap items-center justify-between gap-2"
            style={{
              backgroundColor: 'var(--color-bg-subtle)',
              borderColor: 'var(--color-border-subtle)',
            }}
          >
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {CODE_LANGUAGES.map((lang) => {
                const active = codeLang === lang.id;
                return (
                  <button
                    key={lang.id}
                    type="button"
                    onClick={() => setCodeLang(lang.id)}
                    className="h-[26px] px-2.5 rounded-[6px] text-[12px] font-medium border transition-colors shrink-0"
                    style={{
                      backgroundColor: active
                        ? 'var(--color-brand-subtle)'
                        : 'var(--color-bg-surface)',
                      borderColor: active
                        ? 'var(--color-brand-border)'
                        : 'var(--color-border-subtle)',
                      color: active ? 'var(--color-brand)' : 'var(--color-text-secondary)',
                    }}
                  >
                    {lang.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <div
                className="inline-flex items-center p-0.5 rounded-[6px]"
                style={{ backgroundColor: 'var(--color-bg-control)' }}
              >
                {(
                  [
                    { id: 'match', label: '匹配' },
                    { id: 'replace', label: '替换' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setCodeMode(m.id)}
                    className="h-[22px] px-2 rounded-[4px] text-[11.5px] font-medium transition-all"
                    style={{
                      backgroundColor:
                        codeMode === m.id ? 'var(--color-bg-surface)' : 'transparent',
                      color:
                        codeMode === m.id
                          ? 'var(--color-text-primary)'
                          : 'var(--color-text-secondary)',
                      boxShadow: codeMode === m.id ? 'var(--shadow-sm)' : 'none',
                    }}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    generatedCode,
                    `已复制 ${CODE_LANGUAGES.find((l) => l.id === codeLang)?.label} 代码`,
                    'codegen',
                  )
                }
                className="btn-primary h-[26px] px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1"
              >
                {copiedKey === 'codegen' ? (
                  <Check size={12} strokeWidth={2} />
                ) : (
                  <Copy size={12} strokeWidth={1.85} />
                )}
                <span>复制代码</span>
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-hidden">
            <CodeEditor value={generatedCode} language="plain" readOnly={true} />
          </div>
        </>
      )}

      {/* ====================================================================
       * TAB 5: INTERACTIVE SYNTAX CHEATSHEET
       * ==================================================================== */}
      {rightTab === 'cheatsheet' && (
        <>
          <div
            className="shrink-0 h-[36px] px-3 border-b flex items-center justify-between text-[12px]"
            style={{
              backgroundColor: 'var(--color-bg-subtle)',
              borderColor: 'var(--color-border-subtle)',
              color: 'var(--color-text-muted)',
            }}
          >
            <span className="truncate">点击任意语法卡片，即可直接插入到正则表达式光标处</span>
          </div>

          <div className="flex-1 min-h-0 overflow-auto p-3 flex flex-col gap-4">
            {REGEX_CHEATSHEET.map((group) => (
              <section key={group.id} className="flex flex-col gap-2">
                <h3
                  className="text-[12px] font-semibold m-0 px-0.5"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {group.title}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {group.items.map((item) => (
                    <button
                      key={`${group.id}-${item.token}`}
                      type="button"
                      onClick={() => handleInsertSyntax(group.id, item.insertText)}
                      className="text-left px-2.5 py-2 rounded-[7px] border transition-colors hover:border-[var(--color-brand)] flex flex-col gap-0.5"
                      style={{
                        backgroundColor: 'var(--color-bg-surface)',
                        borderColor: 'var(--color-border-subtle)',
                      }}
                    >
                      <code
                        className="font-mono-code text-[12.5px] font-semibold"
                        style={{ color: 'var(--color-brand)' }}
                      >
                        {item.token}
                      </code>
                      <span
                        className="text-[11.5px] leading-snug"
                        style={{ color: 'var(--color-text-secondary)' }}
                      >
                        {item.desc}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
      )}

      {/* Right Footer (32px) */}
      <div
        className="shrink-0 h-[32px] px-3.5 border-t flex items-center justify-between gap-2 text-[12px] tabular-nums-only"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-muted)',
        }}
      >
        {rightTab === 'matches' && (
          <>
            <span className="truncate">点击匹配卡片可在左侧高亮并定位</span>
            <span className="shrink-0">
              {matchCount} 匹配 · {maxGroupCount} 捕获组
            </span>
          </>
        )}
        {rightTab === 'replace' && (
          <>
            <span className="truncate">支持 $&amp; · $1 · $&lt;name&gt; · $$</span>
            <span className="shrink-0">
              {testText.length} → {replaceResult.output.length} 字符
            </span>
          </>
        )}
        {rightTab === 'presets' && (
          <>
            <span className="truncate">共收录 {REGEX_PRESETS.length} 条高频开发正则</span>
            <span className="shrink-0">当前筛选 {filteredPresets.length} 条</span>
          </>
        )}
        {rightTab === 'code' && (
          <>
            <span className="truncate">自动适配语言转义与修饰符语法</span>
            <span className="shrink-0">
              {CODE_LANGUAGES.find((l) => l.id === codeLang)?.label} ·{' '}
              {codeMode === 'match' ? '匹配提取' : '查找替换'}
            </span>
          </>
        )}
        {rightTab === 'cheatsheet' && (
          <>
            <span className="truncate">ECMAScript 2022+ 正则语法速查</span>
            <span className="shrink-0">点击快捷插入</span>
          </>
        )}
      </div>
    </div>
  );

  return (
    <SplitPane
      left={leftPane}
      right={rightPane}
      leftLabel="正则与文本"
      rightLabel={matchCount > 0 ? `结果 (${matchCount})` : '分析结果'}
      ratio={splitRatio}
      onRatioChange={setSplitRatio}
      rightFullscreen={rightFullscreen}
    />
  );
}
