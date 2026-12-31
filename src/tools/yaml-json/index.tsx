import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  Copy,
  Download,
  Maximize2,
  Minimize2,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { SplitPane } from '@/components/SplitPane';
import { CodeEditor } from '@/components/CodeEditor';
import { useAppStore } from '@/core/store/useAppStore';
import { copyToClipboard, downloadTextFile, formatBytes } from '@/core/utils/io';
import {
  convertYamlJson,
  SAMPLE_YAML,
  type YamlDirection,
} from './engine/yamlConvert';

export default function YamlJsonPage() {
  const splitRatio = useAppStore((s) => s.splitRatio);
  const setSplitRatio = useAppStore((s) => s.setSplitRatio);
  const pushToast = useAppStore((s) => s.pushToast);

  const [direction, setDirection] = useState<YamlDirection>('yaml-to-json');
  const [input, setInput] = useState<string>('');
  const [indent, setIndent] = useState<2 | 4>(2);
  const [sortKeys, setSortKeys] = useState<boolean>(false);
  const [rightFullscreen, setRightFullscreen] = useState<boolean>(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const result = useMemo(
    () => convertYamlJson(input, { direction, indent, sortKeys }),
    [input, direction, indent, sortKeys],
  );

  const handleSwap = () => {
    const nextDir: YamlDirection = direction === 'yaml-to-json' ? 'json-to-yaml' : 'yaml-to-json';
    setDirection(nextDir);
    if (result.ok && result.output) {
      setInput(result.output);
    }
    pushToast('info', nextDir === 'yaml-to-json' ? '已切换为 YAML → JSON' : '已切换为 JSON → YAML');
  };

  const handleCopy = async () => {
    if (!result.ok || !result.output) {
      pushToast('warning', '当前没有可复制的结果');
      return;
    }
    const ok = await copyToClipboard(result.output);
    if (ok) pushToast('success', '已复制转换结果');
  };

  const handleUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      if (file.name.endsWith('.json')) setDirection('json-to-yaml');
      else if (file.name.endsWith('.yaml') || file.name.endsWith('.yml')) setDirection('yaml-to-json');
      setInput(text);
      pushToast('success', `已导入 ${file.name}`);
    };
    reader.readAsText(file);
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
        <div
          className="inline-flex items-center p-0.5 rounded-[7px]"
          style={{ backgroundColor: 'var(--color-bg-control)' }}
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={direction === 'yaml-to-json'}
            onClick={() => setDirection('yaml-to-json')}
            className="h-[26px] px-2 sm:px-2.5 rounded-[5px] text-[11.5px] sm:text-[12px] font-medium whitespace-nowrap transition-all"
            style={{
              backgroundColor: direction === 'yaml-to-json' ? 'var(--color-bg-surface)' : 'transparent',
              color:
                direction === 'yaml-to-json' ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
              boxShadow: direction === 'yaml-to-json' ? 'var(--shadow-sm)' : 'none',
            }}
          >
            YAML → JSON
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={direction === 'json-to-yaml'}
            onClick={() => setDirection('json-to-yaml')}
            className="h-[26px] px-2 sm:px-2.5 rounded-[5px] text-[11.5px] sm:text-[12px] font-medium whitespace-nowrap transition-all"
            style={{
              backgroundColor: direction === 'json-to-yaml' ? 'var(--color-bg-surface)' : 'transparent',
              color:
                direction === 'json-to-yaml' ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
              boxShadow: direction === 'json-to-yaml' ? 'var(--shadow-sm)' : 'none',
            }}
          >
            JSON → YAML
          </button>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <input
            ref={fileRef}
            type="file"
            accept=".yaml,.yml,.json,.txt"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleUpload(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => {
              setDirection('yaml-to-json');
              setInput(SAMPLE_YAML);
            }}
            className="btn-surface h-7 px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1"
          >
            <Sparkles size={13} strokeWidth={1.8} style={{ color: 'var(--color-brand)' }} />
            <span>示例</span>
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="btn-ghost-action h-7 px-2 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1"
          >
            <Upload size={13} strokeWidth={1.8} />
            <span className="hidden sm:inline">导入</span>
          </button>
          <button
            type="button"
            onClick={() => setInput('')}
            disabled={!input}
            aria-label="清空输入"
            title="清空输入"
            className="btn-ghost-action h-7 px-2 rounded-[6px] text-[12px] disabled:opacity-40"
          >
            <Trash2 size={13} strokeWidth={1.8} />
          </button>
        </div>
      </div>

      <div
        className="shrink-0 h-[36px] px-3.5 border-b flex items-center justify-between text-[12px]"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-secondary)',
        }}
      >
        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={sortKeys}
              onChange={(e) => setSortKeys(e.target.checked)}
              className="accent-[var(--color-brand)]"
            />
            <span>按键名排序</span>
          </label>
        </div>
        <select
          aria-label="缩进空格"
          value={indent}
          onChange={(e) => setIndent(Number(e.target.value) as 2 | 4)}
          className="h-[24px] px-1.5 rounded-[5px] border text-[11px] font-medium outline-none"
          style={{
            backgroundColor: 'var(--color-bg-surface)',
            borderColor: 'var(--color-border-subtle)',
            color: 'var(--color-text-secondary)',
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
          language={direction === 'json-to-yaml' ? 'json' : 'plain'}
          placeholder={
            direction === 'yaml-to-json'
              ? '在此输入或粘贴 YAML 配置...'
              : '在此输入或粘贴 JSON 数据...'
          }
        />
      </div>

      <div
        className="shrink-0 h-[32px] px-3.5 border-t flex items-center justify-between text-[12px] tabular-nums-only"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-muted)',
        }}
      >
        <span>{formatBytes(new Blob([input]).size)}</span>
        <span>{direction === 'yaml-to-json' ? 'YAML 1.2 输入' : 'JSON 输入'}</span>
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
        <span className="text-[13px] font-semibold" style={{ color: 'var(--color-text-primary)' }}>
          {direction === 'yaml-to-json' ? 'JSON 输出' : 'YAML 输出'}
        </span>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleSwap}
            className="btn-surface h-7 px-2 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1"
            title="交换转换方向"
          >
            <ArrowLeftRight size={13} strokeWidth={1.8} />
            <span className="hidden sm:inline">反转</span>
          </button>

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
              const ext = direction === 'yaml-to-json' ? 'json' : 'yaml';
              downloadTextFile(result.output, `converted.${ext}`, 'text/plain;charset=utf-8');
              pushToast('success', `已下载 converted.${ext}`);
            }}
            title="下载结果文件"
            aria-label="下载结果文件"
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
        <span>{result.ok ? '实时双向转换' : '语法错误'}</span>
        <span>YAML 1.2 兼容 · 纯本地转换</span>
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
              <div className="min-w-0">
                <div className="text-[13.5px] font-semibold" style={{ color: 'var(--color-error)' }}>
                  解析错误
                </div>
                <pre
                  className="m-0 mt-1.5 text-[12px] font-mono-code whitespace-pre-wrap break-all"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  {result.error}
                </pre>
              </div>
            </div>
          </div>
        ) : (
          <CodeEditor
            value={result.output}
            readOnly={true}
            language={direction === 'yaml-to-json' ? 'json' : 'plain'}
            placeholder="转换结果将实时显示在此..."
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
        <span>{formatBytes(new Blob([result.output]).size)}</span>
      </div>
    </div>
  );

  return (
    <SplitPane
      left={leftPane}
      right={rightPane}
      leftLabel="输入"
      rightLabel="结果"
      ratio={splitRatio}
      onRatioChange={setSplitRatio}
      rightFullscreen={rightFullscreen}
    />
  );
}
