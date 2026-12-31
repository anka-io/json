import { useCallback, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeftRight,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Maximize2,
  Minimize2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock,
} from 'lucide-react';
import { SplitPane } from '@/components/SplitPane';
import { useAppStore } from '@/core/store/useAppStore';
import { copyToClipboard, downloadTextFile, formatBytes } from '@/core/utils/io';
import {
  aesDecryptPassphrase,
  aesDecryptRaw,
  aesEncryptPassphrase,
  aesEncryptRaw,
  decodeBytes,
  encodeBytes,
  generateRandomBytes,
  getRequiredKeyLength,
  getStandardIvLength,
  PBKDF2_DEFAULT_ITERATIONS,
  SAMPLE_AES_PASSPHRASE,
  SAMPLE_AES_PLAINTEXT,
  type AesCipherEncoding,
  type AesIvEncoding,
  type AesKeyBits,
  type AesKeySource,
  type AesMode,
  type AesOperationResult,
  type AesRawEncoding,
} from './engine/aes';

type AesOperation = 'encrypt' | 'decrypt';

export default function AesCryptoPage() {
  const splitRatio = useAppStore((s) => s.splitRatio);
  const setSplitRatio = useAppStore((s) => s.setSplitRatio);
  const pushToast = useAppStore((s) => s.pushToast);

  const [operation, setOperation] = useState<AesOperation>('encrypt');
  const [keySource, setKeySource] = useState<AesKeySource>('raw');
  const [mode, setMode] = useState<AesMode>('AES-GCM');
  const [keyBits, setKeyBits] = useState<AesKeyBits>(256);

  const [inputText, setInputText] = useState<string>('');
  const [cipherEncoding, setCipherEncoding] = useState<AesCipherEncoding>('base64');

  // Raw key mode states
  const [keyEncoding, setKeyEncoding] = useState<AesRawEncoding>('hex');
  const [rawKeyInput, setRawKeyInput] = useState<string>(() =>
    encodeBytes(generateRandomBytes(32), 'hex'),
  );
  const [showKey, setShowKey] = useState<boolean>(false);

  const [ivEncoding, setIvEncoding] = useState<AesIvEncoding>('hex');
  const [ivInput, setIvInput] = useState<string>(() =>
    encodeBytes(generateRandomBytes(12), 'hex'),
  );
  const [prependIv, setPrependIv] = useState<boolean>(true);
  const [autoRefreshIv, setAutoRefreshIv] = useState<boolean>(true);

  // Passphrase mode state
  const [passphrase, setPassphrase] = useState<string>('');
  const [showPassphrase, setShowPassphrase] = useState<boolean>(false);

  // Optional GCM AAD
  const [aad, setAad] = useState<string>('');

  // Result & UI states
  const [result, setResult] = useState<AesOperationResult | null>(null);
  const [running, setRunning] = useState<boolean>(false);
  const [rightFullscreen, setRightFullscreen] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const requiredKeyLen = getRequiredKeyLength(keyBits);
  const requiredIvLen = getStandardIvLength(mode);

  const parsedRawKey = useMemo(
    () => decodeBytes(rawKeyInput, keyEncoding),
    [rawKeyInput, keyEncoding],
  );
  const parsedIv = useMemo(() => decodeBytes(ivInput, ivEncoding), [ivInput, ivEncoding]);

  const keyLengthOk = parsedRawKey.ok && parsedRawKey.bytes.length === requiredKeyLen;
  const ivLengthOk =
    parsedIv.ok &&
    (mode === 'AES-GCM' ? parsedIv.bytes.length >= 1 : parsedIv.bytes.length === requiredIvLen);

  const markCopied = (k: string) => {
    setCopiedKey(k);
    setTimeout(() => setCopiedKey((prev) => (prev === k ? null : prev)), 1400);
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

  const handleGenerateRandomKey = (bits = keyBits, enc = keyEncoding) => {
    const targetLen = getRequiredKeyLength(bits);
    const bytes = generateRandomBytes(targetLen);
    const targetEnc: AesRawEncoding = enc === 'utf8' ? 'hex' : enc;
    if (enc === 'utf8') setKeyEncoding('hex');
    setRawKeyInput(encodeBytes(bytes, targetEnc));
  };

  const handleGenerateRandomIv = (targetMode = mode, enc = ivEncoding) => {
    const len = getStandardIvLength(targetMode);
    setIvInput(encodeBytes(generateRandomBytes(len), enc));
  };

  const handleChangeMode = (nextMode: AesMode) => {
    setMode(nextMode);
    const nextIvLen = getStandardIvLength(nextMode);
    if (parsedIv.ok && parsedIv.bytes.length !== nextIvLen) {
      setIvInput(encodeBytes(generateRandomBytes(nextIvLen), ivEncoding));
    }
    setResult(null);
  };

  const handleChangeKeyBits = (nextBits: AesKeyBits) => {
    setKeyBits(nextBits);
    const nextLen = getRequiredKeyLength(nextBits);
    if (keySource === 'raw' && parsedRawKey.ok && parsedRawKey.bytes.length !== nextLen) {
      const targetEnc: AesRawEncoding = keyEncoding === 'utf8' ? 'hex' : keyEncoding;
      if (keyEncoding === 'utf8') setKeyEncoding('hex');
      setRawKeyInput(encodeBytes(generateRandomBytes(nextLen), targetEnc));
    }
    setResult(null);
  };

  const handleRun = useCallback(async () => {
    if (operation === 'encrypt' && inputText.length === 0) {
      pushToast('warning', '请输入需要加密的明文内容');
      return;
    }
    if (operation === 'decrypt' && !inputText.trim()) {
      pushToast('warning', '请输入需要解密的密文内容');
      return;
    }

    setRunning(true);
    try {
      if (keySource === 'passphrase') {
        const res =
          operation === 'encrypt'
            ? await aesEncryptPassphrase({
                plaintext: inputText,
                mode,
                keyBits,
                passphrase,
                aad: mode === 'AES-GCM' ? aad : undefined,
                outputEncoding: cipherEncoding,
              })
            : await aesDecryptPassphrase({
                ciphertext: inputText,
                passphrase,
                aad,
                inputEncoding: cipherEncoding,
              });
        setResult(res);
      } else {
        if (!parsedRawKey.ok) {
          setResult({ ok: false, error: `密钥解码失败：${parsedRawKey.error}` });
          return;
        }

        let effectiveIvBytes = parsedIv.bytes;
        if (operation === 'encrypt') {
          if (prependIv && autoRefreshIv) {
            effectiveIvBytes = generateRandomBytes(getStandardIvLength(mode));
            setIvInput(encodeBytes(effectiveIvBytes, ivEncoding));
          } else if (!parsedIv.ok) {
            setResult({ ok: false, error: `IV 解码失败：${parsedIv.error}` });
            return;
          }

          const res = await aesEncryptRaw({
            plaintext: inputText,
            mode,
            keyBits,
            keyBytes: parsedRawKey.bytes,
            ivBytes: effectiveIvBytes,
            aad: mode === 'AES-GCM' ? aad : undefined,
            outputEncoding: cipherEncoding,
            prependIv,
          });
          setResult(res);
        } else {
          if (!prependIv && !parsedIv.ok) {
            setResult({ ok: false, error: `IV 解码失败：${parsedIv.error}` });
            return;
          }
          const res = await aesDecryptRaw({
            ciphertext: inputText,
            mode,
            keyBits,
            keyBytes: parsedRawKey.bytes,
            ivBytes: effectiveIvBytes,
            aad: mode === 'AES-GCM' ? aad : undefined,
            inputEncoding: cipherEncoding,
            prependIv,
          });
          setResult(res);
        }
      }
    } finally {
      setRunning(false);
    }
  }, [
    operation,
    inputText,
    keySource,
    mode,
    keyBits,
    passphrase,
    aad,
    cipherEncoding,
    parsedRawKey,
    parsedIv,
    prependIv,
    autoRefreshIv,
    ivEncoding,
    pushToast,
  ]);

  const handleLoadSample = async () => {
    setOperation('encrypt');
    setInputText(SAMPLE_AES_PLAINTEXT);
    const sampleAad = mode === 'AES-GCM' ? 'openjson-v1' : '';
    setAad(sampleAad);

    if (keySource === 'passphrase') {
      const pwd = passphrase || SAMPLE_AES_PASSPHRASE;
      if (!passphrase) setPassphrase(pwd);
      setRunning(true);
      const res = await aesEncryptPassphrase({
        plaintext: SAMPLE_AES_PLAINTEXT,
        mode,
        keyBits,
        passphrase: pwd,
        aad: sampleAad,
        outputEncoding: cipherEncoding,
      });
      setResult(res);
      setRunning(false);
    } else {
      const keyBytes =
        parsedRawKey.ok && parsedRawKey.bytes.length === requiredKeyLen
          ? parsedRawKey.bytes
          : generateRandomBytes(requiredKeyLen);
      const ivBytes = generateRandomBytes(requiredIvLen);
      if (!keyLengthOk) {
        const enc: AesRawEncoding = keyEncoding === 'utf8' ? 'hex' : keyEncoding;
        if (keyEncoding === 'utf8') setKeyEncoding('hex');
        setRawKeyInput(encodeBytes(keyBytes, enc));
      }
      setIvInput(encodeBytes(ivBytes, ivEncoding));
      setRunning(true);
      const res = await aesEncryptRaw({
        plaintext: SAMPLE_AES_PLAINTEXT,
        mode,
        keyBits,
        keyBytes,
        ivBytes,
        aad: sampleAad,
        outputEncoding: cipherEncoding,
        prependIv,
      });
      setResult(res);
      setRunning(false);
    }
  };

  const handleSwapOutputToInput = () => {
    if (!result?.ok || result.output === undefined) return;
    const nextOp: AesOperation = operation === 'encrypt' ? 'decrypt' : 'encrypt';
    setOperation(nextOp);
    setInputText(result.output);
    setResult(null);
    pushToast('info', nextOp === 'decrypt' ? '已切至解密模式并回填密文' : '已切至加密模式并回填明文');
  };

  const showAutoDetectBanner = keySource === 'passphrase' && operation === 'decrypt';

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
          aria-label="加解密操作切换"
        >
          <button
            type="button"
            role="tab"
            aria-selected={operation === 'encrypt'}
            onClick={() => {
              setOperation('encrypt');
              setResult(null);
            }}
            className="h-[26px] px-2.5 rounded-[5px] text-[12px] font-medium inline-flex items-center gap-1 transition-all"
            style={{
              backgroundColor:
                operation === 'encrypt' ? 'var(--color-bg-surface)' : 'transparent',
              color:
                operation === 'encrypt'
                  ? 'var(--color-text-primary)'
                  : 'var(--color-text-secondary)',
              boxShadow: operation === 'encrypt' ? 'var(--shadow-sm)' : 'none',
            }}
          >
            <Lock size={12} strokeWidth={1.85} />
            <span>加密</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={operation === 'decrypt'}
            onClick={() => {
              setOperation('decrypt');
              setResult(null);
            }}
            className="h-[26px] px-2.5 rounded-[5px] text-[12px] font-medium inline-flex items-center gap-1 transition-all"
            style={{
              backgroundColor:
                operation === 'decrypt' ? 'var(--color-bg-surface)' : 'transparent',
              color:
                operation === 'decrypt'
                  ? 'var(--color-text-primary)'
                  : 'var(--color-text-secondary)',
              boxShadow: operation === 'decrypt' ? 'var(--shadow-sm)' : 'none',
            }}
          >
            <Unlock size={12} strokeWidth={1.85} />
            <span>解密</span>
          </button>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => void handleLoadSample()}
            className="btn-surface h-7 px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1"
            title="填充示例明文并执行加密"
          >
            <Sparkles size={13} strokeWidth={1.8} style={{ color: 'var(--color-brand)' }} />
            <span>示例</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setInputText('');
              setResult(null);
            }}
            disabled={!inputText && !result}
            aria-label="清空输入与结果"
            title="清空输入与结果"
            className="btn-ghost-action h-7 px-2 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1 disabled:opacity-40"
          >
            <Trash2 size={13} strokeWidth={1.8} />
          </button>
        </div>
      </div>

      {/* Left Sub-bar (36px) — Key Source + Mode + Key Bits */}
      <div
        className="shrink-0 h-[36px] px-3.5 border-b flex items-center justify-between gap-2 overflow-x-auto no-scrollbar text-[12px]"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-secondary)',
        }}
      >
        <div
          className="inline-flex items-center p-0.5 rounded-[5px] shrink-0"
          style={{ backgroundColor: 'var(--color-bg-control)' }}
          role="tablist"
          aria-label="密钥模式"
        >
          {(
            [
              { id: 'raw', label: '原始密钥' },
              { id: 'passphrase', label: '口令 PBKDF2' },
            ] as const
          ).map((src) => (
            <button
              key={src.id}
              type="button"
              role="tab"
              aria-selected={keySource === src.id}
              onClick={() => {
                setKeySource(src.id);
                setResult(null);
              }}
              className="h-[22px] px-2 rounded-[4px] text-[11px] font-medium transition-all"
              style={{
                backgroundColor:
                  keySource === src.id ? 'var(--color-bg-surface)' : 'transparent',
                color:
                  keySource === src.id
                    ? 'var(--color-brand)'
                    : 'var(--color-text-secondary)',
                boxShadow: keySource === src.id ? 'var(--shadow-sm)' : 'none',
              }}
            >
              {src.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {showAutoDetectBanner ? (
            <span className="text-[11px]" style={{ color: 'var(--color-text-muted)' }}>
              自动从信封头识别算法与位宽
            </span>
          ) : (
            <>
              <select
                aria-label="AES 加密模式"
                value={mode}
                onChange={(e) => handleChangeMode(e.target.value as AesMode)}
                className="h-6 px-1.5 rounded-[5px] border font-mono-code text-[11.5px] font-medium outline-none focus:border-[var(--color-brand)]"
                style={{
                  backgroundColor: 'var(--color-bg-surface)',
                  borderColor: 'var(--color-border-subtle)',
                  color: 'var(--color-text-primary)',
                }}
              >
                <option value="AES-GCM">AES-GCM（推荐）</option>
                <option value="AES-CBC">AES-CBC</option>
                <option value="AES-CTR">AES-CTR</option>
              </select>

              <div
                className="inline-flex items-center p-0.5 rounded-[5px]"
                style={{ backgroundColor: 'var(--color-bg-control)' }}
              >
                {([256, 128] as const).map((bits) => (
                  <button
                    key={bits}
                    type="button"
                    onClick={() => handleChangeKeyBits(bits)}
                    className="h-[20px] px-1.5 rounded-[4px] text-[11px] font-mono-code font-medium transition-all"
                    style={{
                      backgroundColor:
                        keyBits === bits ? 'var(--color-bg-surface)' : 'transparent',
                      color:
                        keyBits === bits
                          ? 'var(--color-text-primary)'
                          : 'var(--color-text-secondary)',
                      boxShadow: keyBits === bits ? 'var(--shadow-sm)' : 'none',
                    }}
                  >
                    {bits}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Left Body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3.5 flex flex-col gap-3">
        {/* Main Input Textarea */}
        <div className="flex-1 min-h-[128px] flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[11.5px]">
            <label
              htmlFor="aes-main-input"
              className="font-medium"
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {operation === 'encrypt'
                ? '明文内容（UTF-8）'
                : `待解密密文（${cipherEncoding === 'base64url' ? 'Base64URL' : cipherEncoding.toUpperCase()}）`}
            </label>
            <span className="font-mono-code text-[11px]" style={{ color: 'var(--color-text-muted)' }}>
              Ctrl + Enter 执行
            </span>
          </div>
          <textarea
            id="aes-main-input"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                void handleRun();
              }
            }}
            placeholder={
              operation === 'encrypt'
                ? '输入任意文本、JSON 或敏感配置，点击下方按钮在本地完成 AES 加密...'
                : keySource === 'passphrase'
                  ? '粘贴本工具 PBKDF2 口令模式生成的密文...'
                  : `粘贴 ${cipherEncoding === 'hex' ? 'Hex' : 'Base64'} 密文${prependIv ? '（含前置 IV）' : '（纯密文体）'}...`
            }
            spellCheck={false}
            className="flex-1 w-full min-h-[104px] p-3 rounded-[8px] border resize-none outline-none font-mono-code leading-relaxed transition-colors focus:border-[var(--color-brand)]"
            style={{
              fontSize: 'var(--text-code)',
              backgroundColor: 'var(--color-bg-subtle)',
              borderColor: 'var(--color-border-subtle)',
              color: 'var(--color-text-primary)',
            }}
          />
        </div>

        {/* Key / IV / AAD Settings Card */}
        <div
          className="shrink-0 p-3 rounded-[8px] border flex flex-col gap-3"
          style={{
            backgroundColor: 'var(--color-bg-subtle)',
            borderColor: 'var(--color-border-subtle)',
          }}
        >
          {keySource === 'raw' ? (
            <>
              {/* Raw Key Input */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    <KeyRound size={12} strokeWidth={1.9} style={{ color: 'var(--color-brand)' }} />
                    <span className="text-[12px] font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                      密钥 (Key)
                    </span>
                    <span
                      className="text-[10.5px] font-mono-code px-1.5 py-0.5 rounded-[4px] tabular-nums-only"
                      style={{
                        backgroundColor: keyLengthOk
                          ? 'var(--color-success-bg)'
                          : 'var(--color-error-bg)',
                        color: keyLengthOk ? 'var(--color-success)' : 'var(--color-error)',
                      }}
                    >
                      {parsedRawKey.ok ? `${parsedRawKey.bytes.length}/${requiredKeyLen} B` : '格式无效'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <div
                      className="inline-flex items-center p-0.5 rounded-[5px]"
                      style={{ backgroundColor: 'var(--color-bg-control)' }}
                    >
                      {(['hex', 'base64', 'utf8'] as const).map((enc) => (
                        <button
                          key={enc}
                          type="button"
                          onClick={() => setKeyEncoding(enc)}
                          className="h-[20px] px-1.5 rounded-[4px] text-[10.5px] font-mono-code font-medium transition-all"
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
                          {enc === 'utf8' ? 'UTF-8' : enc === 'hex' ? 'Hex' : 'B64'}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleGenerateRandomKey()}
                      className="btn-surface h-6 px-2 rounded-[5px] text-[11px] font-medium inline-flex items-center gap-1"
                      title={`生成随机 ${requiredKeyLen} 字节密钥`}
                    >
                      <RefreshCw size={11} strokeWidth={1.85} />
                      <span>随机</span>
                    </button>
                  </div>
                </div>

                <div className="relative flex items-center">
                  <input
                    type={showKey ? 'text' : 'password'}
                    autoComplete="off"
                    spellCheck={false}
                    value={rawKeyInput}
                    onChange={(e) => setRawKeyInput(e.target.value)}
                    placeholder={`输入 ${requiredKeyLen} 字节 ${keyEncoding.toUpperCase()} 密钥`}
                    className="w-full h-8 pl-2.5 pr-8 rounded-[6px] border outline-none font-mono-code text-[12px] transition-colors focus:border-[var(--color-brand)]"
                    style={{
                      backgroundColor: 'var(--color-bg-surface)',
                      borderColor: !keyLengthOk ? 'var(--color-error)' : 'var(--color-border-subtle)',
                      color: 'var(--color-text-primary)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    aria-label={showKey ? '隐藏密钥' : '显示密钥'}
                    title={showKey ? '隐藏密钥' : '显示密钥'}
                    className="absolute right-1 w-6 h-6 rounded-[4px] inline-flex items-center justify-center hover:bg-[var(--color-bg-hover)]"
                    style={{ color: 'var(--color-text-muted)' }}
                  >
                    {showKey ? <EyeOff size={13} strokeWidth={1.8} /> : <Eye size={13} strokeWidth={1.8} />}
                  </button>
                </div>
              </div>

              {/* IV / Nonce Input */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[12px] font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                      {mode === 'AES-GCM' ? 'Nonce / IV' : mode === 'AES-CTR' ? 'Counter (IV)' : '初始向量 (IV)'}
                    </span>
                    {operation === 'decrypt' && prependIv ? (
                      <span
                        className="text-[10.5px] px-1.5 py-0.5 rounded-[4px]"
                        style={{
                          backgroundColor: 'var(--color-brand-subtle)',
                          color: 'var(--color-brand)',
                        }}
                      >
                        自动提取前 {requiredIvLen} B
                      </span>
                    ) : (
                      <span
                        className="text-[10.5px] font-mono-code px-1.5 py-0.5 rounded-[4px] tabular-nums-only"
                        style={{
                          backgroundColor: ivLengthOk
                            ? 'var(--color-success-bg)'
                            : 'var(--color-error-bg)',
                          color: ivLengthOk ? 'var(--color-success)' : 'var(--color-error)',
                        }}
                      >
                        {parsedIv.ok ? `${parsedIv.bytes.length}/${requiredIvLen} B` : '格式无效'}
                      </span>
                    )}
                  </div>

                  {!(operation === 'decrypt' && prependIv) && (
                    <div className="flex items-center gap-1">
                      <div
                        className="inline-flex items-center p-0.5 rounded-[5px]"
                        style={{ backgroundColor: 'var(--color-bg-control)' }}
                      >
                        {(['hex', 'base64'] as const).map((enc) => (
                          <button
                            key={enc}
                            type="button"
                            onClick={() => setIvEncoding(enc)}
                            className="h-[20px] px-1.5 rounded-[4px] text-[10.5px] font-mono-code font-medium transition-all"
                            style={{
                              backgroundColor:
                                ivEncoding === enc ? 'var(--color-bg-surface)' : 'transparent',
                              color:
                                ivEncoding === enc
                                  ? 'var(--color-text-primary)'
                                  : 'var(--color-text-secondary)',
                              boxShadow: ivEncoding === enc ? 'var(--shadow-sm)' : 'none',
                            }}
                          >
                            {enc === 'hex' ? 'Hex' : 'B64'}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleGenerateRandomIv()}
                        className="btn-surface h-6 px-2 rounded-[5px] text-[11px] font-medium inline-flex items-center gap-1"
                        title={`生成随机 ${requiredIvLen} 字节 IV`}
                      >
                        <RefreshCw size={11} strokeWidth={1.85} />
                        <span>随机</span>
                      </button>
                    </div>
                  )}
                </div>

                {!(operation === 'decrypt' && prependIv) && (
                  <input
                    type="text"
                    spellCheck={false}
                    value={ivInput}
                    onChange={(e) => setIvInput(e.target.value)}
                    placeholder={`输入 ${requiredIvLen} 字节 ${ivEncoding.toUpperCase()} IV`}
                    className="w-full h-8 px-2.5 rounded-[6px] border outline-none font-mono-code text-[12px] transition-colors focus:border-[var(--color-brand)]"
                    style={{
                      backgroundColor: 'var(--color-bg-surface)',
                      borderColor: !ivLengthOk ? 'var(--color-error)' : 'var(--color-border-subtle)',
                      color: 'var(--color-text-primary)',
                    }}
                  />
                )}

                <div className="flex items-center gap-4 flex-wrap pt-0.5 text-[11.5px]">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={prependIv}
                      onChange={(e) => setPrependIv(e.target.checked)}
                      className="accent-[var(--color-brand)]"
                    />
                    <span style={{ color: 'var(--color-text-secondary)' }}>
                      IV 前置拼接（IV || 密文）
                    </span>
                  </label>

                  {operation === 'encrypt' && prependIv && (
                    <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={autoRefreshIv}
                        onChange={(e) => setAutoRefreshIv(e.target.checked)}
                        className="accent-[var(--color-brand)]"
                      />
                      <span style={{ color: 'var(--color-text-secondary)' }}>
                        加密自动刷新 IV
                      </span>
                    </label>
                  )}
                </div>
              </div>
            </>
          ) : (
            /* Passphrase Mode */
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span
                  className="text-[12px] font-semibold inline-flex items-center gap-1.5"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  <KeyRound size={12} strokeWidth={1.9} style={{ color: 'var(--color-brand)' }} />
                  加密口令（Passphrase）
                </span>
                <span
                  className="text-[10.5px] font-mono-code px-1.5 py-0.5 rounded-[4px]"
                  style={{
                    backgroundColor: 'var(--color-brand-subtle)',
                    color: 'var(--color-brand)',
                  }}
                >
                  PBKDF2-SHA256 · {(PBKDF2_DEFAULT_ITERATIONS / 1000).toFixed(0)}k 轮
                </span>
              </div>

              <div className="relative flex items-center">
                <input
                  type={showPassphrase ? 'text' : 'password'}
                  autoComplete="off"
                  spellCheck={false}
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  placeholder="输入任意长度人类可读口令（纯本地 PBKDF2 派生，绝不上传）"
                  className="w-full h-8 pl-2.5 pr-8 rounded-[6px] border outline-none font-mono-code text-[12px] transition-colors focus:border-[var(--color-brand)]"
                  style={{
                    backgroundColor: 'var(--color-bg-surface)',
                    borderColor: 'var(--color-border-subtle)',
                    color: 'var(--color-text-primary)',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassphrase((v) => !v)}
                  aria-label={showPassphrase ? '隐藏口令' : '显示口令'}
                  title={showPassphrase ? '隐藏口令' : '显示口令'}
                  className="absolute right-1 w-6 h-6 rounded-[4px] inline-flex items-center justify-center hover:bg-[var(--color-bg-hover)]"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  {showPassphrase ? <EyeOff size={13} strokeWidth={1.8} /> : <Eye size={13} strokeWidth={1.8} />}
                </button>
              </div>

              <div className="text-[11px]" style={{ color: 'var(--color-text-muted)' }}>
                自动生成 16 字节随机 Salt 与独立 IV 并封装于自包含密文内，解密时仅需同一口令。
              </div>
            </div>
          )}

          {/* Optional GCM AAD */}
          {(mode === 'AES-GCM' || showAutoDetectBanner) && (
            <div
              className="pt-2.5 border-t flex flex-col gap-1"
              style={{ borderColor: 'var(--color-border-subtle)' }}
            >
              <label
                htmlFor="aes-aad-input"
                className="text-[11.5px] font-medium"
                style={{ color: 'var(--color-text-secondary)' }}
              >
                附加认证数据 AAD（可选 · 仅 AES-GCM 生效）
              </label>
              <input
                id="aes-aad-input"
                type="text"
                spellCheck={false}
                value={aad}
                onChange={(e) => setAad(e.target.value)}
                placeholder="如请求头、租户 ID 等明文上下文（参与 AEAD 完整性校验）"
                className="w-full h-8 px-2.5 rounded-[6px] border outline-none font-mono-code text-[12px] transition-colors focus:border-[var(--color-brand)]"
                style={{
                  backgroundColor: 'var(--color-bg-surface)',
                  borderColor: 'var(--color-border-subtle)',
                  color: 'var(--color-text-primary)',
                }}
              />
            </div>
          )}
        </div>

        {/* Primary Execute Action */}
        <button
          type="button"
          disabled={running}
          onClick={() => void handleRun()}
          className="btn-primary shrink-0 h-9 rounded-[7px] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
        >
          {operation === 'encrypt' ? <Lock size={14} strokeWidth={2} /> : <Unlock size={14} strokeWidth={2} />}
          <span>
            {running
              ? keySource === 'passphrase'
                ? '正在 PBKDF2 派生并运算...'
                : '运算中...'
              : operation === 'encrypt'
                ? `执行 ${mode} 加密`
                : '执行 AES 解密'}
          </span>
        </button>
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
        <span>输入长度：{formatBytes(new TextEncoder().encode(inputText).length)}</span>
        <span className="inline-flex items-center gap-1">
          <ShieldCheck size={12} strokeWidth={1.8} style={{ color: 'var(--color-brand)' }} />
          Web Crypto · 无 ECB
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
            {operation === 'encrypt' ? '密文格式' : '密文解析'}
          </span>
          <div
            className="inline-flex items-center p-0.5 rounded-[7px] shrink-0"
            style={{ backgroundColor: 'var(--color-bg-control)' }}
            role="tablist"
            aria-label="密文编码格式"
          >
            {(
              [
                { id: 'base64', label: 'Base64' },
                { id: 'base64url', label: 'URL-Safe' },
                { id: 'hex', label: 'Hex' },
              ] as const
            ).map((fmt) => (
              <button
                key={fmt.id}
                type="button"
                role="tab"
                aria-selected={cipherEncoding === fmt.id}
                onClick={() => setCipherEncoding(fmt.id)}
                className="h-[26px] px-2 rounded-[5px] text-[11.5px] font-mono-code font-medium transition-all"
                style={{
                  backgroundColor:
                    cipherEncoding === fmt.id ? 'var(--color-bg-surface)' : 'transparent',
                  color:
                    cipherEncoding === fmt.id
                      ? 'var(--color-text-primary)'
                      : 'var(--color-text-secondary)',
                  boxShadow: cipherEncoding === fmt.id ? 'var(--shadow-sm)' : 'none',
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
            onClick={handleSwapOutputToInput}
            disabled={!result?.ok || !result.output}
            title="将输出结果回填至左侧并反转加密/解密方向"
            className="btn-surface h-7 px-2 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1 disabled:opacity-40"
          >
            <ArrowLeftRight size={13} strokeWidth={1.8} />
            <span className="hidden sm:inline">反转输入</span>
          </button>

          <button
            type="button"
            disabled={!result?.ok || !result.output}
            onClick={() =>
              void handleCopy(
                result?.output ?? '',
                operation === 'encrypt' ? '已复制加密密文' : '已复制解密明文',
                'copy-out',
              )
            }
            className="btn-primary h-7 px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1 disabled:opacity-40"
          >
            {copiedKey === 'copy-out' ? (
              <Check size={13} strokeWidth={2.2} />
            ) : (
              <Copy size={13} strokeWidth={1.85} />
            )}
            <span>复制</span>
          </button>

          <button
            type="button"
            disabled={!result?.ok || !result.output}
            onClick={() => {
              if (!result?.ok || !result.output) return;
              downloadTextFile(
                result.output,
                operation === 'encrypt' ? 'aes-encrypted.txt' : 'aes-decrypted.txt',
                'text/plain;charset=utf-8',
              );
              pushToast('success', '已下载结果文件');
            }}
            title="下载结果文本"
            aria-label="下载结果文本"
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

      {/* Right Sub-bar (36px) */}
      <div
        className="shrink-0 h-[36px] px-3.5 border-b flex items-center justify-between gap-2 text-[11.5px] tabular-nums-only"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-muted)',
        }}
      >
        <span className="font-mono-code truncate">
          {result?.ok && result.metadata
            ? `${result.metadata.mode.replace('AES-', `AES-${result.metadata.keyBits}-`)}${result.metadata.mode === 'AES-GCM' ? ' · AEAD' : ''}`
            : `${mode.replace('AES-', `AES-${keyBits}-`)}${mode === 'AES-GCM' ? ' · 认证加密' : mode === 'AES-CBC' ? ' · PKCS#7' : ' · 流式计数'}`}
        </span>
        <span className="shrink-0 font-mono-code">
          {result?.ok && result.metadata
            ? `${formatBytes(result.metadata.inputBytes)} → ${formatBytes(result.metadata.outputBytes)} · ${result.metadata.elapsedMs < 1 ? '< 1' : result.metadata.elapsedMs.toFixed(1)} ms`
            : '原生 Web Crypto'}
        </span>
      </div>

      {/* Right Body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3.5 flex flex-col gap-3">
        {!result ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
            <div
              className="w-12 h-12 rounded-[10px] flex items-center justify-center mb-3"
              style={{
                backgroundColor: 'var(--color-brand-subtle)',
                color: 'var(--color-brand)',
              }}
            >
              <ShieldCheck size={24} strokeWidth={1.75} />
            </div>
            <p className="text-[14px] font-semibold m-0" style={{ color: 'var(--color-text-primary)' }}>
              现代安全 AES 对称加解密
            </p>
            <p
              className="text-[12px] mt-1.5 mb-4 max-w-[340px] leading-relaxed"
              style={{ color: 'var(--color-text-muted)' }}
            >
              基于浏览器原生 Web Crypto API，支持 AES-GCM（推荐 AEAD + AAD）、AES-CBC 与 AES-CTR，零上传且拒绝不安全的 ECB 模式。
            </p>
            <button
              type="button"
              onClick={() => void handleLoadSample()}
              className="btn-primary h-8 px-4 rounded-[7px] text-[13px] font-medium inline-flex items-center gap-1.5"
            >
              <Sparkles size={14} strokeWidth={1.8} />
              体验示例加密
            </button>
          </div>
        ) : !result.ok ? (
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
                {operation === 'encrypt' ? '加密失败' : '解密失败'}
              </div>
              <div className="text-[12.5px] mt-1 leading-relaxed" style={{ color: 'var(--color-text-primary)' }}>
                {result.error}
              </div>
            </div>
          </div>
        ) : (
          <>
            {result.metadata?.utf8Warning && (
              <div
                className="rounded-[7px] border px-3 py-2 flex items-center gap-2 text-[12px]"
                style={{
                  backgroundColor: 'var(--color-warning-bg)',
                  borderColor: 'var(--color-border-subtle)',
                  color: 'var(--color-warning)',
                }}
              >
                <AlertTriangle size={14} strokeWidth={1.9} className="shrink-0" />
                <span>
                  解密输出包含非标准 UTF-8 字节（CTR 模式无内置认证标签，请核对密钥与 Counter 是否完全一致）
                </span>
              </div>
            )}

            <textarea
              readOnly
              value={result.output ?? ''}
              aria-label={operation === 'encrypt' ? '加密密文输出' : '解密明文输出'}
              className="flex-1 min-h-[150px] w-full p-3 rounded-[8px] border resize-none outline-none font-mono-code leading-relaxed break-all"
              style={{
                fontSize: 'var(--text-code)',
                backgroundColor: 'var(--color-bg-surface)',
                borderColor: 'var(--color-border-subtle)',
                color: 'var(--color-text-primary)',
              }}
            />

            {/* Execution Parameters & Interop Breakdown */}
            {result.metadata && (
              <section
                className="shrink-0 rounded-[8px] border overflow-hidden"
                style={{
                  backgroundColor: 'var(--color-bg-surface)',
                  borderColor: 'var(--color-border-subtle)',
                }}
              >
                <div
                  className="h-8 px-3 border-b flex items-center justify-between text-[11.5px]"
                  style={{
                    backgroundColor: 'var(--color-bg-subtle)',
                    borderColor: 'var(--color-border-subtle)',
                  }}
                >
                  <span className="font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                    本次运算参数明细
                  </span>
                  <span className="font-mono-code" style={{ color: 'var(--color-text-muted)' }}>
                    {result.metadata.keySource === 'passphrase'
                      ? `PBKDF2 · ${(result.metadata.iterations ?? PBKDF2_DEFAULT_ITERATIONS).toLocaleString()} 轮`
                      : result.metadata.prependIv
                        ? 'IV || Ciphertext'
                        : '独立 IV 模式'}
                  </span>
                </div>

                <div className="divide-y text-[12px]" style={{ borderColor: 'var(--color-border-subtle)' }}>
                  <div
                    className="px-3 py-2 flex items-center justify-between gap-2"
                    style={{ borderColor: 'var(--color-border-subtle)' }}
                  >
                    <span className="shrink-0" style={{ color: 'var(--color-text-muted)' }}>
                      IV / Nonce (Hex)
                    </span>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <code
                        className="font-mono-code text-[11.5px] truncate select-all"
                        style={{ color: 'var(--color-text-primary)' }}
                      >
                        {result.metadata.ivHex}
                      </code>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopy(result.metadata!.ivHex, '已复制 IV (Hex)', 'copy-iv')
                        }
                        className="btn-ghost-action h-6 px-1.5 rounded-[4px] text-[11px] inline-flex items-center gap-1 shrink-0"
                      >
                        {copiedKey === 'copy-iv' ? (
                          <Check size={11} strokeWidth={2.2} style={{ color: 'var(--color-brand)' }} />
                        ) : (
                          <Copy size={11} strokeWidth={1.8} />
                        )}
                        <span>复制</span>
                      </button>
                    </div>
                  </div>

                  {result.metadata.saltHex && (
                    <div
                      className="px-3 py-2 flex items-center justify-between gap-2"
                      style={{ borderColor: 'var(--color-border-subtle)' }}
                    >
                      <span className="shrink-0" style={{ color: 'var(--color-text-muted)' }}>
                        Salt (Hex)
                      </span>
                      <code
                        className="font-mono-code text-[11.5px] truncate select-all"
                        style={{ color: 'var(--color-text-primary)' }}
                      >
                        {result.metadata.saltHex}
                      </code>
                    </div>
                  )}

                  {result.metadata.mode === 'AES-GCM' && (
                    <div
                      className="px-3 py-2 flex items-center justify-between gap-2"
                      style={{ borderColor: 'var(--color-border-subtle)' }}
                    >
                      <span style={{ color: 'var(--color-text-muted)' }}>GCM 认证标签 / AAD</span>
                      <span className="font-mono-code text-[11.5px]" style={{ color: 'var(--color-text-primary)' }}>
                        128-bit Tag · AAD {result.metadata.aadUsed ? '已校验' : '未设置'}
                      </span>
                    </div>
                  )}
                </div>
              </section>
            )}
          </>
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
        <span>AES-128 / AES-256 · 零外部依赖</span>
        <span>纯本地安全运算</span>
      </div>
    </div>
  );

  return (
    <SplitPane
      left={leftPane}
      right={rightPane}
      leftLabel="输入与参数"
      rightLabel="运算结果"
      ratio={splitRatio}
      onRatioChange={setSplitRatio}
      rightFullscreen={rightFullscreen}
    />
  );
}
