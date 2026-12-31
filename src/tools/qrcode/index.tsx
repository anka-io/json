import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeftRight,
  Check,
  ChevronDown,
  Contact,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileCode2,
  Image as ImageIcon,
  Link2,
  Mail,
  Maximize2,
  Minimize2,
  Printer,
  QrCode,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trash2,
  Upload,
  Wifi,
  X,
} from 'lucide-react';
import { SplitPane } from '@/components/SplitPane';
import { useAppStore } from '@/core/store/useAppStore';
import { copyToClipboard, downloadTextFile, formatBytes } from '@/core/utils/io';
import {
  buildEmailPayload,
  buildVCardPayload,
  buildWifiPayload,
  parseDecodedPayload,
  SAMPLE_EMAIL_INPUT,
  SAMPLE_QR_URL,
  SAMPLE_VCARD_INPUT,
  SAMPLE_WIFI_INPUT,
  type EmailPayloadInput,
  type QrTemplateId,
  type VCardPayloadInput,
  type WifiEncryption,
  type WifiPayloadInput,
} from './engine/payload';
import { decodeQrFromFile } from './engine/qrDecoder';
import {
  computeColorContrast,
  DEFAULT_QR_OPTIONS,
  exportQrRasterBlob,
  generateQrMatrix,
  normalizeHexColor,
  QR_EXPORT_SIZES,
  renderQrSvg,
  renderQrTerminal,
  type QrEccLevel,
  type QrExportSize,
  type QrModuleStyle,
  type QrRenderOptions,
  type QrTerminalMode,
} from './engine/qrEngine';

type ToolMode = 'generate' | 'decode';
type PreviewView = 'card' | 'terminal';

const ECC_LEVELS: Array<{ id: QrEccLevel; label: string; pct: string }> = [
  { id: 'L', label: 'L', pct: '7%' },
  { id: 'M', label: 'M', pct: '15%' },
  { id: 'Q', label: 'Q', pct: '25%' },
  { id: 'H', label: 'H', pct: '30%' },
];

const MAX_LOGO_BYTES = 2 * 1024 * 1024;

function downloadBlobFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function QrCodePage() {
  const splitRatio = useAppStore((s) => s.splitRatio);
  const setSplitRatio = useAppStore((s) => s.setSplitRatio);
  const pushToast = useAppStore((s) => s.pushToast);

  const [toolMode, setToolMode] = useState<ToolMode>('generate');
  const [template, setTemplate] = useState<QrTemplateId>('text');
  const [rightFullscreen, setRightFullscreen] = useState<boolean>(false);

  // Content template states
  const [textInput, setTextInput] = useState<string>(SAMPLE_QR_URL);
  const [wifiInput, setWifiInput] = useState<WifiPayloadInput>({
    ssid: '',
    password: '',
    encryption: 'WPA',
    hidden: false,
  });
  const [showWifiPwd, setShowWifiPwd] = useState<boolean>(false);
  const [vcardInput, setVCardInput] = useState<VCardPayloadInput>({
    fullName: '',
    phone: '',
    email: '',
    org: '',
    title: '',
    url: '',
  });
  const [emailInput, setEmailInput] = useState<EmailPayloadInput>({
    to: '',
    subject: '',
    body: '',
  });

  // Visual style states
  const [options, setOptions] = useState<QrRenderOptions>(DEFAULT_QR_OPTIONS);
  const [fgDraft, setFgDraft] = useState<string>(DEFAULT_QR_OPTIONS.fgColor);
  const [bgDraft, setBgDraft] = useState<string>(DEFAULT_QR_OPTIONS.bgColor);
  const [logoName, setLogoName] = useState<string>('');

  // Right pane preview, poster card, export & terminal states
  const [previewView, setPreviewView] = useState<PreviewView>('card');
  const [showPosterText, setShowPosterText] = useState<boolean>(true);
  const [posterTitle, setPosterTitle] = useState<string>('OpenJson');
  const [posterSubtitle, setPosterSubtitle] = useState<string>('纯本地开发者工具平台 · 扫码访问');
  const [exportSize, setExportSize] = useState<QrExportSize>(512);
  const [downloadMenuOpen, setDownloadMenuOpen] = useState<boolean>(false);
  const [terminalMode, setTerminalMode] = useState<QrTerminalMode>('unicode');
  const [terminalInvert, setTerminalInvert] = useState<boolean>(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Decode mode states
  const [decodeDragging, setDecodeDragging] = useState<boolean>(false);
  const [decoding, setDecoding] = useState<boolean>(false);
  const [decodeFileMeta, setDecodeFileMeta] = useState<{
    name: string;
    size: number;
    width?: number;
    height?: number;
    previewUrl: string;
  } | null>(null);
  const [decodeText, setDecodeText] = useState<string>('');
  const [decodeVersion, setDecodeVersion] = useState<number | undefined>(undefined);
  const [decodeError, setDecodeError] = useState<string>('');
  const [revealSensitive, setRevealSensitive] = useState<boolean>(false);

  const logoInputRef = useRef<HTMLInputElement>(null);
  const decodeInputRef = useRef<HTMLInputElement>(null);
  const downloadMenuRef = useRef<HTMLDivElement>(null);
  const previewUrlRef = useRef<string | null>(null);

  // Close download popover on outside click / Esc
  useEffect(() => {
    if (!downloadMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (downloadMenuRef.current && !downloadMenuRef.current.contains(e.target as Node)) {
        setDownloadMenuOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDownloadMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onEsc);
    };
  }, [downloadMenuOpen]);

  // Cleanup object URL on unmount
  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  const payload = useMemo(() => {
    if (template === 'wifi') return buildWifiPayload(wifiInput);
    if (template === 'vcard') return buildVCardPayload(vcardInput);
    if (template === 'email') return buildEmailPayload(emailInput);
    return textInput;
  }, [template, textInput, wifiInput, vcardInput, emailInput]);

  const qrResult = useMemo(
    () =>
      generateQrMatrix(payload, {
        ecc: options.ecc,
        quietZone: options.quietZone,
        margin: options.margin,
      }),
    [payload, options.ecc, options.quietZone, options.margin],
  );

  const contrast = useMemo(
    () => computeColorContrast(options.fgColor, options.bgColor),
    [options.fgColor, options.bgColor],
  );

  const svgMarkup = useMemo(() => {
    if (qrResult.status !== 'ready' || !qrResult.matrix) return '';
    return renderQrSvg(qrResult.matrix, options, qrResult.effectiveMargin);
  }, [qrResult, options]);

  const terminalOutput = useMemo(() => {
    if (qrResult.status !== 'ready' || !qrResult.matrix) return '';
    return renderQrTerminal(qrResult.matrix, terminalMode, terminalInvert);
  }, [qrResult, terminalMode, terminalInvert]);

  const parsedDecoded = useMemo(
    () => (decodeText ? parseDecodedPayload(decodeText) : null),
    [decodeText],
  );

  const markCopied = useCallback((key: string) => {
    setCopiedKey(key);
    setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1500);
  }, []);

  const handleCopyText = useCallback(
    async (text: string, label: string, feedbackKey?: string) => {
      if (!text) {
        pushToast('warning', '当前没有可复制的内容');
        return;
      }
      const ok = await copyToClipboard(text);
      if (ok) {
        pushToast('success', label);
        if (feedbackKey) markCopied(feedbackKey);
      } else {
        pushToast('error', '复制失败');
      }
    },
    [pushToast, markCopied],
  );

  const handleCopyPngImage = useCallback(async () => {
    if (qrResult.status !== 'ready' || !qrResult.matrix) {
      pushToast('warning', '当前没有可复制的二维码');
      return;
    }
    try {
      if (
        typeof navigator === 'undefined' ||
        !navigator.clipboard ||
        typeof ClipboardItem === 'undefined'
      ) {
        pushToast('warning', '当前浏览器环境不支持复制图片，请点击「下载」保存 PNG');
        return;
      }
      const blob = await exportQrRasterBlob(
        qrResult.matrix,
        options,
        exportSize,
        'png',
        qrResult.effectiveMargin,
      );
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      pushToast('success', `已复制 ${exportSize}×${exportSize} PNG 图片到剪贴板`);
      markCopied('copy-img');
    } catch {
      pushToast('error', '图片写入剪贴板失败，请改用「下载 PNG」');
    }
  }, [qrResult, options, exportSize, pushToast, markCopied]);

  const handleDownloadSvg = () => {
    if (!svgMarkup) return;
    downloadTextFile(svgMarkup, 'openjson-qrcode.svg', 'image/svg+xml;charset=utf-8');
    setDownloadMenuOpen(false);
    pushToast('success', '已下载 openjson-qrcode.svg');
  };

  const handleDownloadRaster = async (format: 'png' | 'jpeg') => {
    if (qrResult.status !== 'ready' || !qrResult.matrix) return;
    try {
      const blob = await exportQrRasterBlob(
        qrResult.matrix,
        options,
        exportSize,
        format,
        qrResult.effectiveMargin,
      );
      const ext = format === 'jpeg' ? 'jpg' : 'png';
      downloadBlobFile(blob, `openjson-qrcode-${exportSize}px.${ext}`);
      setDownloadMenuOpen(false);
      pushToast('success', `已下载 ${exportSize}×${exportSize} ${ext.toUpperCase()}`);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : '导出图片失败');
    }
  };

  const handlePrintPoster = () => {
    if (qrResult.status !== 'ready') {
      pushToast('warning', '请先生成二维码再打印');
      return;
    }
    if (previewView !== 'card') setPreviewView('card');
    document.body.classList.add('printing-qr-card');
    const cleanup = () => {
      document.body.classList.remove('printing-qr-card');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    setTimeout(() => {
      window.print();
      setTimeout(cleanup, 1000);
    }, 60);
  };

  const handleLogoUpload = (file: File) => {
    if (!file.type.startsWith('image/')) {
      pushToast('error', '请选择图片格式的 Logo（PNG / JPG / SVG / WebP）');
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      pushToast('error', `Logo 体积过大（${formatBytes(file.size)}），建议不超过 2 MB`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const autoBoost = options.ecc !== 'H';
        setOptions((prev) => ({
          ...prev,
          logoDataUrl: reader.result as string,
          ecc: 'H',
        }));
        setLogoName(file.name);
        pushToast(
          'success',
          autoBoost
            ? `已嵌入 Logo，并自动切换容错率为 H (30%) 保障扫码成功率`
            : `已嵌入中心 Logo（${file.name}）`,
        );
      }
    };
    reader.onerror = () => pushToast('error', '读取 Logo 图片失败');
    reader.readAsDataURL(file);
  };

  const handleDecodeFile = useCallback(
    async (file: File) => {
      setDecoding(true);
      setDecodeError('');
      const res = await decodeQrFromFile(file);
      setDecoding(false);

      if (res.previewUrl) {
        if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = res.previewUrl;
        setDecodeFileMeta({
          name: file.name,
          size: file.size,
          width: res.width,
          height: res.height,
          previewUrl: res.previewUrl,
        });
      }

      if (res.ok && res.text !== undefined) {
        setDecodeText(res.text);
        setDecodeVersion(res.version);
        setDecodeError('');
        setRevealSensitive(false);
        pushToast('success', '二维码识别成功');
      } else {
        setDecodeText('');
        setDecodeVersion(undefined);
        setDecodeError(res.error ?? '未能识别二维码');
      }
    },
    [pushToast],
  );

  // Global Ctrl+V paste support in Decode mode
  useEffect(() => {
    if (toolMode !== 'decode') return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            void handleDecodeFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [toolMode, handleDecodeFile]);

  const handleLoadSample = () => {
    if (toolMode === 'decode') {
      // Generate current sample QR as PNG and run it directly through the local decoder!
      const sampleMatrix = generateQrMatrix(SAMPLE_QR_URL, {
        ecc: 'M',
        quietZone: true,
        margin: 4,
      });
      if (sampleMatrix.status === 'ready' && sampleMatrix.matrix) {
        exportQrRasterBlob(sampleMatrix.matrix, DEFAULT_QR_OPTIONS, 512, 'png', 4).then((blob) => {
          const file = new File([blob], 'sample-openjson-qr.png', { type: 'image/png' });
          void handleDecodeFile(file);
        });
      }
      return;
    }

    if (template === 'wifi') {
      setWifiInput(SAMPLE_WIFI_INPUT);
      setPosterTitle(`WiFi · ${SAMPLE_WIFI_INPUT.ssid}`);
      setPosterSubtitle('使用手机相机扫码自动连接无线网络');
    } else if (template === 'vcard') {
      setVCardInput(SAMPLE_VCARD_INPUT);
      setPosterTitle(SAMPLE_VCARD_INPUT.fullName);
      setPosterSubtitle(`${SAMPLE_VCARD_INPUT.org} · ${SAMPLE_VCARD_INPUT.title}`);
    } else if (template === 'email') {
      setEmailInput(SAMPLE_EMAIL_INPUT);
      setPosterTitle('联系我们');
      setPosterSubtitle(SAMPLE_EMAIL_INPUT.to);
    } else {
      setTextInput(SAMPLE_QR_URL);
      setPosterTitle('OpenJson');
      setPosterSubtitle('纯本地开发者工具平台 · 扫码访问');
    }
  };

  const handleClear = () => {
    if (toolMode === 'decode') {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
      setDecodeFileMeta(null);
      setDecodeText('');
      setDecodeVersion(undefined);
      setDecodeError('');
      return;
    }

    if (template === 'wifi') {
      setWifiInput({ ssid: '', password: '', encryption: 'WPA', hidden: false });
    } else if (template === 'vcard') {
      setVCardInput({ fullName: '', phone: '', email: '', org: '', title: '', url: '' });
    } else if (template === 'email') {
      setEmailInput({ to: '', subject: '', body: '' });
    } else {
      setTextInput('');
    }
  };

  const updateFgColor = (hex: string) => {
    setFgDraft(hex);
    const norm = normalizeHexColor(hex, '');
    if (norm) setOptions((prev) => ({ ...prev, fgColor: norm }));
  };

  const updateBgColor = (hex: string) => {
    setBgDraft(hex);
    const norm = normalizeHexColor(hex, '');
    if (norm) setOptions((prev) => ({ ...prev, bgColor: norm }));
  };

  const handleSwapColors = () => {
    const nextFg = options.bgColor;
    const nextBg = options.fgColor;
    setOptions((prev) => ({ ...prev, fgColor: nextFg, bgColor: nextBg }));
    setFgDraft(nextFg);
    setBgDraft(nextBg);
  };

  const handleResetColors = () => {
    setOptions((prev) => ({
      ...prev,
      fgColor: DEFAULT_QR_OPTIONS.fgColor,
      bgColor: DEFAULT_QR_OPTIONS.bgColor,
    }));
    setFgDraft(DEFAULT_QR_OPTIONS.fgColor);
    setBgDraft(DEFAULT_QR_OPTIONS.bgColor);
  };

  const inputClass =
    'w-full h-8 px-2.5 rounded-[6px] border outline-none text-[12.5px] transition-colors focus:border-[var(--color-brand)]';
  const inputStyle = {
    backgroundColor: 'var(--color-bg-surface)',
    borderColor: 'var(--color-border-subtle)',
    color: 'var(--color-text-primary)',
  };

  const leftPane = (
    <div className="h-full w-full flex flex-col min-h-0">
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
          aria-label="二维码功能切换"
        >
          <button
            type="button"
            role="tab"
            aria-selected={toolMode === 'generate'}
            title="生成二维码"
            onClick={() => setToolMode('generate')}
            className="h-[26px] px-2.5 rounded-[5px] text-[12px] font-medium inline-flex items-center gap-1 whitespace-nowrap transition-all"
            style={{
              backgroundColor:
                toolMode === 'generate' ? 'var(--color-bg-surface)' : 'transparent',
              color:
                toolMode === 'generate'
                  ? 'var(--color-text-primary)'
                  : 'var(--color-text-secondary)',
              boxShadow: toolMode === 'generate' ? 'var(--shadow-sm)' : 'none',
            }}
          >
            <QrCode size={12} strokeWidth={1.85} />
            <span>生成</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={toolMode === 'decode'}
            title="识别二维码"
            onClick={() => setToolMode('decode')}
            className="h-[26px] px-2.5 rounded-[5px] text-[12px] font-medium inline-flex items-center gap-1 whitespace-nowrap transition-all"
            style={{
              backgroundColor: toolMode === 'decode' ? 'var(--color-bg-surface)' : 'transparent',
              color:
                toolMode === 'decode'
                  ? 'var(--color-text-primary)'
                  : 'var(--color-text-secondary)',
              boxShadow: toolMode === 'decode' ? 'var(--shadow-sm)' : 'none',
            }}
          >
            <ScanLine size={12} strokeWidth={1.85} />
            <span>识别</span>
          </button>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleLoadSample}
            className="btn-surface h-7 px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1"
            title={toolMode === 'decode' ? '生成示例二维码并执行本地解码' : '填充当前模板示例'}
          >
            <Sparkles size={13} strokeWidth={1.8} style={{ color: 'var(--color-brand)' }} />
            <span>示例</span>
          </button>
          <button
            type="button"
            onClick={handleClear}
            disabled={toolMode === 'decode' ? !decodeFileMeta && !decodeText : !payload}
            aria-label="清空内容"
            title="清空内容"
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
        {toolMode === 'generate' ? (
          <div className="flex items-center gap-1 shrink-0" role="tablist" aria-label="内容模板">
            {(
              [
                { id: 'text', label: '文本 / URL', icon: Link2 },
                { id: 'wifi', label: 'WiFi', icon: Wifi },
                { id: 'vcard', label: '名片', icon: Contact },
                { id: 'email', label: '邮箱', icon: Mail },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = template === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTemplate(item.id)}
                  className="h-6 px-2 rounded-[5px] text-[11.5px] font-medium inline-flex items-center gap-1 transition-colors shrink-0"
                  style={{
                    backgroundColor: active ? 'var(--color-brand-subtle)' : 'transparent',
                    color: active ? 'var(--color-brand)' : 'var(--color-text-secondary)',
                  }}
                >
                  <Icon size={12} strokeWidth={1.85} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <span className="text-[11.5px] truncate" style={{ color: 'var(--color-text-muted)' }}>
            支持拖拽、点击上传或按 Ctrl+V 直接粘贴二维码截图
          </span>
        )}
      </div>

      {/* Left Body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3.5 flex flex-col gap-3.5">
        {toolMode === 'generate' ? (
          <>
            {/* Content Input Area */}
            {template === 'text' && (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="qr-text-input"
                  className="text-[12px] font-medium"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  网址或任意文本
                </label>
                <textarea
                  id="qr-text-input"
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  rows={4}
                  placeholder="输入网址、JSON 片段、中文或任意文本，右侧实时生成二维码..."
                  spellCheck={false}
                  className="w-full min-h-[104px] p-3 rounded-[8px] border resize-y outline-none font-mono-code leading-relaxed transition-colors focus:border-[var(--color-brand)]"
                  style={{
                    fontSize: 'var(--text-code)',
                    backgroundColor: 'var(--color-bg-subtle)',
                    borderColor: 'var(--color-border-subtle)',
                    color: 'var(--color-text-primary)',
                  }}
                />
              </div>
            )}

            {template === 'wifi' && (
              <div
                className="p-3 rounded-[8px] border flex flex-col gap-2.5"
                style={{
                  backgroundColor: 'var(--color-bg-subtle)',
                  borderColor: 'var(--color-border-subtle)',
                }}
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="flex flex-col gap-1">
                    <label className="text-[11.5px] font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                      WiFi 名称 (SSID) *
                    </label>
                    <input
                      type="text"
                      value={wifiInput.ssid}
                      onChange={(e) => setWifiInput((p) => ({ ...p, ssid: e.target.value }))}
                      placeholder="例如：Office-5G"
                      className={inputClass}
                      style={inputStyle}
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[11.5px] font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                      加密方式
                    </label>
                    <select
                      aria-label="WiFi 加密方式"
                      value={wifiInput.encryption}
                      onChange={(e) =>
                        setWifiInput((p) => ({ ...p, encryption: e.target.value as WifiEncryption }))
                      }
                      className={inputClass}
                      style={inputStyle}
                    >
                      <option value="WPA">WPA / WPA2 / WPA3</option>
                      <option value="WEP">WEP</option>
                      <option value="nopass">无密码（开放网络）</option>
                    </select>
                  </div>
                </div>

                {wifiInput.encryption !== 'nopass' && (
                  <div className="flex flex-col gap-1">
                    <label className="text-[11.5px] font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                      WiFi 密码
                    </label>
                    <div className="relative flex items-center">
                      <input
                        type={showWifiPwd ? 'text' : 'password'}
                        value={wifiInput.password}
                        onChange={(e) => setWifiInput((p) => ({ ...p, password: e.target.value }))}
                        placeholder="输入无线网络密码（纯本地编码，绝不上传）"
                        className={`${inputClass} pr-8 font-mono-code`}
                        style={inputStyle}
                      />
                      <button
                        type="button"
                        onClick={() => setShowWifiPwd((v) => !v)}
                        aria-label={showWifiPwd ? '隐藏 WiFi 密码' : '显示 WiFi 密码'}
                        title={showWifiPwd ? '隐藏密码' : '显示密码'}
                        className="absolute right-1 w-6 h-6 rounded-[4px] inline-flex items-center justify-center hover:bg-[var(--color-bg-hover)]"
                        style={{ color: 'var(--color-text-muted)' }}
                      >
                        {showWifiPwd ? <EyeOff size={13} strokeWidth={1.8} /> : <Eye size={13} strokeWidth={1.8} />}
                      </button>
                    </div>
                  </div>
                )}

                <label className="inline-flex items-center gap-1.5 text-[12px] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={Boolean(wifiInput.hidden)}
                    onChange={(e) => setWifiInput((p) => ({ ...p, hidden: e.target.checked }))}
                    className="accent-[var(--color-brand)]"
                  />
                  <span style={{ color: 'var(--color-text-secondary)' }}>隐藏 SSID 网络</span>
                </label>
              </div>
            )}

            {template === 'vcard' && (
              <div
                className="p-3 rounded-[8px] border grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                style={{
                  backgroundColor: 'var(--color-bg-subtle)',
                  borderColor: 'var(--color-border-subtle)',
                }}
              >
                <div className="flex flex-col gap-1">
                  <label className="text-[11.5px] font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                    姓名
                  </label>
                  <input
                    type="text"
                    value={vcardInput.fullName}
                    onChange={(e) => setVCardInput((p) => ({ ...p, fullName: e.target.value }))}
                    placeholder="林青"
                    className={inputClass}
                    style={inputStyle}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11.5px] font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                    手机号 / 电话
                  </label>
                  <input
                    type="tel"
                    value={vcardInput.phone}
                    onChange={(e) => setVCardInput((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="+86 138-0013-8000"
                    className={`${inputClass} font-mono-code`}
                    style={inputStyle}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11.5px] font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                    邮箱
                  </label>
                  <input
                    type="email"
                    value={vcardInput.email}
                    onChange={(e) => setVCardInput((p) => ({ ...p, email: e.target.value }))}
                    placeholder="dev@openjson.local"
                    className={inputClass}
                    style={inputStyle}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11.5px] font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                    公司 / 组织
                  </label>
                  <input
                    type="text"
                    value={vcardInput.org}
                    onChange={(e) => setVCardInput((p) => ({ ...p, org: e.target.value }))}
                    placeholder="OpenJson"
                    className={inputClass}
                    style={inputStyle}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11.5px] font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                    职位
                  </label>
                  <input
                    type="text"
                    value={vcardInput.title}
                    onChange={(e) => setVCardInput((p) => ({ ...p, title: e.target.value }))}
                    placeholder="软件工程师"
                    className={inputClass}
                    style={inputStyle}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11.5px] font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                    个人主页 / 网站
                  </label>
                  <input
                    type="url"
                    value={vcardInput.url}
                    onChange={(e) => setVCardInput((p) => ({ ...p, url: e.target.value }))}
                    placeholder="https://json.997185.xyz"
                    className={`${inputClass} font-mono-code`}
                    style={inputStyle}
                  />
                </div>
              </div>
            )}

            {template === 'email' && (
              <div
                className="p-3 rounded-[8px] border flex flex-col gap-2.5"
                style={{
                  backgroundColor: 'var(--color-bg-subtle)',
                  borderColor: 'var(--color-border-subtle)',
                }}
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="flex flex-col gap-1">
                    <label className="text-[11.5px] font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                      收件人邮箱 *
                    </label>
                    <input
                      type="email"
                      value={emailInput.to}
                      onChange={(e) => setEmailInput((p) => ({ ...p, to: e.target.value }))}
                      placeholder="hello@example.com"
                      className={inputClass}
                      style={inputStyle}
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[11.5px] font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                      邮件主题
                    </label>
                    <input
                      type="text"
                      value={emailInput.subject}
                      onChange={(e) => setEmailInput((p) => ({ ...p, subject: e.target.value }))}
                      placeholder="咨询与反馈"
                      className={inputClass}
                      style={inputStyle}
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11.5px] font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                    邮件正文
                  </label>
                  <textarea
                    rows={2}
                    value={emailInput.body}
                    onChange={(e) => setEmailInput((p) => ({ ...p, body: e.target.value }))}
                    placeholder="可选的默认邮件内容..."
                    className="w-full p-2.5 rounded-[6px] border resize-y outline-none text-[12.5px] focus:border-[var(--color-brand)]"
                    style={inputStyle}
                  />
                </div>
              </div>
            )}

            {/* Structured Template Raw Payload Preview */}
            {template !== 'text' && payload && (
              <div
                className="px-3 py-2 rounded-[7px] border text-[11.5px] font-mono-code break-all"
                style={{
                  backgroundColor: 'var(--color-bg-surface)',
                  borderColor: 'var(--color-border-subtle)',
                  color: 'var(--color-text-muted)',
                }}
              >
                <span className="font-sans font-medium mr-1.5" style={{ color: 'var(--color-text-secondary)' }}>
                  编码载荷：
                </span>
                {payload}
              </div>
            )}

            {/* Appearance & Technical Options Card */}
            <div
              className="p-3.5 rounded-[8px] border flex flex-col gap-3.5"
              style={{
                backgroundColor: 'var(--color-bg-subtle)',
                borderColor: 'var(--color-border-subtle)',
              }}
            >
              {/* Colors */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                    外观配色
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleSwapColors}
                      className="btn-ghost-action h-6 px-2 rounded-[5px] text-[11px] inline-flex items-center gap-1"
                      title="互换前景与背景色"
                    >
                      <ArrowLeftRight size={11} strokeWidth={1.8} />
                      互换
                    </button>
                    <button
                      type="button"
                      onClick={handleResetColors}
                      className="btn-ghost-action h-6 px-2 rounded-[5px] text-[11px] inline-flex items-center gap-1"
                      title="恢复默认配色"
                    >
                      <RotateCcw size={11} strokeWidth={1.8} />
                      重置
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div
                    className="h-9 px-2.5 rounded-[7px] border flex items-center justify-between gap-2"
                    style={{
                      backgroundColor: 'var(--color-bg-surface)',
                      borderColor: 'var(--color-border-subtle)',
                    }}
                  >
                    <span className="text-[11.5px] shrink-0" style={{ color: 'var(--color-text-secondary)' }}>
                      前景色
                    </span>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <input
                        type="color"
                        aria-label="选择前景色"
                        value={options.fgColor}
                        onChange={(e) => updateFgColor(e.target.value)}
                        className="w-5 h-5 rounded-[4px] border p-0 cursor-pointer bg-transparent shrink-0"
                        style={{ borderColor: 'var(--color-border-default)' }}
                      />
                      <input
                        type="text"
                        aria-label="前景色 Hex 值"
                        value={fgDraft}
                        onChange={(e) => updateFgColor(e.target.value)}
                        onBlur={() => setFgDraft(options.fgColor)}
                        className="w-[68px] bg-transparent outline-none font-mono-code text-[12px] text-right"
                        style={{ color: 'var(--color-text-primary)' }}
                      />
                    </div>
                  </div>

                  <div
                    className="h-9 px-2.5 rounded-[7px] border flex items-center justify-between gap-2"
                    style={{
                      backgroundColor: 'var(--color-bg-surface)',
                      borderColor: 'var(--color-border-subtle)',
                    }}
                  >
                    <span className="text-[11.5px] shrink-0" style={{ color: 'var(--color-text-secondary)' }}>
                      背景色
                    </span>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <input
                        type="color"
                        aria-label="选择背景色"
                        value={options.bgColor}
                        onChange={(e) => updateBgColor(e.target.value)}
                        className="w-5 h-5 rounded-[4px] border p-0 cursor-pointer bg-transparent shrink-0"
                        style={{ borderColor: 'var(--color-border-default)' }}
                      />
                      <input
                        type="text"
                        aria-label="背景色 Hex 值"
                        value={bgDraft}
                        onChange={(e) => updateBgColor(e.target.value)}
                        onBlur={() => setBgDraft(options.bgColor)}
                        className="w-[68px] bg-transparent outline-none font-mono-code text-[12px] text-right"
                        style={{ color: 'var(--color-text-primary)' }}
                      />
                    </div>
                  </div>
                </div>

                {contrast.isLowContrast && (
                  <div
                    className="px-2.5 py-1.5 rounded-[6px] text-[11.5px] flex items-center gap-1.5"
                    style={{
                      backgroundColor: 'var(--color-warning-bg)',
                      color: 'var(--color-warning)',
                    }}
                  >
                    <AlertTriangle size={13} strokeWidth={1.9} className="shrink-0" />
                    <span>当前配色对比度较低（{contrast.ratio}:1），建议 ≥ 3:1 以确保稳定扫码</span>
                  </div>
                )}
              </div>

              {/* Error Correction & Module Style */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <span className="text-[12px] font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                    容错等级 (ECC)
                  </span>
                  <div
                    className="grid grid-cols-4 p-0.5 rounded-[7px]"
                    style={{ backgroundColor: 'var(--color-bg-control)' }}
                  >
                    {ECC_LEVELS.map((lvl) => {
                      const active = options.ecc === lvl.id;
                      return (
                        <button
                          key={lvl.id}
                          type="button"
                          onClick={() => setOptions((p) => ({ ...p, ecc: lvl.id }))}
                          title={`容错等级 ${lvl.label}（可容忍约 ${lvl.pct} 遮挡）`}
                          className="h-7 rounded-[5px] text-[11.5px] font-mono-code font-medium transition-all"
                          style={{
                            backgroundColor: active ? 'var(--color-bg-surface)' : 'transparent',
                            color: active
                              ? 'var(--color-brand)'
                              : 'var(--color-text-secondary)',
                            boxShadow: active ? 'var(--shadow-sm)' : 'none',
                          }}
                        >
                          {lvl.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="text-[12px] font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                    模块样式
                  </span>
                  <div
                    className="grid grid-cols-2 p-0.5 rounded-[7px]"
                    style={{ backgroundColor: 'var(--color-bg-control)' }}
                  >
                    {(
                      [
                        { id: 'square', label: '经典方格' },
                        { id: 'rounded', label: '圆角点阵' },
                      ] as Array<{ id: QrModuleStyle; label: string }>
                    ).map((st) => {
                      const active = options.moduleStyle === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => setOptions((p) => ({ ...p, moduleStyle: st.id }))}
                          className="h-7 rounded-[5px] text-[12px] font-medium transition-all"
                          style={{
                            backgroundColor: active ? 'var(--color-bg-surface)' : 'transparent',
                            color: active
                              ? 'var(--color-text-primary)'
                              : 'var(--color-text-secondary)',
                            boxShadow: active ? 'var(--shadow-sm)' : 'none',
                          }}
                        >
                          {st.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Quiet Zone (Margin) & Center Logo */}
              <div
                className="pt-3 border-t flex flex-col gap-3"
                style={{ borderColor: 'var(--color-border-subtle)' }}
              >
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <label className="inline-flex items-center gap-2 text-[12px] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={options.quietZone}
                      onChange={(e) => setOptions((p) => ({ ...p, quietZone: e.target.checked }))}
                      className="accent-[var(--color-brand)]"
                    />
                    <span className="font-medium" style={{ color: 'var(--color-text-primary)' }}>
                      保留静区边距 (Quiet Zone)
                    </span>
                  </label>

                  {options.quietZone && (
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={1}
                        max={6}
                        value={options.margin}
                        aria-label="静区边距模块数"
                        onChange={(e) =>
                          setOptions((p) => ({ ...p, margin: Number(e.target.value) }))
                        }
                        className="w-24 accent-[var(--color-brand)]"
                      />
                      <span
                        className="text-[11.5px] font-mono-code tabular-nums-only w-10 text-right"
                        style={{ color: 'var(--color-text-muted)' }}
                      >
                        {options.margin} 格
                      </span>
                    </div>
                  )}
                </div>

                {/* Center Logo Row */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleLogoUpload(f);
                      e.target.value = '';
                    }}
                  />
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[12px] font-medium shrink-0" style={{ color: 'var(--color-text-primary)' }}>
                      中心 Logo
                    </span>
                    {options.logoDataUrl ? (
                      <div className="flex items-center gap-1.5 min-w-0">
                        <img
                          src={options.logoDataUrl}
                          alt="Logo 预览"
                          className="w-6 h-6 rounded-[4px] object-cover border shrink-0"
                          style={{ borderColor: 'var(--color-border-subtle)' }}
                        />
                        <span
                          className="text-[11.5px] truncate max-w-[110px]"
                          style={{ color: 'var(--color-text-muted)' }}
                        >
                          {logoName || '已载入'}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[11.5px]" style={{ color: 'var(--color-text-muted)' }}>
                        可选，自动启用 H 级容错
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {options.logoDataUrl && (
                      <>
                        <input
                          type="range"
                          min={15}
                          max={28}
                          value={Math.round((options.logoScale ?? 0.2) * 100)}
                          aria-label="Logo 占比"
                          title="调整中心 Logo 占比"
                          onChange={(e) =>
                            setOptions((p) => ({
                              ...p,
                              logoScale: Number(e.target.value) / 100,
                            }))
                          }
                          className="w-16 accent-[var(--color-brand)]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setOptions((p) => ({ ...p, logoDataUrl: null }));
                            setLogoName('');
                          }}
                          aria-label="移除中心 Logo"
                          title="移除中心 Logo"
                          className="btn-ghost-action w-7 h-7 rounded-[6px] inline-flex items-center justify-center"
                        >
                          <X size={13} strokeWidth={1.8} />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      className="btn-surface h-7 px-2.5 rounded-[6px] text-[11.5px] font-medium inline-flex items-center gap-1"
                    >
                      <ImageIcon size={12} strokeWidth={1.8} />
                      <span>{options.logoDataUrl ? '更换' : '上传 Logo'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : (
          /* Decode Mode Left Body */
          <div
            className="flex-1 min-h-[220px] flex flex-col"
            onDragOver={(e) => {
              e.preventDefault();
              setDecodeDragging(true);
            }}
            onDragLeave={(e) => {
              if (e.currentTarget.contains(e.relatedTarget as Node)) return;
              setDecodeDragging(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDecodeDragging(false);
              const f = e.dataTransfer.files?.[0];
              if (f) void handleDecodeFile(f);
            }}
          >
            <input
              ref={decodeInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleDecodeFile(f);
                e.target.value = '';
              }}
            />

            {decodeFileMeta ? (
              <div
                className="flex-1 rounded-[10px] border border-dashed p-5 flex flex-col items-center justify-center gap-3 text-center transition-colors"
                style={{
                  backgroundColor: decodeDragging
                    ? 'var(--color-brand-subtle)'
                    : 'var(--color-bg-subtle)',
                  borderColor: decodeDragging
                    ? 'var(--color-brand)'
                    : 'var(--color-brand-border)',
                }}
              >
                <div
                  className="p-2 rounded-[10px] border max-w-[240px]"
                  style={{
                    backgroundColor: 'var(--color-bg-surface)',
                    borderColor: 'var(--color-border-subtle)',
                  }}
                >
                  <img
                    src={decodeFileMeta.previewUrl}
                    alt="待识别二维码预览"
                    className="max-h-[200px] max-w-full object-contain rounded-[6px] block"
                  />
                </div>
                <div>
                  <div
                    className="text-[13.5px] font-semibold break-all"
                    style={{ color: 'var(--color-text-primary)' }}
                  >
                    {decodeFileMeta.name}
                  </div>
                  <div
                    className="text-[12px] mt-0.5 font-mono-code tabular-nums-only"
                    style={{ color: 'var(--color-text-muted)' }}
                  >
                    {formatBytes(decodeFileMeta.size)}
                    {decodeFileMeta.width && decodeFileMeta.height
                      ? ` · ${decodeFileMeta.width} × ${decodeFileMeta.height} px`
                      : ''}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => decodeInputRef.current?.click()}
                    className="btn-surface h-8 px-3 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1.5"
                  >
                    <Upload size={13} strokeWidth={1.8} />
                    更换图片
                  </button>
                  <button
                    type="button"
                    onClick={handleClear}
                    className="btn-ghost-action h-8 px-3 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1"
                  >
                    <X size={13} strokeWidth={1.8} />
                    清除
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => decodeInputRef.current?.click()}
                disabled={decoding}
                className="flex-1 w-full rounded-[10px] border border-dashed p-6 flex flex-col items-center justify-center gap-3 text-center transition-colors hover:border-[var(--color-brand)]"
                style={{
                  backgroundColor: decodeDragging
                    ? 'var(--color-brand-subtle)'
                    : 'var(--color-bg-subtle)',
                  borderColor: decodeDragging
                    ? 'var(--color-brand)'
                    : 'var(--color-border-default)',
                }}
              >
                <div
                  className="w-12 h-12 rounded-[10px] flex items-center justify-center"
                  style={{
                    backgroundColor: 'var(--color-brand-subtle)',
                    color: 'var(--color-brand)',
                  }}
                >
                  <ScanLine size={24} strokeWidth={1.8} />
                </div>
                <div className="text-[14px] font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                  {decoding ? '正在本地识别二维码...' : '点击上传、拖拽图片，或按 Ctrl+V 粘贴截图'}
                </div>
                <div className="text-[12px] max-w-[300px]" style={{ color: 'var(--color-text-muted)' }}>
                  支持 PNG / JPG / WebP / SVG，纯浏览器本地 Canvas + jsQR 解码，图片绝不上传
                </div>
              </button>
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
          {toolMode === 'generate'
            ? `载荷体积：${qrResult.byteLength} B`
            : decodeFileMeta
              ? `已载入：${formatBytes(decodeFileMeta.size)}`
              : '等待载入图片'}
        </span>
        <span className="inline-flex items-center gap-1">
          <ShieldCheck size={12} strokeWidth={1.8} style={{ color: 'var(--color-brand)' }} />
          纯本地运行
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
        {toolMode === 'generate' ? (
          <div
            className="inline-flex items-center p-0.5 rounded-[7px] shrink-0"
            style={{ backgroundColor: 'var(--color-bg-control)' }}
            role="tablist"
            aria-label="预览视图切换"
          >
            <button
              type="button"
              role="tab"
              aria-selected={previewView === 'card'}
              onClick={() => setPreviewView('card')}
              className="h-[26px] px-2.5 rounded-[5px] text-[12px] font-medium inline-flex items-center gap-1 transition-all"
              style={{
                backgroundColor:
                  previewView === 'card' ? 'var(--color-bg-surface)' : 'transparent',
                color:
                  previewView === 'card'
                    ? 'var(--color-text-primary)'
                    : 'var(--color-text-secondary)',
                boxShadow: previewView === 'card' ? 'var(--shadow-sm)' : 'none',
              }}
            >
              <QrCode size={12} strokeWidth={1.85} />
              <span>预览卡片</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={previewView === 'terminal'}
              onClick={() => setPreviewView('terminal')}
              className="h-[26px] px-2.5 rounded-[5px] text-[12px] font-medium inline-flex items-center gap-1 transition-all"
              style={{
                backgroundColor:
                  previewView === 'terminal' ? 'var(--color-bg-surface)' : 'transparent',
                color:
                  previewView === 'terminal'
                    ? 'var(--color-text-primary)'
                    : 'var(--color-text-secondary)',
                boxShadow: previewView === 'terminal' ? 'var(--shadow-sm)' : 'none',
              }}
            >
              <Terminal size={12} strokeWidth={1.85} />
              <span>终端字符</span>
            </button>
          </div>
        ) : (
          <span className="text-[13px] font-semibold" style={{ color: 'var(--color-text-primary)' }}>
            二维码识别结果
          </span>
        )}

        <div className="flex items-center gap-1.5 shrink-0">
          {toolMode === 'generate' ? (
            <>
              <button
                type="button"
                onClick={handlePrintPoster}
                disabled={qrResult.status !== 'ready'}
                title="打印二维码海报卡片"
                aria-label="打印二维码海报卡片"
                className="btn-surface h-7 px-2 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1 disabled:opacity-40"
              >
                <Printer size={13} strokeWidth={1.8} />
                <span className="hidden sm:inline">打印</span>
              </button>

              {previewView === 'terminal' ? (
                <button
                  type="button"
                  onClick={() =>
                    void handleCopyText(terminalOutput, '已复制终端二维码字符', 'copy-term')
                  }
                  disabled={!terminalOutput}
                  className="btn-primary h-7 px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1 disabled:opacity-40"
                >
                  {copiedKey === 'copy-term' ? (
                    <Check size={13} strokeWidth={2.2} />
                  ) : (
                    <Copy size={13} strokeWidth={1.85} />
                  )}
                  <span>复制字符</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => void handleCopyPngImage()}
                    disabled={qrResult.status !== 'ready'}
                    title="复制 PNG 图片到剪贴板"
                    className="btn-surface h-7 px-2 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1 disabled:opacity-40"
                  >
                    {copiedKey === 'copy-img' ? (
                      <Check size={13} strokeWidth={2.2} style={{ color: 'var(--color-brand)' }} />
                    ) : (
                      <Copy size={13} strokeWidth={1.8} />
                    )}
                    <span className="hidden sm:inline">复制图片</span>
                  </button>

                  {/* Multi-format Download Popover (inspired by qrcode.show) */}
                  <div ref={downloadMenuRef} className="relative">
                    <button
                      type="button"
                      disabled={qrResult.status !== 'ready'}
                      aria-expanded={downloadMenuOpen}
                      aria-haspopup="menu"
                      onClick={() => setDownloadMenuOpen((o) => !o)}
                      className="btn-primary h-7 px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1 disabled:opacity-40"
                    >
                      <Download size={13} strokeWidth={1.9} />
                      <span>下载</span>
                      <ChevronDown
                        size={12}
                        strokeWidth={2}
                        className={`transition-transform duration-150 ${downloadMenuOpen ? 'rotate-180' : ''}`}
                      />
                    </button>

                    {downloadMenuOpen && (
                      <div
                        role="menu"
                        className="absolute right-0 top-[34px] w-[248px] rounded-[10px] border p-3 flex flex-col gap-2.5"
                        style={{
                          backgroundColor: 'var(--color-bg-elevated)',
                          borderColor: 'var(--color-border-subtle)',
                          boxShadow: 'var(--shadow-lg)',
                          zIndex: 'var(--z-dropdown)',
                        }}
                      >
                        <div className="flex flex-col gap-1.5">
                          <div
                            className="text-[11px] font-semibold uppercase tracking-wide"
                            style={{ color: 'var(--color-text-muted)' }}
                          >
                            导出分辨率 (PNG / JPEG)
                          </div>
                          <div
                            className="grid grid-cols-4 p-0.5 rounded-[6px]"
                            style={{ backgroundColor: 'var(--color-bg-control)' }}
                          >
                            {QR_EXPORT_SIZES.map((sz) => (
                              <button
                                key={sz}
                                type="button"
                                onClick={() => setExportSize(sz)}
                                className="h-6 rounded-[4px] text-[11px] font-mono-code font-medium transition-all"
                                style={{
                                  backgroundColor:
                                    exportSize === sz
                                      ? 'var(--color-bg-surface)'
                                      : 'transparent',
                                  color:
                                    exportSize === sz
                                      ? 'var(--color-brand)'
                                      : 'var(--color-text-secondary)',
                                  boxShadow: exportSize === sz ? 'var(--shadow-sm)' : 'none',
                                }}
                              >
                                {sz}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div
                          className="h-[1px]"
                          style={{ backgroundColor: 'var(--color-border-subtle)' }}
                        />

                        <div className="flex flex-col gap-1">
                          <button
                            type="button"
                            role="menuitem"
                            onClick={handleDownloadSvg}
                            className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-[12.5px] font-medium transition-colors hover:bg-[var(--color-bg-hover)]"
                            style={{ color: 'var(--color-text-primary)' }}
                          >
                            <span>SVG 矢量格式</span>
                            <span
                              className="text-[10px] font-mono-code px-1.5 py-0.5 rounded-[4px]"
                              style={{
                                backgroundColor: 'var(--color-brand-subtle)',
                                color: 'var(--color-brand)',
                              }}
                            >
                              VECTOR
                            </span>
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => void handleDownloadRaster('png')}
                            className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-[12.5px] font-medium transition-colors hover:bg-[var(--color-bg-hover)]"
                            style={{ color: 'var(--color-text-primary)' }}
                          >
                            <span>PNG 高清图 ({exportSize}px)</span>
                            <span
                              className="text-[10px] font-mono-code px-1.5 py-0.5 rounded-[4px]"
                              style={{
                                backgroundColor: 'var(--color-bg-subtle)',
                                color: 'var(--color-text-muted)',
                              }}
                            >
                              RASTER
                            </span>
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => void handleDownloadRaster('jpeg')}
                            className="w-full h-8 px-2.5 rounded-[6px] flex items-center justify-between text-[12.5px] font-medium transition-colors hover:bg-[var(--color-bg-hover)]"
                            style={{ color: 'var(--color-text-primary)' }}
                          >
                            <span>JPEG 图片 ({exportSize}px)</span>
                            <span
                              className="text-[10px] font-mono-code px-1.5 py-0.5 rounded-[4px]"
                              style={{
                                backgroundColor: 'var(--color-bg-subtle)',
                                color: 'var(--color-text-muted)',
                              }}
                            >
                              RASTER
                            </span>
                          </button>
                        </div>

                        <div
                          className="h-[1px]"
                          style={{ backgroundColor: 'var(--color-border-subtle)' }}
                        />

                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setDownloadMenuOpen(false);
                            void handleCopyText(svgMarkup, '已复制 SVG 源代码');
                          }}
                          className="w-full h-7 px-2.5 rounded-[6px] flex items-center gap-1.5 text-[12px] transition-colors hover:bg-[var(--color-bg-hover)]"
                          style={{ color: 'var(--color-text-secondary)' }}
                        >
                          <FileCode2 size={13} strokeWidth={1.8} />
                          <span>复制 SVG 源代码</span>
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </>
          ) : (
            <button
              type="button"
              disabled={!decodeText}
              onClick={() => void handleCopyText(decodeText, '已复制识别内容', 'copy-decoded')}
              className="btn-primary h-7 px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1 disabled:opacity-40"
            >
              {copiedKey === 'copy-decoded' ? (
                <Check size={13} strokeWidth={2.2} />
              ) : (
                <Copy size={13} strokeWidth={1.85} />
              )}
              <span>复制文本</span>
            </button>
          )}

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

      {/* Right Sub-bar (36px) */}
      <div
        className="shrink-0 h-[36px] px-3.5 border-b flex items-center justify-between gap-2 text-[11.5px] overflow-x-auto no-scrollbar"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-muted)',
        }}
      >
        {toolMode === 'generate' ? (
          previewView === 'terminal' ? (
            <>
              <div className="flex items-center gap-2 shrink-0">
                <div
                  className="inline-flex items-center p-0.5 rounded-[5px]"
                  style={{ backgroundColor: 'var(--color-bg-control)' }}
                >
                  {(
                    [
                      { id: 'unicode', label: 'Unicode 紧凑块' },
                      { id: 'ascii', label: '经典 ASCII' },
                    ] as Array<{ id: QrTerminalMode; label: string }>
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setTerminalMode(m.id)}
                      className="h-[20px] px-2 rounded-[4px] text-[11px] font-medium transition-all"
                      style={{
                        backgroundColor:
                          terminalMode === m.id ? 'var(--color-bg-surface)' : 'transparent',
                        color:
                          terminalMode === m.id
                            ? 'var(--color-text-primary)'
                            : 'var(--color-text-secondary)',
                        boxShadow: terminalMode === m.id ? 'var(--shadow-sm)' : 'none',
                      }}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={terminalInvert}
                    onChange={(e) => setTerminalInvert(e.target.checked)}
                    className="accent-[var(--color-brand)]"
                  />
                  <span style={{ color: 'var(--color-text-secondary)' }}>深色终端反色</span>
                </label>
              </div>
              <span className="hidden sm:inline font-mono-code shrink-0">
                {terminalOutput ? `${terminalOutput.split('\n').length} 行` : ''}
              </span>
            </>
          ) : (
            <>
              <span className="font-mono-code tabular-nums-only truncate">
                {qrResult.status === 'ready' && qrResult.matrix ? (
                  <>
                    Version {qrResult.matrix.version} · {qrResult.matrix.size}×
                    {qrResult.matrix.size} · 容错 {options.ecc}
                    <span className="hidden sm:inline"> · 对比度 {contrast.ratio}:1</span>
                  </>
                ) : (
                  'ISO/IEC 18004 标准二维码'
                )}
              </span>
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none shrink-0">
                <input
                  type="checkbox"
                  checked={showPosterText}
                  onChange={(e) => setShowPosterText(e.target.checked)}
                  className="accent-[var(--color-brand)]"
                />
                <span style={{ color: 'var(--color-text-secondary)' }}>海报文字</span>
              </label>
            </>
          )
        ) : (
          <span className="font-mono-code">
            {parsedDecoded
              ? `类型：${parsedDecoded.kindLabel}${decodeVersion ? ` · Version ${decodeVersion}` : ''}`
              : '等待识别二维码图片'}
          </span>
        )}
      </div>

      {/* Right Content Body */}
      <div
        className="flex-1 min-h-0 overflow-auto p-4 flex flex-col"
        style={{ backgroundColor: 'var(--color-bg-subtle)' }}
      >
        {toolMode === 'generate' ? (
          qrResult.status === 'empty' ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
              <div
                className="w-12 h-12 rounded-[10px] flex items-center justify-center mb-3"
                style={{
                  backgroundColor: 'var(--color-brand-subtle)',
                  color: 'var(--color-brand)',
                }}
              >
                <QrCode size={24} strokeWidth={1.75} />
              </div>
              <p className="text-[14px] font-semibold m-0" style={{ color: 'var(--color-text-primary)' }}>
                输入内容实时生成二维码
              </p>
              <p
                className="text-[12px] mt-1.5 mb-4 max-w-[300px]"
                style={{ color: 'var(--color-text-muted)' }}
              >
                支持网址、WiFi、电子名片与邮箱模板，自定义配色与中心 Logo，支持打印海报卡片与多格式导出。
              </p>
              <button
                type="button"
                onClick={handleLoadSample}
                className="btn-primary h-8 px-4 rounded-[7px] text-[13px] font-medium inline-flex items-center gap-1.5"
              >
                <Sparkles size={14} strokeWidth={1.8} />
                填充示例内容
              </button>
            </div>
          ) : qrResult.status === 'error' ? (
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
                  二维码生成失败
                </div>
                <div className="text-[12.5px] mt-1" style={{ color: 'var(--color-text-primary)' }}>
                  {qrResult.error}
                </div>
              </div>
            </div>
          ) : previewView === 'terminal' ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 min-h-0">
              <div
                className="w-full max-w-[600px] rounded-[10px] border overflow-hidden flex flex-col"
                style={{
                  borderColor: 'var(--color-border-default)',
                  boxShadow: 'var(--shadow-md)',
                }}
              >
                {/* Compact Terminal Window Bar */}
                <div
                  className="h-8 px-3 border-b flex items-center justify-between text-[11.5px]"
                  style={{
                    backgroundColor: 'var(--color-bg-surface)',
                    borderColor: 'var(--color-border-subtle)',
                    color: 'var(--color-text-muted)',
                  }}
                >
                  <div className="flex items-center gap-1.5">
                    <Terminal size={12} strokeWidth={1.8} style={{ color: 'var(--color-brand)' }} />
                    <span className="font-mono-code">terminal-qr ({terminalMode})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyText(terminalOutput, '已复制终端二维码字符', 'copy-term-inner')
                    }
                    className="btn-ghost-action h-6 px-2 rounded-[4px] text-[11px] inline-flex items-center gap-1"
                  >
                    {copiedKey === 'copy-term-inner' ? (
                      <Check size={11} strokeWidth={2.2} style={{ color: 'var(--color-brand)' }} />
                    ) : (
                      <Copy size={11} strokeWidth={1.8} />
                    )}
                    <span>复制</span>
                  </button>
                </div>
                <div
                  className="p-4 overflow-auto flex justify-center"
                  style={{
                    backgroundColor: terminalInvert ? '#0b0e14' : '#ffffff',
                    color: terminalInvert ? '#f8fafc' : '#0f172a',
                  }}
                >
                  <pre className="m-0 font-mono-code text-[11px] sm:text-[12px] leading-[1.0] tracking-normal select-all whitespace-pre">
                    {terminalOutput}
                  </pre>
                </div>
              </div>
              <p className="text-[11.5px] m-0 text-center" style={{ color: 'var(--color-text-muted)' }}>
                可直接粘贴至 Terminal、README 或 CLI 日志中扫码使用（建议配合等宽字体）
              </p>
            </div>
          ) : (
            /* Printable Hero Poster Card (inspired by qrcode.show) */
            <div className="flex-1 flex flex-col items-center justify-center py-2">
              <div
                className="qr-print-surface w-full max-w-[380px] rounded-[12px] border p-5 sm:p-6 flex flex-col items-center gap-4"
                style={{
                  backgroundColor: 'var(--color-bg-surface)',
                  borderColor: 'var(--color-border-subtle)',
                  boxShadow: 'var(--shadow-md)',
                }}
              >
                {/* Crisp QR Preview Box — preserves exact chosen bgColor even in dark mode */}
                <div
                  className="w-full max-w-[272px] aspect-square rounded-[10px] border overflow-hidden flex items-center justify-center p-1"
                  style={{
                    backgroundColor: options.bgColor,
                    borderColor: 'var(--color-border-subtle)',
                  }}
                >
                  <div
                    className="w-full h-full [&>svg]:w-full [&>svg]:h-full [&>svg]:block"
                    dangerouslySetInnerHTML={{ __html: svgMarkup }}
                  />
                </div>

                {/* Inline Editable Poster Title & Subtitle */}
                {showPosterText && (
                  <div className="w-full flex flex-col items-center gap-1">
                    <input
                      type="text"
                      value={posterTitle}
                      onChange={(e) => setPosterTitle(e.target.value)}
                      placeholder="点击编辑海报标题..."
                      aria-label="打印海报标题"
                      className="w-full text-center text-[17px] font-bold bg-transparent rounded-[6px] px-2 py-0.5 border border-transparent hover:border-[var(--color-border-subtle)] focus:border-[var(--color-brand)] outline-none transition-colors"
                      style={{ color: 'var(--color-text-primary)' }}
                    />
                    <input
                      type="text"
                      value={posterSubtitle}
                      onChange={(e) => setPosterSubtitle(e.target.value)}
                      placeholder="点击编辑副标题说明（打印时自动排版）"
                      aria-label="打印海报副标题"
                      className="w-full text-center text-[12.5px] bg-transparent rounded-[6px] px-2 py-0.5 border border-transparent hover:border-[var(--color-border-subtle)] focus:border-[var(--color-brand)] outline-none transition-colors"
                      style={{ color: 'var(--color-text-secondary)' }}
                    />
                  </div>
                )}

                <div
                  className="qr-print-hide text-[11px] text-center"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  点击标题或副标题可直接编辑 · 支持一键打印海报
                </div>
              </div>
            </div>
          )
        ) : (
          /* Decode Mode Right Body */
          <div className="flex-1 flex flex-col gap-3">
            {decodeError ? (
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
                    未能识别二维码
                  </div>
                  <div className="text-[12.5px] mt-1" style={{ color: 'var(--color-text-primary)' }}>
                    {decodeError}
                  </div>
                </div>
              </div>
            ) : parsedDecoded ? (
              <>
                {/* Decoded Raw Payload Box */}
                <section
                  className="rounded-[8px] border overflow-hidden"
                  style={{
                    backgroundColor: 'var(--color-bg-surface)',
                    borderColor: 'var(--color-border-subtle)',
                  }}
                >
                  <div
                    className="h-9 px-3 border-b flex items-center justify-between gap-2"
                    style={{
                      backgroundColor: 'var(--color-bg-subtle)',
                      borderColor: 'var(--color-border-subtle)',
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="text-[11px] font-medium px-2 py-0.5 rounded-full"
                        style={{
                          backgroundColor: 'var(--color-brand-subtle)',
                          color: 'var(--color-brand)',
                        }}
                      >
                        {parsedDecoded.kindLabel}
                      </span>
                      <span className="text-[12px] font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                        原始识别文本
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {parsedDecoded.safeUrl && (
                        <a
                          href={parsedDecoded.safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-surface h-6 px-2 rounded-[5px] text-[11px] font-medium inline-flex items-center gap-1 no-underline"
                        >
                          <ExternalLink size={11} strokeWidth={1.8} />
                          打开链接
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setToolMode('generate');
                          setTemplate('text');
                          setTextInput(parsedDecoded.raw);
                          pushToast('info', '已回填到二维码生成器，可自由定制外观');
                        }}
                        className="btn-surface h-6 px-2 rounded-[5px] text-[11px] font-medium inline-flex items-center gap-1"
                      >
                        <QrCode size={11} strokeWidth={1.8} style={{ color: 'var(--color-brand)' }} />
                        重新美化生成
                      </button>
                    </div>
                  </div>
                  <pre
                    className="m-0 p-3 font-mono-code text-[12.5px] leading-relaxed whitespace-pre-wrap break-all select-all"
                    style={{ color: 'var(--color-text-primary)' }}
                  >
                    {parsedDecoded.raw}
                  </pre>
                </section>

                {/* Parsed Structured Fields */}
                {parsedDecoded.fields.length > 0 && (
                  <section
                    className="rounded-[8px] border overflow-hidden"
                    style={{
                      backgroundColor: 'var(--color-bg-surface)',
                      borderColor: 'var(--color-border-subtle)',
                    }}
                  >
                    <div
                      className="h-9 px-3 border-b flex items-center justify-between"
                      style={{
                        backgroundColor: 'var(--color-bg-subtle)',
                        borderColor: 'var(--color-border-subtle)',
                      }}
                    >
                      <span className="text-[12px] font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                        结构化字段拆解
                      </span>
                    </div>
                    <div className="divide-y" style={{ borderColor: 'var(--color-border-subtle)' }}>
                      {parsedDecoded.fields.map((field, idx) => (
                        <div
                          key={`${field.label}-${idx}`}
                          className="px-3 py-2 flex items-center justify-between gap-2 text-[12px]"
                          style={{ borderColor: 'var(--color-border-subtle)' }}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="shrink-0" style={{ color: 'var(--color-text-muted)' }}>
                              {field.label}
                            </span>
                            <code
                              className="font-mono-code truncate select-all"
                              style={{ color: 'var(--color-text-primary)' }}
                            >
                              {field.sensitive && !revealSensitive
                                ? '•'.repeat(Math.min(16, field.value.length))
                                : field.value}
                            </code>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {field.sensitive && (
                              <button
                                type="button"
                                onClick={() => setRevealSensitive((v) => !v)}
                                aria-label={revealSensitive ? '隐藏敏感字段' : '显示敏感字段'}
                                className="btn-ghost-action w-6 h-6 rounded-[4px] inline-flex items-center justify-center"
                              >
                                {revealSensitive ? (
                                  <EyeOff size={12} strokeWidth={1.8} />
                                ) : (
                                  <Eye size={12} strokeWidth={1.8} />
                                )}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopyText(field.value, `已复制${field.label}`)
                              }
                              className="btn-ghost-action h-6 px-2 rounded-[4px] text-[11px] inline-flex items-center gap-1"
                            >
                              <Copy size={11} strokeWidth={1.8} />
                              复制
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
                <div
                  className="w-12 h-12 rounded-[10px] flex items-center justify-center mb-3"
                  style={{
                    backgroundColor: 'var(--color-brand-subtle)',
                    color: 'var(--color-brand)',
                  }}
                >
                  <ScanLine size={24} strokeWidth={1.75} />
                </div>
                <p className="text-[14px] font-semibold m-0" style={{ color: 'var(--color-text-primary)' }}>
                  纯本地二维码反向解码
                </p>
                <p
                  className="text-[12px] mt-1.5 mb-4 max-w-[320px] leading-relaxed"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  上传或直接 Ctrl+V 粘贴任意二维码截图，自动识别链接、WiFi 密码与电子名片，并可一键回填重新定制样式。
                </p>
                <button
                  type="button"
                  onClick={handleLoadSample}
                  className="btn-surface h-8 px-3.5 rounded-[7px] text-[12.5px] font-medium inline-flex items-center gap-1.5"
                >
                  <Sparkles size={13} strokeWidth={1.8} style={{ color: 'var(--color-brand)' }} />
                  体验示例图片解码
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right Footer (32px) */}
      <div
        className="shrink-0 h-[32px] px-3.5 border-t flex items-center justify-between text-[12px]"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-muted)',
        }}
      >
        <span>ISO/IEC 18004 · 矢量 & 高清光栅导出</span>
        <span>{toolMode === 'generate' ? `默认导出 ${exportSize}px` : 'jsQR 本地引擎'}</span>
      </div>
    </div>
  );

  return (
    <SplitPane
      left={leftPane}
      right={rightPane}
      leftLabel="内容与样式"
      rightLabel="预览与导出"
      ratio={splitRatio}
      onRatioChange={setSplitRatio}
      rightFullscreen={rightFullscreen}
    />
  );
}
