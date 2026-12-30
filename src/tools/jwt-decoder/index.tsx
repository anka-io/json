import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  LayoutList,
  Maximize2,
  Minimize2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { SplitPane } from '@/components/SplitPane';
import { CodeEditor } from '@/components/CodeEditor';
import { useAppStore } from '@/core/store/useAppStore';
import { copyToClipboard } from '@/core/utils/io';
import {
  decodeJwtToken,
  generateSampleJwt,
  isHmacAlgorithm,
  SAMPLE_JWT_SECRET,
  verifyJwtHmacSignature,
} from './engine/jwt';

type JwtViewMode = 'structured' | 'raw';

export default function JwtDecoderPage() {
  const splitRatio = useAppStore((s) => s.splitRatio);
  const setSplitRatio = useAppStore((s) => s.setSplitRatio);
  const pushToast = useAppStore((s) => s.pushToast);

  const [tokenInput, setTokenInput] = useState<string>('');
  const [viewMode, setViewMode] = useState<JwtViewMode>('structured');
  const [rightFullscreen, setRightFullscreen] = useState<boolean>(false);
  const [secret, setSecret] = useState<string>('');
  const [showSecret, setShowSecret] = useState<boolean>(false);
  const [secretIsBase64, setSecretIsBase64] = useState<boolean>(false);
  const [verifyState, setVerifyState] = useState<{
    supported: boolean;
    valid: boolean;
    message: string;
  } | null>(null);

  const decoded = useMemo(() => decodeJwtToken(tokenInput), [tokenInput]);

  useEffect(() => {
    let cancelled = false;
    if (decoded.status !== 'ready') {
      setVerifyState(null);
      return;
    }
    if (!secret) {
      setVerifyState(
        decoded.algorithm.toLowerCase() === 'none'
          ? {
              supported: false,
              valid: false,
              message: '警告：alg 为 "none"，表示无签名 Token，请勿用于生产鉴权',
            }
          : isHmacAlgorithm(decoded.algorithm)
            ? { supported: true, valid: false, message: '输入密钥可在浏览器本地验证 HMAC 签名' }
            : {
                supported: false,
                valid: false,
                message: `${decoded.algorithm} 为非对称/其他算法，当前本地验签支持 HS256/384/512`,
              },
      );
      return;
    }

    verifyJwtHmacSignature(
      decoded.parts.headerRaw,
      decoded.parts.payloadRaw,
      decoded.parts.signatureRaw,
      secret,
      decoded.algorithm,
      secretIsBase64,
    ).then((res) => {
      if (!cancelled) setVerifyState(res);
    });

    return () => {
      cancelled = true;
    };
  }, [decoded, secret, secretIsBase64]);

  const handleCopy = useCallback(
    async (text: string, label = '已复制到剪贴板') => {
      if (!text) {
        pushToast('warning', '当前没有可复制的内容');
        return;
      }
      const ok = await copyToClipboard(text);
      if (ok) pushToast('success', label);
      else pushToast('error', '复制失败');
    },
    [pushToast],
  );

  const handleLoadSample = async () => {
    try {
      const sample = await generateSampleJwt(SAMPLE_JWT_SECRET);
      setTokenInput(sample);
      setSecret(SAMPLE_JWT_SECRET);
      setSecretIsBase64(false);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : '生成示例 JWT 失败');
    }
  };

  const validityBadgeStyle =
    decoded.validity === 'valid'
      ? { bg: 'var(--color-success-bg)', color: 'var(--color-success)' }
      : decoded.validity === 'expired'
        ? { bg: 'var(--color-error-bg)', color: 'var(--color-error)' }
        : decoded.validity === 'not_yet_valid'
          ? { bg: 'var(--color-warning-bg)', color: 'var(--color-warning)' }
          : { bg: 'var(--color-bg-subtle)', color: 'var(--color-text-muted)' };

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
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[13px] font-semibold shrink-0" style={{ color: 'var(--color-text-primary)' }}>
            JWT Token
          </span>
          {decoded.status === 'ready' && (
            <span
              className="text-[11px] font-mono-code px-2 py-0.5 rounded-full font-medium shrink-0"
              style={{
                backgroundColor: 'var(--color-brand-subtle)',
                color: 'var(--color-brand)',
              }}
            >
              {decoded.algorithm}
            </span>
          )}
          {decoded.status === 'error' && (
            <span
              className="text-[11px] px-2 py-0.5 rounded-full font-medium shrink-0"
              style={{
                backgroundColor: 'var(--color-error-bg)',
                color: 'var(--color-error)',
              }}
            >
              格式无效
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleLoadSample}
            className="btn-surface h-7 px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1"
            title="生成带有效 HS256 签名的示例 JWT"
          >
            <Sparkles size={13} strokeWidth={1.8} style={{ color: 'var(--color-brand)' }} />
            <span>示例</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTokenInput('');
              setSecret('');
            }}
            disabled={!tokenInput}
            className="btn-ghost-action h-7 px-2 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1 disabled:opacity-40"
            title="清空"
          >
            <Trash2 size={13} strokeWidth={1.8} />
            <span className="hidden sm:inline">清空</span>
          </button>
        </div>
      </div>

      {/* Left Sub-bar (36px) — 3-part color legend */}
      <div
        className="shrink-0 h-[36px] px-3.5 border-b flex items-center justify-between gap-2 text-[11.5px] overflow-x-auto no-scrollbar"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-secondary)',
        }}
      >
        <div className="flex items-center gap-3 shrink-0">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--color-error)' }} />
            Header
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--json-number)' }} />
            Payload
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--color-brand)' }} />
            Signature
          </span>
        </div>
        <span className="hidden sm:inline text-[11px] shrink-0" style={{ color: 'var(--color-text-muted)' }}>
          自动去除 Bearer 前缀
        </span>
      </div>

      {/* Left Body: Token Textarea + Colorized Preview + HMAC Local Verifier */}
      <div className="flex-1 min-h-0 flex flex-col overflow-auto p-3.5 gap-3">
        <textarea
          value={tokenInput}
          onChange={(e) => setTokenInput(e.target.value)}
          placeholder="在此粘贴 JWT Token（支持直接粘贴 Authorization: Bearer eyJ...）..."
          spellCheck={false}
          className="w-full min-h-[150px] flex-1 p-3 rounded-[8px] border resize-none outline-none font-mono-code leading-relaxed break-all transition-colors focus:border-[var(--color-brand)]"
          style={{
            fontSize: 'var(--text-code)',
            backgroundColor: 'var(--color-bg-subtle)',
            borderColor: 'var(--color-border-subtle)',
            color: 'var(--color-text-primary)',
          }}
        />

        {/* Colorized 3-Segment Breakdown */}
        {decoded.status === 'ready' && (
          <div
            className="p-3 rounded-[8px] border font-mono-code text-[12px] leading-relaxed break-all select-all"
            style={{
              backgroundColor: 'var(--color-bg-surface)',
              borderColor: 'var(--color-border-subtle)',
            }}
          >
            <span style={{ color: 'var(--color-error)' }}>{decoded.parts.headerRaw}</span>
            <span style={{ color: 'var(--color-text-muted)' }}>.</span>
            <span style={{ color: 'var(--json-number)' }}>{decoded.parts.payloadRaw}</span>
            <span style={{ color: 'var(--color-text-muted)' }}>.</span>
            <span style={{ color: 'var(--color-brand)' }}>{decoded.parts.signatureRaw}</span>
          </div>
        )}

        {/* Local HMAC Signature Verification Box */}
        <div
          className="p-3 rounded-[8px] border flex flex-col gap-2"
          style={{
            backgroundColor: 'var(--color-bg-subtle)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="text-[12px] font-semibold inline-flex items-center gap-1.5"
              style={{ color: 'var(--color-text-primary)' }}
            >
              <KeyRound size={13} strokeWidth={1.8} style={{ color: 'var(--color-brand)' }} />
              本地签名验证（HMAC）
            </span>
            <label className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={secretIsBase64}
                onChange={(e) => setSecretIsBase64(e.target.checked)}
                className="accent-[var(--color-brand)]"
              />
              <span style={{ color: 'var(--color-text-secondary)' }}>密钥为 Base64 编码</span>
            </label>
          </div>

          <div className="relative flex items-center">
            <input
              type={showSecret ? 'text' : 'password'}
              autoComplete="off"
              spellCheck={false}
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              placeholder="输入 HMAC Secret 密钥（纯浏览器 Web Crypto 运算，不上传）"
              className="w-full h-8 pl-2.5 pr-8 rounded-[6px] border outline-none font-mono-code text-[12px] transition-colors focus:border-[var(--color-brand)]"
              style={{
                backgroundColor: 'var(--color-bg-surface)',
                borderColor: 'var(--color-border-subtle)',
                color: 'var(--color-text-primary)',
              }}
            />
            <button
              type="button"
              onClick={() => setShowSecret((s) => !s)}
              aria-label={showSecret ? '隐藏密钥' : '显示密钥'}
              title={showSecret ? '隐藏密钥' : '显示密钥'}
              className="absolute right-1 w-6 h-6 rounded-[4px] inline-flex items-center justify-center hover:bg-[var(--color-bg-hover)]"
              style={{ color: 'var(--color-text-muted)' }}
            >
              {showSecret ? <EyeOff size={13} strokeWidth={1.8} /> : <Eye size={13} strokeWidth={1.8} />}
            </button>
          </div>

          {verifyState && (
            <div
              className="text-[12px] inline-flex items-center gap-1.5 font-medium"
              style={{
                color: !secret
                  ? 'var(--color-text-muted)'
                  : verifyState.valid
                    ? 'var(--color-success)'
                    : 'var(--color-error)',
              }}
            >
              {!secret ? (
                <ShieldCheck size={14} strokeWidth={1.8} />
              ) : verifyState.valid ? (
                <CheckCircle2 size={14} strokeWidth={2} />
              ) : (
                <ShieldAlert size={14} strokeWidth={1.8} />
              )}
              <span>{verifyState.message}</span>
            </div>
          )}
        </div>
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
        <span>纯本地解码 · 凭证绝不上传</span>
        <span>{decoded.cleanedToken.length} 字符</span>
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
          <div
            className="inline-flex items-center p-0.5 rounded-[7px] shrink-0"
            style={{ backgroundColor: 'var(--color-bg-control)' }}
            role="tablist"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'structured'}
              onClick={() => setViewMode('structured')}
              className="h-[26px] px-2.5 rounded-[5px] text-[12px] font-medium inline-flex items-center gap-1 transition-all"
              style={{
                backgroundColor: viewMode === 'structured' ? 'var(--color-bg-surface)' : 'transparent',
                color:
                  viewMode === 'structured'
                    ? 'var(--color-text-primary)'
                    : 'var(--color-text-secondary)',
                boxShadow: viewMode === 'structured' ? 'var(--shadow-sm)' : 'none',
              }}
            >
              <LayoutList size={13} strokeWidth={1.8} />
              <span>结构化</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'raw'}
              onClick={() => setViewMode('raw')}
              className="h-[26px] px-2.5 rounded-[5px] text-[12px] font-medium inline-flex items-center gap-1 transition-all"
              style={{
                backgroundColor: viewMode === 'raw' ? 'var(--color-bg-surface)' : 'transparent',
                color:
                  viewMode === 'raw' ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                boxShadow: viewMode === 'raw' ? 'var(--shadow-sm)' : 'none',
              }}
            >
              <Code2 size={13} strokeWidth={1.8} />
              <span>完整 JSON</span>
            </button>
          </div>

          {decoded.status === 'ready' && (
            <span
              className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full truncate"
              style={{ backgroundColor: validityBadgeStyle.bg, color: validityBadgeStyle.color }}
            >
              <Clock size={11} strokeWidth={2} />
              {decoded.validityText}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => handleCopy(decoded.payloadJson, '已复制 Payload JSON')}
            className="btn-primary h-7 px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1"
          >
            <Copy size={13} strokeWidth={1.85} />
            <span>复制 Payload</span>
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

      {/* Right Sub-bar (36px) */}
      <div
        className="shrink-0 h-[36px] px-3.5 border-b flex items-center justify-between text-[12px]"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-secondary)',
        }}
      >
        <span className="font-mono-code text-[11.5px]">
          {decoded.status === 'ready'
            ? `alg: ${decoded.algorithm}  ·  typ: ${decoded.tokenType}`
            : 'RFC 7519 JSON Web Token'}
        </span>
        <span className="hidden sm:inline text-[11px]" style={{ color: 'var(--color-text-muted)' }}>
          UTF-8 中文无乱码 · 64位大数保真
        </span>
      </div>

      {/* Right Content Body */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {decoded.status === 'empty' ? (
          <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center">
            <div
              className="w-12 h-12 rounded-[12px] flex items-center justify-center mb-3.5"
              style={{
                backgroundColor: 'var(--color-brand-subtle)',
                color: 'var(--color-brand)',
              }}
            >
              <ShieldCheck size={24} strokeWidth={1.75} />
            </div>
            <p className="text-[14px] font-semibold m-0" style={{ color: 'var(--color-text-primary)' }}>
              纯本地安全解析 JWT Token
            </p>
            <p className="text-[12px] mt-1.5 mb-5 max-w-[360px] leading-relaxed" style={{ color: 'var(--color-text-muted)' }}>
              自动拆解 Header 与 Payload、转换 exp/iat/nbf 过期时间、支持浏览器端 Web Crypto HMAC 签名校验，绝不向任何服务器发送凭证。
            </p>
            <button
              type="button"
              onClick={handleLoadSample}
              className="btn-primary h-8 px-4 rounded-[7px] text-[13px] font-medium inline-flex items-center gap-1.5"
            >
              <Sparkles size={14} strokeWidth={1.8} />
              生成并解析示例 JWT
            </button>
          </div>
        ) : decoded.status === 'error' ? (
          <div className="p-4">
            <div
              className="rounded-[8px] border p-4 flex items-start gap-2.5"
              style={{
                backgroundColor: 'var(--color-error-bg)',
                borderColor: 'var(--color-error-border)',
              }}
            >
              <AlertCircle size={18} strokeWidth={1.8} className="shrink-0 mt-0.5" style={{ color: 'var(--color-error)' }} />
              <div>
                <h3 className="text-[13.5px] font-semibold m-0" style={{ color: 'var(--color-error)' }}>
                  JWT 解析失败
                </h3>
                <p className="text-[12.5px] mt-1 mb-0" style={{ color: 'var(--color-text-primary)' }}>
                  {decoded.error}
                </p>
              </div>
            </div>
          </div>
        ) : viewMode === 'raw' ? (
          <CodeEditor value={decoded.combinedJson} readOnly={true} />
        ) : (
          <div className="h-full w-full overflow-auto p-3.5 flex flex-col gap-3.5">
            {/* Header Section */}
            <section
              className="rounded-[8px] border overflow-hidden"
              style={{ borderColor: 'var(--color-border-subtle)' }}
            >
              <div
                className="h-[34px] px-3 border-b flex items-center justify-between"
                style={{
                  backgroundColor: 'var(--color-bg-subtle)',
                  borderColor: 'var(--color-border-subtle)',
                }}
              >
                <span className="text-[12px] font-semibold inline-flex items-center gap-1.5" style={{ color: 'var(--color-error)' }}>
                  Header（算法与类型）
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(decoded.headerJson, '已复制 Header')}
                  className="btn-ghost-action h-6 px-2 rounded-[5px] text-[11px] inline-flex items-center gap-1"
                >
                  <Copy size={11} strokeWidth={1.8} />
                  复制
                </button>
              </div>
              <pre
                className="m-0 p-3 font-mono-code leading-relaxed overflow-x-auto"
                style={{
                  fontSize: 'var(--text-code)',
                  backgroundColor: 'var(--color-bg-surface)',
                  color: 'var(--color-text-primary)',
                }}
              >
                {decoded.headerJson}
              </pre>
            </section>

            {/* Payload Section */}
            <section
              className="rounded-[8px] border overflow-hidden"
              style={{ borderColor: 'var(--color-border-subtle)' }}
            >
              <div
                className="h-[34px] px-3 border-b flex items-center justify-between"
                style={{
                  backgroundColor: 'var(--color-bg-subtle)',
                  borderColor: 'var(--color-border-subtle)',
                }}
              >
                <span className="text-[12px] font-semibold" style={{ color: 'var(--json-number)' }}>
                  Payload（载荷声明）
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(decoded.payloadJson, '已复制 Payload')}
                  className="btn-ghost-action h-6 px-2 rounded-[5px] text-[11px] inline-flex items-center gap-1"
                >
                  <Copy size={11} strokeWidth={1.8} />
                  复制
                </button>
              </div>
              <pre
                className="m-0 p-3 font-mono-code leading-relaxed overflow-x-auto"
                style={{
                  fontSize: 'var(--text-code)',
                  backgroundColor: 'var(--color-bg-surface)',
                  color: 'var(--color-text-primary)',
                }}
              >
                {decoded.payloadJson}
              </pre>
            </section>

            {/* Standard Claims & Readable Timestamps */}
            {decoded.claims.length > 0 && (
              <section
                className="rounded-[8px] border overflow-hidden"
                style={{ borderColor: 'var(--color-border-subtle)' }}
              >
                <div
                  className="h-[34px] px-3 border-b flex items-center justify-between"
                  style={{
                    backgroundColor: 'var(--color-bg-subtle)',
                    borderColor: 'var(--color-border-subtle)',
                  }}
                >
                  <span className="text-[12px] font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                    标准声明与时间解读
                  </span>
                </div>
                <div className="divide-y" style={{ borderColor: 'var(--color-border-subtle)' }}>
                  {decoded.claims.map((claim) => (
                    <div
                      key={claim.key}
                      className="px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[12px]"
                      style={{
                        backgroundColor: 'var(--color-bg-surface)',
                        borderColor: 'var(--color-border-subtle)',
                      }}
                    >
                      <div className="flex items-center gap-2">
                        <code
                          className="font-mono-code font-semibold px-1.5 py-0.5 rounded-[4px]"
                          style={{
                            backgroundColor: 'var(--color-bg-subtle)',
                            color: 'var(--color-brand)',
                          }}
                        >
                          {claim.key}
                        </code>
                        <span style={{ color: 'var(--color-text-secondary)' }}>{claim.label}</span>
                      </div>
                      <div className="font-mono-code text-[12px] flex items-center gap-2 tabular-nums-only">
                        <span style={{ color: 'var(--color-text-primary)' }}>
                          {claim.formattedTime ?? claim.rawValue}
                        </span>
                        {claim.relativeTime && (
                          <span
                            className="font-sans text-[11px] px-1.5 py-0.5 rounded-[4px]"
                            style={{
                              backgroundColor: 'var(--color-bg-subtle)',
                              color: 'var(--color-text-muted)',
                            }}
                          >
                            {claim.relativeTime}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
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
        <span>RFC 7519 标准解码</span>
        <span>Web Crypto API 本地验签</span>
      </div>
    </div>
  );

  return (
    <SplitPane
      left={leftPane}
      right={rightPane}
      leftLabel="JWT Token"
      rightLabel="解码结果"
      ratio={splitRatio}
      onRatioChange={setSplitRatio}
      rightFullscreen={rightFullscreen}
    />
  );
}
