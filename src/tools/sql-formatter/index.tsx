import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Copy,
  Download,
  Maximize2,
  Minimize2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { SplitPane } from '@/components/SplitPane';
import { CodeEditor } from '@/components/CodeEditor';
import { useAppStore } from '@/core/store/useAppStore';
import { copyToClipboard, downloadTextFile } from '@/core/utils/io';
import {
  formatSqlQuery,
  minifySqlQuery,
  SAMPLE_SQL,
  type SqlDialect,
  type SqlKeywordCase,
} from './engine/sql';

export default function SqlFormatterPage() {
  const splitRatio = useAppStore((s) => s.splitRatio);
  const setSplitRatio = useAppStore((s) => s.setSplitRatio);
  const pushToast = useAppStore((s) => s.pushToast);

  const [input, setInput] = useState<string>('');
  const [dialect, setDialect] = useState<SqlDialect>('mysql');
  const [keywordCase, setKeywordCase] = useState<SqlKeywordCase>('upper');
  const [tabWidth, setTabWidth] = useState<2 | 4>(2);
  const [minifiedMode, setMinifiedMode] = useState<boolean>(false);
  const [rightFullscreen, setRightFullscreen] = useState<boolean>(false);

  const result = useMemo(() => {
    if (!input.trim()) return { ok: true, output: '' };
    if (minifiedMode) return { ok: true, output: minifySqlQuery(input) };
    return formatSqlQuery(input, { dialect, keywordCase, tabWidth });
  }, [input, dialect, keywordCase, tabWidth, minifiedMode]);

  const handleCopy = async () => {
    if (!result.ok || !result.output) {
      pushToast('warning', '当前没有可复制的 SQL');
      return;
    }
    const ok = await copyToClipboard(result.output);
    if (ok) pushToast('success', '已复制格式化 SQL');
  };

  const leftPane = (
    <div className="h-full w-full flex flex-col min-h-0">
      <div
        className="shrink-0 h-[44px] px-3.5 border-b flex items-center justify-between gap-2"
        style={{
          backgroundColor: 'var(--color-bg-surface)',
          borderColor: 'var(--color-border-subtle)',
        }}
      >
        <span className="text-[13px] font-semibold" style={{ color: 'var(--color-text-primary)' }}>
          原始 SQL 语句
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setInput(SAMPLE_SQL)}
            className="btn-surface h-7 px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1"
          >
            <Sparkles size={13} strokeWidth={1.8} style={{ color: 'var(--color-brand)' }} />
            <span>示例</span>
          </button>
          <button
            type="button"
            onClick={() => setInput('')}
            disabled={!input}
            aria-label="清空 SQL"
            title="清空 SQL"
            className="btn-ghost-action h-7 px-2 rounded-[6px] text-[12px] disabled:opacity-40"
          >
            <Trash2 size={13} strokeWidth={1.8} />
          </button>
        </div>
      </div>

      <div
        className="shrink-0 h-[36px] px-3.5 border-b flex items-center gap-2 overflow-x-auto no-scrollbar text-[12px]"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-secondary)',
        }}
      >
        <select
          aria-label="SQL 方言"
          value={dialect}
          onChange={(e) => setDialect(e.target.value as SqlDialect)}
          className="h-[24px] px-2 rounded-[5px] border text-[11.5px] font-medium outline-none"
          style={{
            backgroundColor: 'var(--color-bg-surface)',
            borderColor: 'var(--color-border-subtle)',
            color: 'var(--color-text-primary)',
          }}
        >
          <option value="mysql">MySQL</option>
          <option value="postgresql">PostgreSQL</option>
          <option value="sqlite">SQLite</option>
          <option value="sql">Standard SQL</option>
          <option value="tsql">SQL Server (T-SQL)</option>
        </select>

        <select
          aria-label="关键字大小写"
          value={keywordCase}
          onChange={(e) => setKeywordCase(e.target.value as SqlKeywordCase)}
          className="h-[24px] px-2 rounded-[5px] border text-[11.5px] font-medium outline-none"
          style={{
            backgroundColor: 'var(--color-bg-surface)',
            borderColor: 'var(--color-border-subtle)',
            color: 'var(--color-text-primary)',
          }}
        >
          <option value="upper">关键字大写 (SELECT)</option>
          <option value="lower">关键字小写 (select)</option>
          <option value="preserve">保持原样</option>
        </select>

        <select
          aria-label="缩进空格"
          value={tabWidth}
          onChange={(e) => setTabWidth(Number(e.target.value) as 2 | 4)}
          className="h-[24px] px-2 rounded-[5px] border text-[11.5px] font-medium outline-none"
          style={{
            backgroundColor: 'var(--color-bg-surface)',
            borderColor: 'var(--color-border-subtle)',
            color: 'var(--color-text-primary)',
          }}
        >
          <option value={2}>2 空格</option>
          <option value={4}>4 空格</option>
        </select>
      </div>

      <div className="flex-1 min-h-0 overflow-hidden">
        <CodeEditor
          value={input}
          onChange={setInput}
          language="plain"
          placeholder="在此粘贴 SQL 查询语句（支持 SELECT / INSERT / UPDATE / CREATE TABLE 等）..."
        />
      </div>

      <div
        className="shrink-0 h-[32px] px-3.5 border-t flex items-center justify-between text-[12px]"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-muted)',
        }}
      >
        <span>支持 MySQL / PostgreSQL / SQLite / T-SQL</span>
        <span>{input.length} 字符</span>
      </div>
    </div>
  );

  const rightPane = (
    <div className="h-full w-full flex flex-col min-h-0">
      <div
        className="shrink-0 h-[44px] px-3.5 border-b flex items-center justify-between gap-2"
        style={{
          backgroundColor: 'var(--color-bg-surface)',
          borderColor: 'var(--color-border-subtle)',
        }}
      >
        <div
          className="inline-flex items-center p-0.5 rounded-[7px]"
          style={{ backgroundColor: 'var(--color-bg-control)' }}
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!minifiedMode}
            onClick={() => setMinifiedMode(false)}
            className="h-[26px] px-2.5 rounded-[5px] text-[12px] font-medium transition-all"
            style={{
              backgroundColor: !minifiedMode ? 'var(--color-bg-surface)' : 'transparent',
              color: !minifiedMode ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
              boxShadow: !minifiedMode ? 'var(--shadow-sm)' : 'none',
            }}
          >
            格式化美化
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={minifiedMode}
            onClick={() => setMinifiedMode(true)}
            className="h-[26px] px-2.5 rounded-[5px] text-[12px] font-medium transition-all"
            style={{
              backgroundColor: minifiedMode ? 'var(--color-bg-surface)' : 'transparent',
              color: minifiedMode ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
              boxShadow: minifiedMode ? 'var(--shadow-sm)' : 'none',
            }}
          >
            单行压缩
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="btn-primary h-7 px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1"
          >
            <Copy size={13} strokeWidth={1.85} />
            <span>复制</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (!result.ok || !result.output) return;
              downloadTextFile(result.output, 'formatted.sql', 'text/plain;charset=utf-8');
              pushToast('success', '已下载 formatted.sql');
            }}
            title="下载 .sql"
            aria-label="下载 SQL 文件"
            className="btn-surface w-7 h-7 rounded-[6px] inline-flex items-center justify-center"
          >
            <Download size={14} strokeWidth={1.8} />
          </button>
          <button
            type="button"
            onClick={() => setRightFullscreen((f) => !f)}
            title={rightFullscreen ? '退出全屏' : '全屏查看'}
            aria-label={rightFullscreen ? '退出全屏' : '全屏查看'}
            className="btn-surface hidden lg:inline-flex w-7 h-7 rounded-[6px] items-center justify-center"
          >
            {rightFullscreen ? <Minimize2 size={14} strokeWidth={1.8} /> : <Maximize2 size={14} strokeWidth={1.8} />}
          </button>
        </div>
      </div>

      <div
        className="shrink-0 h-[36px] px-3.5 border-b flex items-center justify-between text-[11.5px]"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-muted)',
        }}
      >
        <span>方言：{dialect.toUpperCase()}</span>
        <span>纯本地格式化</span>
      </div>

      <div className="flex-1 min-h-0 overflow-hidden">
        {!result.ok ? (
          <div className="p-4">
            <div
              className="rounded-[8px] border p-4 flex items-start gap-2.5"
              style={{
                backgroundColor: 'var(--color-error-bg)',
                borderColor: 'var(--color-error-border)',
              }}
            >
              <AlertCircle size={18} strokeWidth={1.8} className="shrink-0 mt-0.5" style={{ color: 'var(--color-error)' }} />
              <div className="text-[12.5px]" style={{ color: 'var(--color-error)' }}>
                {result.error}
              </div>
            </div>
          </div>
        ) : (
          <CodeEditor
            value={result.output}
            readOnly={true}
            language="plain"
            placeholder="格式化后的 SQL 将实时显示在此..."
          />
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
        <span>{result.output ? `${result.output.split('\n').length} 行` : '就绪'}</span>
        <span>{result.output.length} 字符</span>
      </div>
    </div>
  );

  return (
    <SplitPane
      left={leftPane}
      right={rightPane}
      leftLabel="原始 SQL"
      rightLabel="美化结果"
      ratio={splitRatio}
      onRatioChange={setSplitRatio}
      rightFullscreen={rightFullscreen}
    />
  );
}
