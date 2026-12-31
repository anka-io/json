import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  File as FileIcon,
  FileText,
  Hash,
  KeyRound,
  Maximize2,
  Minimize2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { SplitPane } from '@/components/SplitPane';
import { useAppStore } from '@/core/store/useAppStore';
import { copyToClipboard, downloadTextFile, formatBytes } from '@/core/utils/io';
import {
  compareExpectedHash,
  computeAllHashes,
  decodeInputToBytes,
  decodeKeyToBytes,
  formatChecksumReport,
  formatDigest,
  MAX_HASH_FILE_BYTES,
  SAMPLE_HASH_TEXT,
  type HashEntry,
  type HashOutputFormat,
  type InputEncoding,
  type KeyEncoding,
} from './engine/hash';

type SourceMode = 'text' | 'file';

interface LoadedFile {
  name: string;
  size: number;
  type: string;
  bytes: Uint8Array;
}

const SAMPLE_HMAC_KEY = 'openjson-hmac-secret';

export default function HashCalculatorPage() {
  const splitRatio = useAppStore((s) => s.splitRatio);
  const setSplitRatio = useAppStore((s) => s.setSplitRatio);
  const pushToast = useAppStore((s) => s.pushToast);

  const [sourceMode, setSourceMode] = useState<SourceMode>('text');
  const [textInput, setTextInput] = useState<string>('');
  const [inputEncoding, setInputEncoding] = useState<InputEncoding>('utf8');
  const [loadedFile, setLoadedFile] = useState<LoadedFile | null>(null);
  const [isReadingFile, setIsReadingFile] = useState<boolean>(false);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);

  const [hmacEnabled, setHmacEnabled] = useState<boolean>(false);
  const [hmacKey, setHmacKey] = useState<string>('');
  const [keyEncoding, setKeyEncoding] = useState<KeyEncoding>('utf8');
  const [showKey, setShowKey] = useState<boolean>(false);

  const [outputFormat, setOutputFormat] = useState<HashOutputFormat>('hex-lower');
  const [expectedHash, setExpectedHash] = useState<string>('');
  const [rightFullscreen, setRightFullscreen] = useState<boolean>(false);

  const [entries, setEntries] = useState<HashEntry[]>([]);
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [isComputing, setIsComputing] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const keyInputRef = useRef<HTMLInputElement>(null);
  const requestSeqRef = useRef<number>(0);

  const decodedInput = useMemo(() => {
    if (sourceMode === 'file') {
      return loadedFile
        ? { ok: true, bytes: loadedFile.bytes }
        : { ok: true, bytes: new Uint8Array(0) };
    }
    return decodeInputToBytes(textInput, inputEncoding);
  }, [sourceMode, loadedFile, textInput, inputEncoding]);

  const decodedKey = useMemo(() => {
    if (!hmacEnabled) return { ok: true, bytes: new Uint8Array(0) };
    return decodeKeyToBytes(hmacKey, keyEncoding);
  }, [hmacEnabled, hmacKey, keyEncoding]);

  const waitingForFile = sourceMode === 'file' && !loadedFile;
  const waitingForKey = hmacEnabled && hmacKey.length === 0;
  const activeError = !decodedInput.ok
    ? decodedInput.error
    : !decodedKey.ok
      ? decodedKey.error
      : null;

  useEffect(() => {
    const seq = ++requestSeqRef.current;

    if (waitingForFile || waitingForKey || activeError) {
      setEntries([]);
      setElapsedMs(0);
      setIsComputing(false);
      return;
    }

    setIsComputing(true);
    computeAllHashes(decodedInput.bytes, {
      hmac: hmacEnabled,
      keyBytes: decodedKey.bytes,
    }).then((res) => {
      if (seq !== requestSeqRef.current) return;
      setEntries(res.entries);
      setElapsedMs(res.elapsedMs);
      setIsComputing(false);
    });
  }, [decodedInput, decodedKey, hmacEnabled, waitingForFile, waitingForKey, activeError]);

  const compareResult = useMemo(
    () => compareExpectedHash(expectedHash, entries),
    [expectedHash, entries],
  );

  const handleCopy = useCallback(
    async (text: string, label: string, feedbackKey?: string) => {
      if (!text) {
        pushToast('warning', '当前没有可复制的内容');
        return;
      }
      const ok = await copyToClipboard(text);
      if (ok) {
        pushToast('success', label);
        if (feedbackKey) {
          setCopiedId(feedbackKey);
          setTimeout(() => {
            setCopiedId((prev) => (prev === feedbackKey ? null : prev));
          }, 1400);
        }
      } else {
        pushToast('error', '复制失败');
      }
    },
    [pushToast],
  );

  const handleLoadFile = useCallback(
    async (file: File) => {
      if (file.size > MAX_HASH_FILE_BYTES) {
        pushToast(
          'error',
          `文件体积过大（${formatBytes(file.size)}），浏览器本地校验上限为 ${formatBytes(MAX_HASH_FILE_BYTES)}`,
        );
        return;
      }
      setIsReadingFile(true);
      try {
        const buffer = await file.arrayBuffer();
        setSourceMode('file');
        setLoadedFile({
          name: file.name,
          size: file.size,
          type: file.type || 'application/octet-stream',
          bytes: new Uint8Array(buffer),
        });
        pushToast('success', `已载入 ${file.name}（${formatBytes(file.size)}）`);
      } catch {
        pushToast('error', `读取文件 ${file.name} 失败`);
      } finally {
        setIsReadingFile(false);
      }
    },
    [pushToast],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);
      const file = e.dataTransfer.files?.[0];
      if (file) {
        void handleLoadFile(file);
      }
    },
    [handleLoadFile],
  );

  const handleLoadSample = () => {
    setSourceMode('text');
    setInputEncoding('utf8');
    setTextInput(SAMPLE_HASH_TEXT);
    if (hmacEnabled && !hmacKey) {
      setKeyEncoding('utf8');
      setHmacKey(SAMPLE_HMAC_KEY);
    }
  };

  const handleCopyAll = () => {
    if (entries.length === 0) {
      pushToast('warning', '当前没有可复制的哈希结果');
      return;
    }
    const report = formatChecksumReport(entries, outputFormat, {
      sourceLabel: sourceMode === 'file' ? loadedFile?.name ?? 'file' : `text (${inputEncoding})`,
      byteLength: decodedInput.bytes.length,
      hmac: hmacEnabled,
    });
    void handleCopy(report, '已复制全部哈希摘要');
  };

  const handleDownloadReport = () => {
    if (entries.length === 0) {
      pushToast('warning', '当前没有可导出的哈希结果');
      return;
    }
    const report = formatChecksumReport(entries, outputFormat, {
      sourceLabel: sourceMode === 'file' ? loadedFile?.name ?? 'file' : `text (${inputEncoding})`,
      byteLength: decodedInput.bytes.length,
      hmac: hmacEnabled,
    });
    const baseName =
      sourceMode === 'file' && loadedFile
        ? `${loadedFile.name}.checksums.txt`
        : hmacEnabled
          ? 'hmac-digests.txt'
          : 'hash-digests.txt';
    downloadTextFile(report, baseName, 'text/plain;charset=utf-8');
    pushToast('success', `已下载 ${baseName}`);
  };

  const hasClearableInput =
    sourceMode === 'file' ? Boolean(loadedFile) : Boolean(textInput) || Boolean(hmacKey);

  const leftPane = (
    <div
      className="h-full w-full flex flex-col min-h-0"
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDragOver) setIsDragOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node)) return;
        setIsDragOver(false);
      }}
      onDrop={handleDrop}
    >
      {/* Left Header (44px) */}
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
          aria-label="输入源切换"
        >
          <button
            type="button"
            role="tab"
            aria-selected={sourceMode === 'text'}
            onClick={() => setSourceMode('text')}
            className="h-[26px] px-2.5 rounded-[5px] text-[12px] font-medium inline-flex items-center gap-1 transition-all"
            style={{
              backgroundColor: sourceMode === 'text' ? 'var(--color-bg-surface)' : 'transparent',
              color:
                sourceMode === 'text' ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
              boxShadow: sourceMode === 'text' ? 'var(--shadow-sm)' : 'none',
            }}
          >
            <FileText size={12} strokeWidth={1.8} />
            <span>文本</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={sourceMode === 'file'}
            onClick={() => setSourceMode('file')}
            className="h-[26px] px-2.5 rounded-[5px] text-[12px] font-medium inline-flex items-center gap-1 transition-all"
            style={{
              backgroundColor: sourceMode === 'file' ? 'var(--color-bg-surface)' : 'transparent',
              color:
                sourceMode === 'file' ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
              boxShadow: sourceMode === 'file' ? 'var(--shadow-sm)' : 'none',
            }}
          >
            <Upload size={12} strokeWidth={1.8} />
            <span>文件校验</span>
          </button>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleLoadFile(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={handleLoadSample}
            className="btn-surface h-7 px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1"
            title="填充示例文本"
          >
            <Sparkles size={13} strokeWidth={1.8} style={{ color: 'var(--color-brand)' }} />
            <span>示例</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (sourceMode === 'file') {
                setLoadedFile(null);
              } else {
                setTextInput('');
              }
              setExpectedHash('');
            }}
            disabled={!hasClearableInput && !expectedHash}
            aria-label="清空输入"
            title="清空输入"
            className="btn-ghost-action h-7 px-2 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1 disabled:opacity-40"
          >
            <Trash2 size={13} strokeWidth={1.8} />
          </button>
        </div>
      </div>

      {/* Left Sub-bar (36px) */}
      <div
        className="shrink-0 h-[36px] px-3.5 border-b flex items-center justify-between gap-2 overflow-x-auto no-scrollbar text-[12px]"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-secondary)',
        }}
      >
        {sourceMode === 'text' ? (
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[11.5px]" style={{ color: 'var(--color-text-muted)' }}>
              编码
            </span>
            <div
              className="inline-flex items-center p-0.5 rounded-[5px]"
              style={{ backgroundColor: 'var(--color-bg-control)' }}
            >
              {(['utf8', 'hex'] as const).map((enc) => (
                <button
                  key={enc}
                  type="button"
                  onClick={() => setInputEncoding(enc)}
                  className="h-[20px] px-2 rounded-[4px] text-[11px] font-mono-code font-medium transition-all"
                  style={{
                    backgroundColor:
                      inputEncoding === enc ? 'var(--color-bg-surface)' : 'transparent',
                    color:
                      inputEncoding === enc
                        ? 'var(--color-text-primary)'
                        : 'var(--color-text-secondary)',
                    boxShadow: inputEncoding === enc ? 'var(--shadow-sm)' : 'none',
                  }}
                >
                  {enc === 'utf8' ? 'UTF-8' : 'Hex'}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <span className="text-[11.5px] truncate" style={{ color: 'var(--color-text-muted)' }}>
            拖拽或选择本地文件（上限 200 MB）
          </span>
        )}

        <button
          type="button"
          role="switch"
          aria-checked={hmacEnabled}
          onClick={() => setHmacEnabled((prev) => !prev)}
          className="h-6 px-2 rounded-[5px] border text-[11.5px] font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors"
          style={{
            backgroundColor: hmacEnabled ? 'var(--color-brand-subtle)' : 'var(--color-bg-surface)',
            borderColor: hmacEnabled ? 'var(--color-brand)' : 'var(--color-border-subtle)',
            color: hmacEnabled ? 'var(--color-brand)' : 'var(--color-text-secondary)',
          }}
        >
          <KeyRound size={12} strokeWidth={1.85} />
          <span>HMAC 模式</span>
        </button>
      </div>

      {/* Left Body */}
      <div className="flex-1 min-h-0 flex flex-col p-3.5 gap-3 overflow-auto">
        {sourceMode === 'text' ? (
          <div className="flex-1 min-h-[150px] flex flex-col gap-2">
            <textarea
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder={
                inputEncoding === 'utf8'
                  ? '输入任意文本实时计算 MD5 / SHA-1 / SHA-256 / SHA-384 / SHA-512 / CRC32（也可直接拖拽文件到此处）...'
                  : '输入十六进制字节串，如 61 62 63 或 0x48656c6c6f...'
              }
              spellCheck={false}
              className="flex-1 w-full min-h-[140px] p-3 rounded-[8px] border resize-none outline-none font-mono-code leading-relaxed transition-colors focus:border-[var(--color-brand)]"
              style={{
                fontSize: 'var(--text-code)',
                backgroundColor: isDragOver ? 'var(--color-brand-subtle)' : 'var(--color-bg-subtle)',
                borderColor: isDragOver
                  ? 'var(--color-brand)'
                  : !decodedInput.ok
                    ? 'var(--color-error)'
                    : 'var(--color-border-subtle)',
                color: 'var(--color-text-primary)',
              }}
            />
            {!decodedInput.ok && (
              <div
                className="px-3 py-2 rounded-[7px] border flex items-center gap-2 text-[12px]"
                style={{
                  backgroundColor: 'var(--color-error-bg)',
                  borderColor: 'var(--color-error-border)',
                  color: 'var(--color-error)',
                }}
              >
                <AlertCircle size={14} strokeWidth={1.8} className="shrink-0" />
                <span>{decodedInput.error}</span>
              </div>
            )}
          </div>
        ) : loadedFile ? (
          <div
            className="flex-1 min-h-[180px] rounded-[8px] border border-dashed flex flex-col items-center justify-center p-6 text-center gap-3 transition-colors"
            style={{
              backgroundColor: isDragOver ? 'var(--color-brand-subtle)' : 'var(--color-bg-subtle)',
              borderColor: isDragOver ? 'var(--color-brand)' : 'var(--color-brand-border)',
            }}
          >
            <div
              className="w-12 h-12 rounded-[10px] flex items-center justify-center"
              style={{
                backgroundColor: 'var(--color-brand-subtle)',
                color: 'var(--color-brand)',
              }}
            >
              <FileIcon size={24} strokeWidth={1.8} />
            </div>
            <div className="max-w-full">
              <div
                className="text-[14px] font-semibold break-all"
                style={{ color: 'var(--color-text-primary)' }}
              >
                {loadedFile.name}
              </div>
              <div
                className="text-[12px] mt-1 font-mono-code tabular-nums-only"
                style={{ color: 'var(--color-text-muted)' }}
              >
                {formatBytes(loadedFile.size)} · {loadedFile.type}
              </div>
            </div>
            <div className="flex items-center gap-2 mt-1 flex-wrap justify-center">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="btn-surface h-8 px-3 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1.5"
              >
                <Upload size={13} strokeWidth={1.8} />
                更换文件
              </button>
              <button
                type="button"
                onClick={() => setLoadedFile(null)}
                className="btn-ghost-action h-8 px-3 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1"
              >
                <X size={13} strokeWidth={1.8} />
                移除文件
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isReadingFile}
            className="flex-1 min-h-[180px] w-full rounded-[8px] border border-dashed flex flex-col items-center justify-center p-6 text-center gap-2.5 transition-colors hover:border-[var(--color-brand)]"
            style={{
              backgroundColor: isDragOver ? 'var(--color-brand-subtle)' : 'var(--color-bg-subtle)',
              borderColor: isDragOver ? 'var(--color-brand)' : 'var(--color-border-default)',
            }}
          >
            <div
              className="w-11 h-11 rounded-[10px] flex items-center justify-center"
              style={{
                backgroundColor: 'var(--color-brand-subtle)',
                color: 'var(--color-brand)',
              }}
            >
              <Upload size={22} strokeWidth={1.8} />
            </div>
            <div className="text-[13.5px] font-semibold" style={{ color: 'var(--color-text-primary)' }}>
              {isReadingFile ? '正在读取本地文件...' : '点击选择文件，或将文件拖拽至此处'}
            </div>
            <div className="text-[12px] max-w-[300px]" style={{ color: 'var(--color-text-muted)' }}>
              纯浏览器本地计算 MD5 / SHA-1 / SHA-256 / SHA-384 / SHA-512 / CRC32，文件绝不上传
            </div>
          </button>
        )}

        {/* HMAC Key Panel */}
        {hmacEnabled && (
          <div
            className="shrink-0 p-3 rounded-[8px] border flex flex-col gap-2"
            style={{
              backgroundColor: 'var(--color-bg-subtle)',
              borderColor: !decodedKey.ok ? 'var(--color-error-border)' : 'var(--color-border-subtle)',
            }}
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span
                className="text-[12px] font-semibold inline-flex items-center gap-1.5"
                style={{ color: 'var(--color-text-primary)' }}
              >
                <KeyRound size={13} strokeWidth={1.85} style={{ color: 'var(--color-brand)' }} />
                HMAC 密钥（Secret Key）
              </span>
              <div
                className="inline-flex items-center p-0.5 rounded-[5px]"
                style={{ backgroundColor: 'var(--color-bg-control)' }}
              >
                {(['utf8', 'hex', 'base64'] as const).map((enc) => (
                  <button
                    key={enc}
                    type="button"
                    onClick={() => setKeyEncoding(enc)}
                    className="h-[20px] px-2 rounded-[4px] text-[11px] font-mono-code font-medium transition-all"
                    style={{
                      backgroundColor:
                        keyEncoding === enc ? 'var(--color-bg-surface)' : 'transparent',
                      color:
                        keyEncoding === enc
                          ? 'var(--color-text-primary)'
                          : 'var(--color-text-secondary)',
                      boxShadow: keyEncoding === enc ? 'var(--shadow-sm)' : 'none',
                    }}
                  >
                    {enc === 'utf8' ? 'UTF-8' : enc === 'hex' ? 'Hex' : 'Base64'}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative flex items-center">
              <input
                ref={keyInputRef}
                type={showKey ? 'text' : 'password'}
                autoComplete="off"
                spellCheck={false}
                value={hmacKey}
                onChange={(e) => setHmacKey(e.target.value)}
                placeholder={
                  keyEncoding === 'utf8'
                    ? '输入 HMAC Secret 密钥（本地计算，不上传）'
                    : keyEncoding === 'hex'
                      ? '输入 Hex 格式密钥，如 0b0b0b0b...'
                      : '输入 Base64 格式密钥...'
                }
                className="w-full h-8 pl-2.5 pr-8 rounded-[6px] border outline-none font-mono-code text-[12px] transition-colors focus:border-[var(--color-brand)]"
                style={{
                  backgroundColor: 'var(--color-bg-surface)',
                  borderColor: !decodedKey.ok ? 'var(--color-error)' : 'var(--color-border-subtle)',
                  color: 'var(--color-text-primary)',
                }}
              />
              <button
                type="button"
                onClick={() => setShowKey((s) => !s)}
                aria-label={showKey ? '隐藏密钥' : '显示密钥'}
                title={showKey ? '隐藏密钥' : '显示密钥'}
                className="absolute right-1 w-6 h-6 rounded-[4px] inline-flex items-center justify-center hover:bg-[var(--color-bg-hover)]"
                style={{ color: 'var(--color-text-muted)' }}
              >
                {showKey ? <EyeOff size={13} strokeWidth={1.8} /> : <Eye size={13} strokeWidth={1.8} />}
              </button>
            </div>

            {!decodedKey.ok ? (
              <div className="text-[11.5px] inline-flex items-center gap-1" style={{ color: 'var(--color-error)' }}>
                <AlertCircle size={13} strokeWidth={1.8} />
                <span>{decodedKey.error}</span>
              </div>
            ) : (
              <div className="text-[11px] flex items-center justify-between" style={{ color: 'var(--color-text-muted)' }}>
                <span>HMAC 模式支持 MD5 / SHA-1 / SHA-256 / SHA-384 / SHA-512</span>
                {hmacKey && (
                  <span className="font-mono-code tabular-nums-only">{decodedKey.bytes.length} B</span>
                )}
              </div>
            )}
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
        <span>
          {waitingForFile
            ? '未选择文件'
            : `输入体积：${formatBytes(decodedInput.bytes.length)}${sourceMode === 'text' && decodedInput.bytes.length === 0 ? '（空串）' : ''}`}
        </span>
        <span className="inline-flex items-center gap-1">
          <ShieldCheck size={12} strokeWidth={1.8} style={{ color: 'var(--color-brand)' }} />
          纯本地运算
        </span>
      </div>
    </div>
  );

  const rightPane = (
    <div className="h-full w-full flex flex-col min-h-0">
      {/* Right Header (44px) */}
      <div
        className="shrink-0 h-[44px] px-3.5 border-b flex items-center justify-between gap-2"
        style={{
          backgroundColor: 'var(--color-bg-surface)',
          borderColor: 'var(--color-border-subtle)',
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="hidden sm:inline text-[13px] font-semibold shrink-0"
            style={{ color: 'var(--color-text-primary)' }}
          >
            {hmacEnabled ? 'HMAC 签名' : '哈希摘要'}
          </span>

          <div
            className="inline-flex items-center p-0.5 rounded-[7px] shrink-0"
            style={{ backgroundColor: 'var(--color-bg-control)' }}
            role="tablist"
            aria-label="输出格式"
          >
            {(
              [
                { id: 'hex-lower', label: 'hex', title: '小写十六进制' },
                { id: 'hex-upper', label: 'HEX', title: '大写十六进制' },
                { id: 'base64', label: 'Base64', title: 'Base64 编码' },
              ] as const
            ).map((fmt) => (
              <button
                key={fmt.id}
                type="button"
                role="tab"
                title={fmt.title}
                aria-selected={outputFormat === fmt.id}
                onClick={() => setOutputFormat(fmt.id)}
                className="h-[26px] px-2.5 rounded-[5px] text-[12px] font-mono-code font-medium transition-all"
                style={{
                  backgroundColor:
                    outputFormat === fmt.id ? 'var(--color-bg-surface)' : 'transparent',
                  color:
                    outputFormat === fmt.id
                      ? 'var(--color-text-primary)'
                      : 'var(--color-text-secondary)',
                  boxShadow: outputFormat === fmt.id ? 'var(--shadow-sm)' : 'none',
                }}
              >
                {fmt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleCopyAll}
            disabled={entries.length === 0}
            className="btn-primary h-7 px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1 disabled:opacity-40"
          >
            <Copy size={13} strokeWidth={1.85} />
            <span className="hidden sm:inline">复制全部</span>
            <span className="sm:hidden">复制</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadReport}
            disabled={entries.length === 0}
            title="下载校验摘要 (.txt)"
            aria-label="下载校验摘要文件"
            className="btn-surface w-7 h-7 rounded-[6px] inline-flex items-center justify-center disabled:opacity-40"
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
            {rightFullscreen ? (
              <Minimize2 size={14} strokeWidth={1.8} />
            ) : (
              <Maximize2 size={14} strokeWidth={1.8} />
            )}
          </button>
        </div>
      </div>

      {/* Right Sub-bar (36px) — Inline Expected Hash Comparison */}
      <div
        className="shrink-0 h-[36px] px-3.5 border-b flex items-center gap-2"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
        }}
      >
        <div className="flex-1 min-w-0 relative flex items-center">
          <Hash
            size={13}
            strokeWidth={1.85}
            className="absolute left-2 pointer-events-none shrink-0"
            style={{
              color:
                compareResult.status === 'matched'
                  ? 'var(--color-success)'
                  : compareResult.status === 'mismatch'
                    ? 'var(--color-error)'
                    : 'var(--color-text-muted)',
            }}
          />
          <input
            type="text"
            value={expectedHash}
            onChange={(e) => setExpectedHash(e.target.value)}
            placeholder="粘贴预期哈希值自动比对（不区分大小写，支持 Hex / 16位 MD5 / Base64）"
            spellCheck={false}
            aria-label="预期哈希值比对输入"
            className="w-full h-[26px] pl-7 pr-7 rounded-[5px] border outline-none font-mono-code text-[12px] transition-colors focus:border-[var(--color-brand)]"
            style={{
              backgroundColor: 'var(--color-bg-surface)',
              borderColor:
                compareResult.status === 'matched'
                  ? 'var(--color-brand)'
                  : compareResult.status === 'mismatch'
                    ? 'var(--color-error)'
                    : 'var(--color-border-subtle)',
              color: 'var(--color-text-primary)',
            }}
          />
          {expectedHash && (
            <button
              type="button"
              onClick={() => setExpectedHash('')}
              aria-label="清空比对值"
              title="清空比对值"
              className="absolute right-1 w-5 h-5 rounded-[4px] inline-flex items-center justify-center hover:bg-[var(--color-bg-hover)]"
              style={{ color: 'var(--color-text-muted)' }}
            >
              <X size={12} strokeWidth={1.8} />
            </button>
          )}
        </div>

        {compareResult.status === 'matched' && (
          <span
            className="shrink-0 h-6 px-2 rounded-full text-[11px] font-medium inline-flex items-center gap-1"
            style={{
              backgroundColor: 'var(--color-success-bg)',
              color: 'var(--color-success)',
            }}
          >
            <CheckCircle2 size={12} strokeWidth={2} />
            <span>匹配 {compareResult.matchedLabel}</span>
          </span>
        )}

        {compareResult.status === 'mismatch' && (
          <span
            className="shrink-0 h-6 px-2 rounded-full text-[11px] font-medium inline-flex items-center gap-1"
            style={{
              backgroundColor: 'var(--color-error-bg)',
              color: 'var(--color-error)',
            }}
          >
            <XCircle size={12} strokeWidth={2} />
            <span>
              未匹配
              {compareResult.guessedAlgorithms && compareResult.guessedAlgorithms.length > 0
                ? `（${compareResult.guessedAlgorithms[0]} 长度）`
                : ''}
            </span>
          </span>
        )}
      </div>

      {/* Right Body — Digest Cards */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3.5">
        {activeError ? (
          <div
            className="rounded-[8px] border p-4 flex items-start gap-2.5"
            style={{
              backgroundColor: 'var(--color-error-bg)',
              borderColor: 'var(--color-error-border)',
            }}
          >
            <AlertCircle
              size={18}
              strokeWidth={1.8}
              className="shrink-0 mt-0.5"
              style={{ color: 'var(--color-error)' }}
            />
            <div>
              <div className="text-[13.5px] font-semibold" style={{ color: 'var(--color-error)' }}>
                输入解码失败
              </div>
              <div className="text-[12.5px] mt-1" style={{ color: 'var(--color-text-primary)' }}>
                {activeError}
              </div>
            </div>
          </div>
        ) : waitingForFile ? (
          <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center">
            <div
              className="w-12 h-12 rounded-[10px] flex items-center justify-center mb-3"
              style={{
                backgroundColor: 'var(--color-brand-subtle)',
                color: 'var(--color-brand)',
              }}
            >
              <Upload size={22} strokeWidth={1.75} />
            </div>
            <p className="text-[14px] font-semibold m-0" style={{ color: 'var(--color-text-primary)' }}>
              等待载入本地文件
            </p>
            <p
              className="text-[12px] mt-1.5 mb-4 max-w-[320px] leading-relaxed"
              style={{ color: 'var(--color-text-muted)' }}
            >
              在左侧选择或拖拽任意文件后，将立即在浏览器本地生成全部摘要，支持粘贴官方校验值自动比对。
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="btn-primary h-8 px-4 rounded-[7px] text-[13px] font-medium inline-flex items-center gap-1.5"
            >
              <Upload size={14} strokeWidth={1.8} />
              选择本地文件
            </button>
          </div>
        ) : waitingForKey ? (
          <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center">
            <div
              className="w-12 h-12 rounded-[10px] flex items-center justify-center mb-3"
              style={{
                backgroundColor: 'var(--color-brand-subtle)',
                color: 'var(--color-brand)',
              }}
            >
              <KeyRound size={22} strokeWidth={1.75} />
            </div>
            <p className="text-[14px] font-semibold m-0" style={{ color: 'var(--color-text-primary)' }}>
              已开启 HMAC 签名模式
            </p>
            <p
              className="text-[12px] mt-1.5 mb-4 max-w-[340px] leading-relaxed"
              style={{ color: 'var(--color-text-muted)' }}
            >
              请在左侧输入 HMAC Secret 密钥，即可实时生成 HMAC-MD5、HMAC-SHA1、HMAC-SHA256、HMAC-SHA384 与 HMAC-SHA512 签名。
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setKeyEncoding('utf8');
                  setHmacKey(SAMPLE_HMAC_KEY);
                }}
                className="btn-primary h-8 px-3.5 rounded-[7px] text-[12.5px] font-medium inline-flex items-center gap-1.5"
              >
                <Sparkles size={13} strokeWidth={1.85} />
                使用示例密钥
              </button>
              <button
                type="button"
                onClick={() => keyInputRef.current?.focus()}
                className="btn-surface h-8 px-3 rounded-[7px] text-[12.5px] font-medium"
              >
                手动输入密钥
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {entries.map((entry) => {
              const digest = formatDigest(entry, outputFormat);
              const isMatched =
                compareResult.status === 'matched' && compareResult.matchedAlgorithmId === entry.id;
              const short16 =
                entry.id === 'md5' && outputFormat !== 'base64'
                  ? outputFormat === 'hex-upper'
                    ? entry.md5Short16Upper
                    : entry.md5Short16Lower
                  : undefined;

              return (
                <section
                  key={entry.id}
                  className="rounded-[8px] border p-3 flex flex-col gap-2 transition-colors"
                  style={{
                    backgroundColor: isMatched
                      ? 'var(--color-brand-subtle)'
                      : 'var(--color-bg-surface)',
                    borderColor: isMatched
                      ? 'var(--color-brand)'
                      : 'var(--color-border-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className="text-[12.5px] font-semibold font-mono-code"
                        style={{
                          color: isMatched ? 'var(--color-brand)' : 'var(--color-text-primary)',
                        }}
                      >
                        {entry.label}
                      </span>
                      <span
                        className="text-[11px] font-mono-code px-1.5 py-0.5 rounded-[4px] tabular-nums-only"
                        style={{
                          backgroundColor: 'var(--color-bg-subtle)',
                          color: 'var(--color-text-muted)',
                        }}
                      >
                        {entry.bits} bit
                      </span>
                      {entry.tag === 'recommended' && (
                        <span
                          className="text-[10.5px] px-1.5 py-0.5 rounded-[4px] font-medium"
                          style={{
                            backgroundColor: 'var(--color-brand-subtle)',
                            color: 'var(--color-brand)',
                          }}
                        >
                          推荐
                        </span>
                      )}
                      {entry.tag === 'legacy' && !hmacEnabled && (
                        <span
                          className="text-[10.5px] px-1.5 py-0.5 rounded-[4px] font-medium"
                          style={{
                            backgroundColor: 'var(--color-warning-bg)',
                            color: 'var(--color-warning)',
                          }}
                        >
                          弱碰撞
                        </span>
                      )}
                      {entry.tag === 'checksum' && (
                        <span
                          className="text-[10.5px] px-1.5 py-0.5 rounded-[4px]"
                          style={{
                            backgroundColor: 'var(--color-bg-subtle)',
                            color: 'var(--color-text-muted)',
                          }}
                        >
                          校验码
                        </span>
                      )}
                      {isMatched && (
                        <span
                          className="text-[11px] px-1.5 py-0.5 rounded-full font-medium inline-flex items-center gap-1"
                          style={{
                            backgroundColor: 'var(--color-success-bg)',
                            color: 'var(--color-success)',
                          }}
                        >
                          <CheckCircle2 size={11} strokeWidth={2.2} />
                          <span>校验通过</span>
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {short16 && (
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopy(short16, `已复制 ${entry.label} 16位摘要`, `${entry.id}-16`)
                          }
                          title={`复制 16 位 MD5：${short16}`}
                          className="btn-ghost-action h-6 px-2 rounded-[5px] text-[11px] font-mono-code inline-flex items-center gap-1"
                        >
                          {copiedId === `${entry.id}-16` ? (
                            <Check size={11} strokeWidth={2.2} style={{ color: 'var(--color-brand)' }} />
                          ) : null}
                          <span>16位</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={!digest}
                        onClick={() =>
                          void handleCopy(digest, `已复制 ${entry.label}`, entry.id)
                        }
                        className="btn-surface h-6 px-2 rounded-[5px] text-[11px] font-medium inline-flex items-center gap-1 disabled:opacity-40"
                      >
                        {copiedId === entry.id ? (
                          <Check size={11} strokeWidth={2.2} style={{ color: 'var(--color-brand)' }} />
                        ) : (
                          <Copy size={11} strokeWidth={1.8} />
                        )}
                        <span>{copiedId === entry.id ? '已复制' : '复制'}</span>
                      </button>
                    </div>
                  </div>

                  {entry.error ? (
                    <div
                      className="text-[12px] inline-flex items-center gap-1.5"
                      style={{ color: 'var(--color-error)' }}
                    >
                      <AlertCircle size={13} strokeWidth={1.8} />
                      <span>{entry.error}</span>
                    </div>
                  ) : (
                    <div
                      className="px-2.5 py-2 rounded-[6px] border font-mono-code text-[12.5px] leading-relaxed break-all select-all"
                      style={{
                        backgroundColor: isMatched
                          ? 'var(--color-bg-surface)'
                          : 'var(--color-bg-subtle)',
                        borderColor: isMatched
                          ? 'var(--color-brand-border)'
                          : 'var(--color-border-subtle)',
                        color: 'var(--color-text-primary)',
                      }}
                    >
                      {digest}
                    </div>
                  )}
                </section>
              );
            })}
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
        <span>Web Crypto API + RFC 1321</span>
        <span>
          {isComputing
            ? '计算中...'
            : entries.length > 0
              ? `${entries.length} 项算法 · ${elapsedMs < 1 ? '< 1' : elapsedMs.toFixed(1)} ms`
              : hmacEnabled
                ? 'HMAC 模式'
                : '实时摘要'}
        </span>
      </div>
    </div>
  );

  return (
    <SplitPane
      left={leftPane}
      right={rightPane}
      leftLabel="输入与设置"
      rightLabel="哈希摘要"
      ratio={splitRatio}
      onRatioChange={setSplitRatio}
      rightFullscreen={rightFullscreen}
    />
  );
}
