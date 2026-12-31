import { useCallback, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  Copy,
  Download,
  File as FileIcon,
  Lock,
  Maximize2,
  Minimize2,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import { SplitPane } from '@/components/SplitPane';
import { useAppStore } from '@/core/store/useAppStore';
import { copyToClipboard, downloadTextFile, formatBytes } from '@/core/utils/io';
import {
  decodeBase64ToText,
  encodeBytesToBase64,
  encodeTextBase64,
  SAMPLE_BASE64_TEXT,
} from './engine/base64';

type CodecMode = 'encode' | 'decode';

export default function Base64CodecPage() {
  const splitRatio = useAppStore((s) => s.splitRatio);
  const setSplitRatio = useAppStore((s) => s.setSplitRatio);
  const pushToast = useAppStore((s) => s.pushToast);

  const [mode, setMode] = useState<CodecMode>('encode');
  const [input, setInput] = useState<string>('');
  const [uploadedFile, setUploadedFile] = useState<{ name: string; bytes: Uint8Array } | null>(null);
  const [urlSafe, setUrlSafe] = useState<boolean>(false);
  const [noPadding, setNoPadding] = useState<boolean>(false);
  const [lineWrap76, setLineWrap76] = useState<boolean>(false);
  const [rightFullscreen, setRightFullscreen] = useState<boolean>(false);

  const fileRef = useRef<HTMLInputElement>(null);

  const result = useMemo(() => {
    if (mode === 'encode' && uploadedFile) {
      const output = encodeBytesToBase64(uploadedFile.bytes, { urlSafe, noPadding, lineWrap76 });
      return {
        ok: true,
        output,
        inputBytes: uploadedFile.bytes.length,
        outputBytes: output.length,
      };
    }
    if (!input) return { ok: true, output: '', inputBytes: 0, outputBytes: 0 };
    return mode === 'encode'
      ? encodeTextBase64(input, { urlSafe, noPadding, lineWrap76 })
      : decodeBase64ToText(input);
  }, [input, uploadedFile, mode, urlSafe, noPadding, lineWrap76]);

  const handleCopy = useCallback(async () => {
    if (!result.ok || !result.output) {
      pushToast('warning', '当前没有可复制的输出');
      return;
    }
    const ok = await copyToClipboard(result.output);
    if (ok) pushToast('success', mode === 'encode' ? '已复制 Base64 编码' : '已复制解码文本');
    else pushToast('error', '复制失败');
  }, [result, mode, pushToast]);

  const handleSwap = () => {
    if (!result.ok) return;
    const nextMode: CodecMode = mode === 'encode' ? 'decode' : 'encode';
    setUploadedFile(null);
    setMode(nextMode);
    setInput(result.output);
    pushToast('info', nextMode === 'encode' ? '已切换为编码模式' : '已切换为解码模式');
  };

  const handleFileEncode = (file: File) => {
    const MAX_FILE_BYTES = 10 * 1024 * 1024;
    if (file.size > MAX_FILE_BYTES) {
      pushToast('error', `文件体积过大（${formatBytes(file.size)}），本地 Base64 编码建议不超过 10 MB`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const buf = reader.result as ArrayBuffer;
      setMode('encode');
      setInput('');
      setUploadedFile({ name: file.name, bytes: new Uint8Array(buf) });
      pushToast('success', `已将文件 ${file.name} 编码为 Base64，可在右侧直接复制或下载`);
    };
    reader.onerror = () => {
      pushToast('error', `读取文件 ${file.name} 失败`);
    };
    reader.readAsArrayBuffer(file);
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
            aria-selected={mode === 'encode'}
            title="文本 → Base64 编码"
            onClick={() => setMode('encode')}
            className="h-[26px] px-2.5 rounded-[5px] text-[12px] font-medium inline-flex items-center gap-1 whitespace-nowrap transition-all"
            style={{
              backgroundColor: mode === 'encode' ? 'var(--color-bg-surface)' : 'transparent',
              color: mode === 'encode' ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
              boxShadow: mode === 'encode' ? 'var(--shadow-sm)' : 'none',
            }}
          >
            <Lock size={12} strokeWidth={1.8} />
            <span>编码</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'decode'}
            title="Base64 → 文本解码"
            onClick={() => setMode('decode')}
            className="h-[26px] px-2.5 rounded-[5px] text-[12px] font-medium inline-flex items-center gap-1 whitespace-nowrap transition-all"
            style={{
              backgroundColor: mode === 'decode' ? 'var(--color-bg-surface)' : 'transparent',
              color: mode === 'decode' ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
              boxShadow: mode === 'decode' ? 'var(--shadow-sm)' : 'none',
            }}
          >
            <Unlock size={12} strokeWidth={1.8} />
            <span>解码</span>
          </button>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <input
            ref={fileRef}
            type="file"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFileEncode(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => {
              setUploadedFile(null);
              setMode('encode');
              setInput(SAMPLE_BASE64_TEXT);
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
            title="选择本地文件转为 Base64"
          >
            <Upload size={13} strokeWidth={1.8} />
            <span className="hidden sm:inline">文件编码</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setInput('');
              setUploadedFile(null);
            }}
            disabled={!input && !uploadedFile}
            aria-label="清空输入"
            title="清空输入"
            className="btn-ghost-action h-7 px-2 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1 disabled:opacity-40"
          >
            <Trash2 size={13} strokeWidth={1.8} />
          </button>
        </div>
      </div>

      <div
        className="shrink-0 h-[36px] px-3.5 border-b flex items-center gap-3 overflow-x-auto no-scrollbar text-[12px]"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-secondary)',
        }}
      >
        {mode === 'encode' ? (
          <>
            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none shrink-0">
              <input
                type="checkbox"
                checked={urlSafe}
                onChange={(e) => setUrlSafe(e.target.checked)}
                className="accent-[var(--color-brand)]"
              />
              <span>URL-Safe (- / _)</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none shrink-0">
              <input
                type="checkbox"
                checked={noPadding}
                onChange={(e) => setNoPadding(e.target.checked)}
                className="accent-[var(--color-brand)]"
              />
              <span>去除末尾 =</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none shrink-0">
              <input
                type="checkbox"
                checked={lineWrap76}
                onChange={(e) => setLineWrap76(e.target.checked)}
                className="accent-[var(--color-brand)]"
              />
              <span>MIME 76 列换行</span>
            </label>
          </>
        ) : (
          <span className="text-[11.5px]" style={{ color: 'var(--color-text-muted)' }}>
            自动兼容标准 Base64、URL-Safe（- / _）与无填充 = 编码，UTF-8 中文无乱码
          </span>
        )}
      </div>

      <div className="flex-1 min-h-0 p-3.5">
        {mode === 'encode' && uploadedFile ? (
          <div
            className="h-full w-full rounded-[8px] border border-dashed flex flex-col items-center justify-center p-6 text-center gap-3"
            style={{
              backgroundColor: 'var(--color-bg-subtle)',
              borderColor: 'var(--color-brand-border)',
            }}
          >
            <div
              className="w-12 h-12 rounded-[12px] flex items-center justify-center"
              style={{ backgroundColor: 'var(--color-brand-subtle)', color: 'var(--color-brand)' }}
            >
              <FileIcon size={24} strokeWidth={1.8} />
            </div>
            <div>
              <div className="text-[14px] font-semibold break-all" style={{ color: 'var(--color-text-primary)' }}>
                {uploadedFile.name}
              </div>
              <div className="text-[12px] mt-1 font-mono-code" style={{ color: 'var(--color-text-muted)' }}>
                原始体积：{formatBytes(uploadedFile.bytes.length)} · 右侧已实时生成 Base64 编码
              </div>
            </div>
            <div className="flex items-center gap-2 mt-1">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="btn-surface h-8 px-3 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1.5"
              >
                <Upload size={13} strokeWidth={1.8} />
                更换文件
              </button>
              <button
                type="button"
                onClick={() => setUploadedFile(null)}
                className="btn-ghost-action h-8 px-3 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1"
              >
                <X size={13} strokeWidth={1.8} />
                切回文本输入
              </button>
            </div>
          </div>
        ) : (
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              mode === 'encode'
                ? '输入任意文本（支持中文、JSON、Emoji）实时编码为 Base64...'
                : '粘贴 Base64 字符串实时解码为 UTF-8 文本...'
            }
            spellCheck={false}
            className="h-full w-full p-3 rounded-[8px] border resize-none outline-none font-mono-code leading-relaxed transition-colors focus:border-[var(--color-brand)]"
            style={{
              fontSize: 'var(--text-code)',
              backgroundColor: 'var(--color-bg-subtle)',
              borderColor: 'var(--color-border-subtle)',
              color: 'var(--color-text-primary)',
            }}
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
        <span>输入体积：{formatBytes(result.inputBytes)}</span>
        <span>UTF-8</span>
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
          {mode === 'encode' ? 'Base64 编码结果' : 'UTF-8 解码文本'}
        </span>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleSwap}
            disabled={!result.ok || !result.output}
            className="btn-surface h-7 px-2 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1 disabled:opacity-40"
            title="将结果送回左侧并反转编解码方向"
          >
            <ArrowLeftRight size={13} strokeWidth={1.8} />
            <span className="hidden sm:inline">反转输入</span>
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
              downloadTextFile(
                result.output,
                mode === 'encode' ? 'encoded.b64.txt' : 'decoded.txt',
                'text/plain;charset=utf-8',
              );
              pushToast('success', '已下载结果文件');
            }}
            title="下载文本文件"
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
        className="shrink-0 h-[36px] px-3.5 border-b flex items-center justify-between text-[11.5px] tabular-nums-only"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-muted)',
        }}
      >
        <span>输出长度：{result.output.length} 字符</span>
        <span>
          {result.inputBytes > 0 && result.ok
            ? `体积变化：${formatBytes(result.inputBytes)} → ${formatBytes(result.outputBytes)}`
            : '实时转换'}
        </span>
      </div>

      <div className="flex-1 min-h-0 p-3.5 overflow-auto">
        {!result.ok ? (
          <div
            className="rounded-[8px] border p-4 flex items-start gap-2.5"
            style={{
              backgroundColor: 'var(--color-error-bg)',
              borderColor: 'var(--color-error-border)',
            }}
          >
            <AlertCircle size={18} strokeWidth={1.8} className="shrink-0 mt-0.5" style={{ color: 'var(--color-error)' }} />
            <div>
              <div className="text-[13.5px] font-semibold" style={{ color: 'var(--color-error)' }}>
                解码失败
              </div>
              <div className="text-[12.5px] mt-1" style={{ color: 'var(--color-text-primary)' }}>
                {result.error}
              </div>
            </div>
          </div>
        ) : (
          <textarea
            readOnly
            value={result.output}
            placeholder="转换结果将实时显示在此..."
            className="h-full w-full p-3 rounded-[8px] border resize-none outline-none font-mono-code leading-relaxed break-all"
            style={{
              fontSize: 'var(--text-code)',
              backgroundColor: 'var(--color-bg-surface)',
              borderColor: 'var(--color-border-subtle)',
              color: 'var(--color-text-primary)',
            }}
          />
        )}
      </div>

      <div
        className="shrink-0 h-[32px] px-3.5 border-t flex items-center justify-between text-[12px]"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-muted)',
        }}
      >
        <span>纯浏览器本地编解码</span>
        <span>RFC 4648</span>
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
