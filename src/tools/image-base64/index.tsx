import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Copy,
  Download,
  Image as ImageIcon,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { SplitPane } from '@/components/SplitPane';
import { useAppStore } from '@/core/store/useAppStore';
import { copyToClipboard, formatBytes } from '@/core/utils/io';
import {
  formatImageOutput,
  normalizeImageBase64,
  SAMPLE_IMAGE_DATA_URL,
} from './engine/imageCodec';

type OutputMode = 'dataurl' | 'raw' | 'html' | 'css';

export default function ImageBase64Page() {
  const splitRatio = useAppStore((s) => s.splitRatio);
  const setSplitRatio = useAppStore((s) => s.setSplitRatio);
  const pushToast = useAppStore((s) => s.pushToast);

  const [rawBase64, setRawBase64] = useState<string>('');
  const [outputMode, setOutputMode] = useState<OutputMode>('dataurl');
  const [dimensions, setDimensions] = useState<{ w: number; h: number } | null>(null);
  const [imgLoadError, setImgLoadError] = useState<boolean>(false);
  const [dragging, setDragging] = useState<boolean>(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const parsed = useMemo(() => normalizeImageBase64(rawBase64), [rawBase64]);
  const formattedOutput = useMemo(
    () => formatImageOutput(parsed, outputMode),
    [parsed, outputMode],
  );

  useEffect(() => {
    setDimensions(null);
    setImgLoadError(false);
  }, [parsed.dataUrl]);

  const handleImageFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      pushToast('error', '请选择图片文件（PNG / JPG / WebP / GIF / SVG）');
      return;
    }
    const MAX_IMG_BYTES = 10 * 1024 * 1024;
    if (file.size > MAX_IMG_BYTES) {
      pushToast('error', `图片体积过大（${formatBytes(file.size)}），本地转换建议不超过 10 MB`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawBase64(reader.result);
        pushToast('success', `已转换 ${file.name} (${formatBytes(file.size)})`);
      }
    };
    reader.onerror = () => {
      pushToast('error', `读取图片 ${file.name} 失败`);
    };
    reader.readAsDataURL(file);
  };

  // Support global Ctrl+V pasting screenshots directly
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            handleImageFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDownloadImage = () => {
    if (!parsed.ok || imgLoadError) {
      pushToast('error', '当前 Base64 不是有效的图片数据，无法下载');
      return;
    }
    try {
      const binary = atob(parsed.pureBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: parsed.mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `openjson-image.${parsed.ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      pushToast('success', `已下载 openjson-image.${parsed.ext}`);
    } catch {
      pushToast('error', '图片还原失败，请检查 Base64 内容是否完整');
    }
  };

  const handleCopy = async () => {
    if (!formattedOutput) {
      pushToast('warning', '当前没有可复制的内容');
      return;
    }
    const ok = await copyToClipboard(formattedOutput);
    if (ok) pushToast('success', '已复制 Base64 片段');
  };

  const leftPane = (
    <div
      className="h-full w-full flex flex-col min-h-0"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file) handleImageFile(file);
      }}
    >
      <div
        className="shrink-0 h-[44px] px-3.5 border-b flex items-center justify-between gap-2"
        style={{
          backgroundColor: 'var(--color-bg-surface)',
          borderColor: 'var(--color-border-subtle)',
        }}
      >
        <span className="text-[13px] font-semibold" style={{ color: 'var(--color-text-primary)' }}>
          图片预览与上传
        </span>
        <div className="flex items-center gap-1.5">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImageFile(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => setRawBase64(SAMPLE_IMAGE_DATA_URL)}
            className="btn-surface h-7 px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1"
          >
            <Sparkles size={12} strokeWidth={1.8} style={{ color: 'var(--color-brand)' }} />
            示例
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="btn-primary h-7 px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1"
          >
            <Upload size={12} strokeWidth={1.85} />
            选择图片
          </button>
          {parsed.ok && !imgLoadError && (
            <button
              type="button"
              onClick={handleDownloadImage}
              title="将 Base64 还原为图片下载"
              aria-label="下载还原后的图片"
              className="btn-surface w-7 h-7 rounded-[6px] inline-flex items-center justify-center"
            >
              <Download size={13} strokeWidth={1.8} />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 p-4 flex flex-col items-center justify-center overflow-auto">
        {parsed.ok ? (
          imgLoadError ? (
            <div
              className="max-w-[400px] rounded-[10px] border p-4 flex items-start gap-2.5 text-[12.5px]"
              style={{
                backgroundColor: 'var(--color-error-bg)',
                borderColor: 'var(--color-error-border)',
                color: 'var(--color-error)',
              }}
            >
              <AlertCircle size={18} strokeWidth={1.8} className="shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">图片解码预览失败</div>
                <p className="m-0 mt-1" style={{ color: 'var(--color-text-primary)' }}>
                  当前 Base64 内容无法被浏览器渲染为有效图片，请检查编码是否完整或 MIME 类型是否匹配。
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 max-w-full">
              <div
                className="p-4 rounded-[10px] border max-w-full flex items-center justify-center"
                style={{
                  borderColor: 'var(--color-border-subtle)',
                  backgroundImage:
                    'linear-gradient(45deg, var(--color-bg-subtle) 25%, transparent 25%), linear-gradient(-45deg, var(--color-bg-subtle) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, var(--color-bg-subtle) 75%), linear-gradient(-45deg, transparent 75%, var(--color-bg-subtle) 75%)',
                  backgroundSize: '16px 16px',
                  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                }}
              >
                <img
                  src={parsed.dataUrl}
                  alt="Base64 预览"
                  onLoad={(e) => {
                    const img = e.currentTarget;
                    setImgLoadError(false);
                    setDimensions({ w: img.naturalWidth, h: img.naturalHeight });
                  }}
                  onError={() => {
                    setImgLoadError(true);
                    setDimensions(null);
                  }}
                  className="max-w-full max-h-[380px] object-contain rounded-[4px]"
                />
              </div>
              <div
                className="flex items-center gap-3 text-[12px] font-mono-code flex-wrap justify-center"
                style={{ color: 'var(--color-text-secondary)' }}
              >
                <span>{parsed.mime}</span>
                {dimensions && (
                  <span>
                    {dimensions.w} × {dimensions.h} px
                  </span>
                )}
                <span>原始约 {formatBytes(parsed.estimatedBytes)}</span>
              </div>
            </div>
          )
        ) : (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-full max-w-[400px] py-12 px-6 rounded-[12px] border-2 border-dashed flex flex-col items-center justify-center gap-2.5 transition-colors"
            style={{
              backgroundColor: dragging ? 'var(--color-brand-subtle)' : 'var(--color-bg-subtle)',
              borderColor: dragging ? 'var(--color-brand)' : 'var(--color-border-default)',
            }}
          >
            <div
              className="w-12 h-12 rounded-[12px] flex items-center justify-center"
              style={{ backgroundColor: 'var(--color-brand-subtle)', color: 'var(--color-brand)' }}
            >
              <ImageIcon size={24} strokeWidth={1.75} />
            </div>
            <span className="text-[14px] font-semibold" style={{ color: 'var(--color-text-primary)' }}>
              拖拽图片至此、点击选择或直接 Ctrl+V 粘贴截图
            </span>
            <span className="text-[12px]" style={{ color: 'var(--color-text-muted)' }}>
              支持 PNG / JPG / WebP / GIF / SVG · 纯本地转换零上传
            </span>
          </button>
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
        <span>支持剪贴板直接粘贴图片</span>
        <span>本地 FileReader 转换</span>
      </div>
    </div>
  );

  const rightPane = (
    <div className="h-full w-full flex flex-col min-h-0">
      <div
        className="shrink-0 min-h-[44px] sm:h-[44px] px-3.5 py-1.5 sm:py-0 border-b flex flex-wrap sm:flex-nowrap items-center justify-between gap-2"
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
          {(
            [
              { id: 'dataurl', label: 'Data URL' },
              { id: 'raw', label: '纯 Base64' },
              { id: 'html', label: '<img>' },
              { id: 'css', label: 'CSS' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={outputMode === t.id}
              onClick={() => setOutputMode(t.id)}
              className="h-[26px] px-2 rounded-[5px] text-[11.5px] font-medium transition-all"
              style={{
                backgroundColor: outputMode === t.id ? 'var(--color-bg-surface)' : 'transparent',
                color:
                  outputMode === t.id ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                boxShadow: outputMode === t.id ? 'var(--shadow-sm)' : 'none',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopy}
            className="btn-primary h-7 px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1"
          >
            <Copy size={13} strokeWidth={1.85} />
            复制
          </button>
          <button
            type="button"
            onClick={() => {
              setRawBase64('');
              setDimensions(null);
              setImgLoadError(false);
            }}
            disabled={!rawBase64}
            className="btn-ghost-action h-7 px-2 rounded-[6px] disabled:opacity-40"
            title="清空"
            aria-label="清空图片 Base64"
          >
            <Trash2 size={13} strokeWidth={1.8} />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 p-3.5 flex flex-col gap-2.5">
        {parsed.error && rawBase64.trim() && (
          <div
            className="px-3 py-2 rounded-[7px] border flex items-center gap-2 text-[12px]"
            style={{
              backgroundColor: 'var(--color-error-bg)',
              borderColor: 'var(--color-error-border)',
              color: 'var(--color-error)',
            }}
          >
            <AlertCircle size={14} strokeWidth={1.8} />
            <span>{parsed.error}</span>
          </div>
        )}
        <textarea
          value={outputMode === 'dataurl' || !parsed.ok ? rawBase64 : formattedOutput}
          readOnly={outputMode !== 'dataurl' && parsed.ok}
          onChange={(e) => {
            if (outputMode !== 'dataurl' && parsed.ok) return;
            setRawBase64(e.target.value);
          }}
          placeholder="转换后的 Base64 字符串将显示在此；您也可以直接在此粘贴 Base64、<img> 或 CSS 片段反向预览与下载图片..."
          spellCheck={false}
          className="flex-1 w-full p-3 rounded-[8px] border resize-none outline-none font-mono-code text-[12px] leading-relaxed break-all focus:border-[var(--color-brand)]"
          style={{
            backgroundColor: 'var(--color-bg-subtle)',
            borderColor: 'var(--color-border-subtle)',
            color: 'var(--color-text-primary)',
          }}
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
        <span>Base64 长度：{formattedOutput.length.toLocaleString()} 字符</span>
        <span>体积约 {formatBytes(new Blob([formattedOutput]).size)}</span>
      </div>
    </div>
  );

  return (
    <SplitPane
      left={leftPane}
      right={rightPane}
      leftLabel="图片预览"
      rightLabel="Base64 编码"
      ratio={splitRatio}
      onRatioChange={setSplitRatio}
    />
  );
}
