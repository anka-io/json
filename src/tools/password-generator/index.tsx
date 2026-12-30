import { useCallback, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  History,
  KeyRound,
  Layers,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useAppStore } from '@/core/store/useAppStore';
import { copyToClipboard, downloadTextFile } from '@/core/utils/io';
import {
  classifyCharType,
  DEFAULT_PASSWORD_OPTIONS,
  estimatePasswordStrength,
  generatePassword,
  generatePasswordBatch,
  type PasswordOptions,
  type StrengthLevel,
} from './engine/password';

interface PresetDef {
  label: string;
  apply: (prev: PasswordOptions) => PasswordOptions;
}

const PRESETS: PresetDef[] = [
  {
    label: '标准 16 位',
    apply: (p) => ({
      ...p,
      length: 16,
      lowercase: true,
      uppercase: true,
      numbers: true,
      symbols: true,
      requireEachSelected: true,
    }),
  },
  {
    label: '长密码 24 位',
    apply: (p) => ({
      ...p,
      length: 24,
      lowercase: true,
      uppercase: true,
      numbers: true,
      symbols: true,
      requireEachSelected: true,
    }),
  },
  {
    label: '仅字母数字',
    apply: (p) => ({
      ...p,
      length: 16,
      lowercase: true,
      uppercase: true,
      numbers: true,
      symbols: false,
      requireEachSelected: true,
    }),
  },
  {
    label: 'API 密钥 32 位',
    apply: (p) => ({
      ...p,
      length: 32,
      lowercase: true,
      uppercase: true,
      numbers: true,
      symbols: false,
      excludeSimilar: true,
      requireEachSelected: true,
    }),
  },
  {
    label: '6 位 PIN',
    apply: (p) => ({
      ...p,
      length: 6,
      lowercase: false,
      uppercase: false,
      numbers: true,
      symbols: false,
      excludeSimilar: false,
    }),
  },
];

function ColorizedPassword({ value, masked }: { value: string; masked?: boolean }) {
  if (masked) {
    return (
      <span className="tracking-widest" style={{ color: 'var(--color-text-secondary)' }}>
        {'•'.repeat(Math.min(40, value.length))}
      </span>
    );
  }
  return (
    <>
      {Array.from(value).map((ch, idx) => {
        const kind = classifyCharType(ch);
        const color =
          kind === 'number'
            ? 'var(--json-number)'
            : kind === 'symbol'
              ? 'var(--json-boolean)'
              : 'var(--color-text-primary)';
        return (
          <span key={idx} style={{ color }}>
            {ch}
          </span>
        );
      })}
    </>
  );
}

const STRENGTH_COLOR: Record<StrengthLevel, string> = {
  weak: 'var(--color-error)',
  fair: 'var(--color-warning)',
  good: 'var(--color-info)',
  strong: 'var(--color-brand)',
  very_strong: 'var(--color-success)',
};

export default function PasswordGeneratorPage() {
  const pushToast = useAppStore((s) => s.pushToast);

  const [options, setOptions] = useState<PasswordOptions>(DEFAULT_PASSWORD_OPTIONS);
  const [lengthDraft, setLengthDraft] = useState<string>(String(DEFAULT_PASSWORD_OPTIONS.length));
  const [password, setPassword] = useState<string>(() => generatePassword(DEFAULT_PASSWORD_OPTIONS));
  const [masked, setMasked] = useState<boolean>(false);
  const [copiedMain, setCopiedMain] = useState<boolean>(false);

  // Ephemeral in-memory session history (max 10, cleared automatically on page refresh)
  const [sessionHistory, setSessionHistory] = useState<string[]>(() => [password]);
  const [rightTab, setRightTab] = useState<'history' | 'batch'>('history');
  const [batchCount, setBatchCount] = useState<number>(10);
  const [batchSeed, setBatchSeed] = useState<number>(0);

  const strength = useMemo(() => estimatePasswordStrength(options), [options]);

  const batchPasswords = useMemo(
    () => generatePasswordBatch(options, batchCount),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [options, batchCount, batchSeed],
  );

  const regenerateWithOptions = useCallback((nextOpts: PasswordOptions) => {
    setOptions(nextOpts);
    setLengthDraft(String(nextOpts.length));
    const nextPwd = generatePassword(nextOpts);
    setPassword(nextPwd);
    if (nextPwd) {
      setSessionHistory((prev) => [nextPwd, ...prev.filter((p) => p !== nextPwd)].slice(0, 10));
    }
  }, []);

  const handleRegenerate = () => {
    const nextPwd = generatePassword(options);
    setPassword(nextPwd);
    if (nextPwd) {
      setSessionHistory((prev) => [nextPwd, ...prev.filter((p) => p !== nextPwd)].slice(0, 10));
    }
    setBatchSeed((s) => s + 1);
  };

  const handleCopy = async (text: string, label = '已复制密码', isMain = false) => {
    if (!text) return;
    const ok = await copyToClipboard(text);
    if (ok) {
      pushToast('success', label);
      if (isMain) {
        setCopiedMain(true);
        setTimeout(() => setCopiedMain(false), 1400);
      }
    }
  };

  const toggleCharType = (key: 'lowercase' | 'uppercase' | 'numbers' | 'symbols') => {
    const next = { ...options, [key]: !options[key] };
    // Prevent unchecking all 4 character types
    if (!next.lowercase && !next.uppercase && !next.numbers && !next.symbols) {
      pushToast('warning', '至少需要勾选一种字符类型');
      return;
    }
    regenerateWithOptions(next);
  };

  const cardStyle = {
    backgroundColor: 'var(--color-bg-surface)',
    borderColor: 'var(--color-border-subtle)',
    boxShadow: 'var(--shadow-card)',
  };

  const barColor = STRENGTH_COLOR[strength.level];

  return (
    <div
      className="h-full w-full overflow-y-auto"
      style={{ padding: 'var(--canvas-padding)' }}
    >
      <div className="max-w-[1160px] mx-auto flex flex-col gap-3.5">
        {/* Top Hero Password Display Card */}
        <section className="rounded-[10px] border overflow-hidden" style={cardStyle}>
          <div
            className="min-h-[44px] sm:h-[44px] px-4 py-2 sm:py-0 border-b flex flex-wrap sm:flex-nowrap items-center justify-between gap-2"
            style={{ borderColor: 'var(--color-border-subtle)' }}
          >
            <div className="flex items-center gap-2">
              <KeyRound size={15} strokeWidth={1.85} style={{ color: 'var(--color-brand)' }} />
              <span className="text-[13px] font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                随机密码生成器
              </span>
              <span
                className="hidden sm:inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full"
                style={{
                  backgroundColor: 'var(--color-brand-subtle)',
                  color: 'var(--color-brand)',
                }}
              >
                <ShieldCheck size={11} strokeWidth={2} />
                Web Crypto 本地生成
              </span>
            </div>

            {/* Quick Presets */}
            <div className="flex items-center gap-1 flex-wrap">
              {PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => regenerateWithOptions(preset.apply(options))}
                  className="btn-surface h-6 px-2 rounded-full text-[11px] font-medium whitespace-nowrap"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 sm:p-5 flex flex-col gap-3.5">
            {/* Hero Password Box + Primary Actions */}
            <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
              <div
                className="flex-1 min-w-0 min-h-[54px] px-4 py-2.5 rounded-[9px] border flex items-center justify-between gap-3"
                style={{
                  backgroundColor: 'var(--color-bg-subtle)',
                  borderColor: 'var(--color-border-default)',
                }}
              >
                <div className="font-mono-code text-[18px] sm:text-[21px] font-semibold tracking-wide break-all select-all leading-snug">
                  {password ? (
                    <ColorizedPassword value={password} masked={masked} />
                  ) : (
                    <span style={{ color: 'var(--color-text-muted)' }}>请选择至少一种字符集</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setMasked((m) => !m)}
                  title={masked ? '显示密码明文' : '隐藏密码明文'}
                  aria-label={masked ? '显示密码明文' : '隐藏密码明文'}
                  className="btn-ghost-action w-8 h-8 rounded-[6px] inline-flex items-center justify-center shrink-0"
                >
                  {masked ? <Eye size={16} strokeWidth={1.8} /> : <EyeOff size={16} strokeWidth={1.8} />}
                </button>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleCopy(password, '已复制密码到剪贴板', true)}
                  disabled={!password}
                  className="btn-primary flex-1 md:flex-none h-[44px] md:h-[54px] px-5 rounded-[9px] text-[13.5px] font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-40"
                >
                  {copiedMain ? <Check size={16} strokeWidth={2.2} /> : <Copy size={16} strokeWidth={1.9} />}
                  <span>{copiedMain ? '已复制' : '复制密码'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleRegenerate}
                  title="重新生成新密码"
                  className="btn-surface h-[44px] md:h-[54px] px-4 rounded-[9px] text-[13px] font-medium inline-flex items-center justify-center gap-1.5"
                >
                  <RefreshCw size={15} strokeWidth={1.9} />
                  <span>换一个</span>
                </button>
              </div>
            </div>

            {/* Entropy & Strength Bar */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2 text-[12px] flex-wrap">
                <div className="flex items-center gap-2">
                  <span style={{ color: 'var(--color-text-secondary)' }}>随机强度估算：</span>
                  <span className="font-mono-code font-semibold tabular-nums-only" style={{ color: barColor }}>
                    约 {strength.bits} 比特 · {strength.label}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-[11.5px]" style={{ color: 'var(--color-text-muted)' }}>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--color-text-primary)' }} />
                    字母
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--json-number)' }} />
                    数字
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--json-boolean)' }} />
                    符号
                  </span>
                  <span className="hidden sm:inline font-mono-code">字符空间 {strength.poolSize}</span>
                </div>
              </div>
              <div
                className="h-1.5 w-full rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--color-bg-control)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-200"
                  style={{ width: `${strength.percent}%`, backgroundColor: barColor }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Bottom 2-Column Configuration + Ephemeral History / Batch */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
          {/* Left Rules Card (7 cols) */}
          <section className="lg:col-span-7 rounded-[10px] border overflow-hidden" style={cardStyle}>
            <div
              className="h-[44px] px-4 border-b flex items-center justify-between"
              style={{ borderColor: 'var(--color-border-subtle)' }}
            >
              <span className="text-[13px] font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                生成规则与过滤设置
              </span>
              <span className="text-[11.5px] font-mono-code tabular-nums-only" style={{ color: 'var(--color-text-muted)' }}>
                当前长度 {options.length} 位
              </span>
            </div>

            <div className="p-4 flex flex-col gap-4">
              {/* Length Slider & Quick Buttons */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                    密码长度（4 ~ 128 位）
                  </span>
                  <input
                    type="number"
                    min={4}
                    max={128}
                    value={lengthDraft}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setLengthDraft(raw);
                      if (!raw.trim()) return;
                      const parsed = Number(raw);
                      if (Number.isInteger(parsed) && parsed >= 4 && parsed <= 128) {
                        const nextOpts = { ...options, length: parsed };
                        setOptions(nextOpts);
                        const nextPwd = generatePassword(nextOpts);
                        setPassword(nextPwd);
                        if (nextPwd) {
                          setSessionHistory((prev) =>
                            [nextPwd, ...prev.filter((p) => p !== nextPwd)].slice(0, 10),
                          );
                        }
                      }
                    }}
                    onBlur={() => {
                      const parsed = Math.floor(Number(lengthDraft));
                      const clamped = Number.isFinite(parsed)
                        ? Math.max(4, Math.min(128, parsed))
                        : options.length;
                      regenerateWithOptions({ ...options, length: clamped });
                    }}
                    aria-label="密码长度"
                    className="w-16 h-7 px-2 rounded-[6px] border font-mono-code text-[12.5px] text-center outline-none focus:border-[var(--color-brand)]"
                    style={{
                      backgroundColor: 'var(--color-bg-subtle)',
                      borderColor: 'var(--color-border-subtle)',
                      color: 'var(--color-text-primary)',
                    }}
                  />
                </div>
                <input
                  type="range"
                  min={4}
                  max={64}
                  value={Math.min(64, options.length)}
                  onChange={(e) =>
                    regenerateWithOptions({ ...options, length: Number(e.target.value) })
                  }
                  className="w-full accent-[var(--color-brand)]"
                />
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[8, 12, 16, 20, 24, 32, 64].map((len) => (
                    <button
                      key={len}
                      type="button"
                      onClick={() => regenerateWithOptions({ ...options, length: len })}
                      className="btn-surface h-6 px-2.5 rounded-[5px] text-[11.5px] font-mono-code"
                      style={
                        options.length === len
                          ? {
                              borderColor: 'var(--color-brand)',
                              color: 'var(--color-brand)',
                              backgroundColor: 'var(--color-brand-subtle)',
                            }
                          : undefined
                      }
                    >
                      {len} 位
                    </button>
                  ))}
                </div>
              </div>

              {/* Character Types 2x2 Grid */}
              <div className="flex flex-col gap-2">
                <span className="text-[12.5px] font-medium" style={{ color: 'var(--color-text-secondary)' }}>
                  包含字符类型
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { key: 'lowercase', title: '小写字母', sample: 'a - z' },
                      { key: 'uppercase', title: '大写字母', sample: 'A - Z' },
                      { key: 'numbers', title: '数字', sample: '0 - 9' },
                      { key: 'symbols', title: '特殊符号', sample: '!@#$%^&*' },
                    ] as const
                  ).map((item) => {
                    const checked = options[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => toggleCharType(item.key)}
                        className="p-2.5 rounded-[8px] border text-left flex items-center justify-between gap-2 transition-all"
                        style={{
                          backgroundColor: checked ? 'var(--color-brand-subtle)' : 'var(--color-bg-subtle)',
                          borderColor: checked ? 'var(--color-brand)' : 'var(--color-border-subtle)',
                        }}
                      >
                        <div>
                          <div
                            className="text-[12.5px] font-semibold"
                            style={{ color: checked ? 'var(--color-brand)' : 'var(--color-text-primary)' }}
                          >
                            {item.title}
                          </div>
                          <div className="font-mono-code text-[11px] mt-0.5" style={{ color: 'var(--color-text-muted)' }}>
                            {item.sample}
                          </div>
                        </div>
                        <span
                          className="w-4 h-4 rounded-[4px] border inline-flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: checked ? 'var(--color-brand)' : 'transparent',
                            borderColor: checked ? 'var(--color-brand)' : 'var(--color-border-default)',
                            color: 'var(--color-text-inverse)',
                          }}
                        >
                          {checked && <Check size={11} strokeWidth={2.6} />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Advanced Rules */}
              <div
                className="p-3 rounded-[8px] border flex flex-col gap-2.5"
                style={{
                  backgroundColor: 'var(--color-bg-subtle)',
                  borderColor: 'var(--color-border-subtle)',
                }}
              >
                <label className="flex items-center justify-between gap-3 text-[12.5px] cursor-pointer select-none">
                  <div>
                    <div className="font-medium" style={{ color: 'var(--color-text-primary)' }}>
                      排除易混淆字符
                    </div>
                    <div className="text-[11px] font-mono-code" style={{ color: 'var(--color-text-muted)' }}>
                      过滤 0、O、o、1、I、l、| 避免人工误读
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={options.excludeSimilar}
                    onChange={(e) =>
                      regenerateWithOptions({ ...options, excludeSimilar: e.target.checked })
                    }
                    className="w-4 h-4 accent-[var(--color-brand)] shrink-0"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 text-[12.5px] cursor-pointer select-none">
                  <div>
                    <div className="font-medium" style={{ color: 'var(--color-text-primary)' }}>
                      每种已选字符至少出现一次
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--color-text-muted)' }}>
                      确保符合严格复杂度校验（大小写+数字+符号均衡分布）
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={options.requireEachSelected}
                    onChange={(e) =>
                      regenerateWithOptions({ ...options, requireEachSelected: e.target.checked })
                    }
                    className="w-4 h-4 accent-[var(--color-brand)] shrink-0"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 text-[12.5px] cursor-pointer select-none">
                  <div>
                    <div className="font-medium" style={{ color: 'var(--color-text-primary)' }}>
                      不以特殊符号开头
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--color-text-muted)' }}>
                      避免 CLI 参数或配置文件解析歧义
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(options.noLeadingSymbol)}
                    onChange={(e) =>
                      regenerateWithOptions({ ...options, noLeadingSymbol: e.target.checked })
                    }
                    className="w-4 h-4 accent-[var(--color-brand)] shrink-0"
                  />
                </label>

                {/* Custom Exclude Input */}
                <div className="pt-1 flex items-center justify-between gap-3">
                  <span className="text-[12px] shrink-0" style={{ color: 'var(--color-text-secondary)' }}>
                    自定义排除字符
                  </span>
                  <input
                    type="text"
                    value={options.customExclude ?? ''}
                    onChange={(e) =>
                      regenerateWithOptions({ ...options, customExclude: e.target.value })
                    }
                    placeholder="如 &quot;'\\`"
                    className="w-[180px] h-7 px-2 rounded-[6px] border font-mono-code text-[12px] outline-none focus:border-[var(--color-brand)]"
                    style={{
                      backgroundColor: 'var(--color-bg-surface)',
                      borderColor: 'var(--color-border-subtle)',
                      color: 'var(--color-text-primary)',
                    }}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Right Ephemeral Session History & Batch Card (5 cols) */}
          <section className="lg:col-span-5 rounded-[10px] border overflow-hidden flex flex-col" style={cardStyle}>
            <div
              className="h-[44px] px-3.5 border-b flex items-center justify-between gap-2"
              style={{ borderColor: 'var(--color-border-subtle)' }}
            >
              <div
                className="inline-flex items-center p-0.5 rounded-[7px]"
                style={{ backgroundColor: 'var(--color-bg-control)' }}
                role="tablist"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={rightTab === 'history'}
                  onClick={() => setRightTab('history')}
                  className="h-[26px] px-2.5 rounded-[5px] text-[12px] font-medium inline-flex items-center gap-1 transition-all"
                  style={{
                    backgroundColor: rightTab === 'history' ? 'var(--color-bg-surface)' : 'transparent',
                    color:
                      rightTab === 'history' ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                    boxShadow: rightTab === 'history' ? 'var(--shadow-sm)' : 'none',
                  }}
                >
                  <History size={12} strokeWidth={1.8} />
                  <span>最近记录 ({sessionHistory.length})</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={rightTab === 'batch'}
                  onClick={() => setRightTab('batch')}
                  className="h-[26px] px-2.5 rounded-[5px] text-[12px] font-medium inline-flex items-center gap-1 transition-all"
                  style={{
                    backgroundColor: rightTab === 'batch' ? 'var(--color-bg-surface)' : 'transparent',
                    color:
                      rightTab === 'batch' ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                    boxShadow: rightTab === 'batch' ? 'var(--shadow-sm)' : 'none',
                  }}
                >
                  <Layers size={12} strokeWidth={1.8} />
                  <span>批量生成</span>
                </button>
              </div>

              {rightTab === 'history' ? (
                <button
                  type="button"
                  onClick={() => setSessionHistory([])}
                  disabled={sessionHistory.length === 0}
                  className="btn-ghost-action h-7 px-2 rounded-[6px] text-[11.5px] inline-flex items-center gap-1 disabled:opacity-40"
                  title="清空本次临时记录"
                >
                  <Trash2 size={12} strokeWidth={1.8} />
                  清空
                </button>
              ) : (
                <div className="flex items-center gap-1">
                  <select
                    aria-label="批量数量"
                    value={batchCount}
                    onChange={(e) => setBatchCount(Number(e.target.value))}
                    className="h-7 px-1.5 rounded-[6px] border text-[11.5px] font-mono-code outline-none"
                    style={{
                      backgroundColor: 'var(--color-bg-subtle)',
                      borderColor: 'var(--color-border-subtle)',
                      color: 'var(--color-text-primary)',
                    }}
                  >
                    <option value={5}>5 条</option>
                    <option value={10}>10 条</option>
                    <option value={20}>20 条</option>
                    <option value={50}>50 条</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleCopy(batchPasswords.join('\n'), `已复制 ${batchPasswords.length} 条密码`)}
                    className="btn-surface h-7 px-2 rounded-[6px] text-[11.5px] inline-flex items-center gap-1"
                    title="复制全部"
                    aria-label="复制全部批量密码"
                  >
                    <Copy size={11} strokeWidth={1.8} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      downloadTextFile(batchPasswords.join('\n'), 'passwords.txt', 'text/plain;charset=utf-8');
                      pushToast('success', '已下载 passwords.txt');
                    }}
                    className="btn-surface h-7 px-2 rounded-[6px] text-[11.5px] inline-flex items-center gap-1"
                    title="下载 .txt"
                    aria-label="下载批量密码文件"
                  >
                    <Download size={11} strokeWidth={1.8} />
                  </button>
                </div>
              )}
            </div>

            <div className="divide-y max-h-[380px] overflow-y-auto" style={{ borderColor: 'var(--color-border-subtle)' }}>
              {(rightTab === 'history' ? sessionHistory : batchPasswords).length === 0 ? (
                <div className="py-12 text-center text-[12px]" style={{ color: 'var(--color-text-muted)' }}>
                  暂无临时记录
                </div>
              ) : (
                (rightTab === 'history' ? sessionHistory : batchPasswords).map((item, idx) => (
                  <div
                    key={`${item}-${idx}`}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-2 hover:bg-[var(--json-line-hover)] transition-colors"
                    style={{ borderColor: 'var(--color-border-subtle)' }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-5 text-right font-mono-code text-[11px] shrink-0 select-none tabular-nums-only"
                        style={{ color: 'var(--color-text-muted)' }}
                      >
                        {idx + 1}
                      </span>
                      <code className="font-mono-code text-[12.5px] truncate select-all">
                        <ColorizedPassword value={item} masked={masked} />
                      </code>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(item, `已复制第 ${idx + 1} 条密码`)}
                      className="btn-ghost-action h-6 px-2 rounded-[5px] text-[11px] inline-flex items-center gap-1 shrink-0"
                    >
                      <Copy size={11} strokeWidth={1.8} />
                      复制
                    </button>
                  </div>
                ))
              )}
            </div>

            <div
              className="shrink-0 h-[32px] px-3.5 border-t flex items-center justify-between text-[11px]"
              style={{
                backgroundColor: 'var(--color-bg-subtle)',
                borderColor: 'var(--color-border-subtle)',
                color: 'var(--color-text-muted)',
              }}
            >
              <span>仅暂存当前页面内存，刷新即清空</span>
              <span>零上传</span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
