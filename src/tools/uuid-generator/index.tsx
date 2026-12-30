import { useMemo, useState } from 'react';
import { Check, Copy, Download, Fingerprint, RefreshCw, Search } from 'lucide-react';
import { useAppStore } from '@/core/store/useAppStore';
import { copyToClipboard, downloadTextFile } from '@/core/utils/io';
import { generateBatchIds, inspectId, type IdFormat } from './engine/idgen';

const FORMAT_TABS: { id: IdFormat; label: string; desc: string }[] = [
  { id: 'uuid-v4', label: 'UUID v4', desc: 'RFC 4122 随机唯一标识' },
  { id: 'uuid-v7', label: 'UUID v7', desc: 'RFC 9562 毫秒时间有序，适合数据库主键' },
  { id: 'ulid', label: 'ULID', desc: '26 位 Base32 字典序可排序标识' },
  { id: 'nanoid', label: 'NanoID', desc: 'URL 安全、紧凑高熵随机 ID' },
];

export default function UuidGeneratorPage() {
  const pushToast = useAppStore((s) => s.pushToast);

  const [format, setFormat] = useState<IdFormat>('uuid-v7');
  const [count, setCount] = useState<number>(10);
  const [uppercase, setUppercase] = useState<boolean>(false);
  const [noHyphens, setNoHyphens] = useState<boolean>(false);
  const [nanoidLength, setNanoidLength] = useState<number>(21);
  const [seed, setSeed] = useState<number>(0);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [inspectInput, setInspectInput] = useState<string>('');

  const ids = useMemo(
    () => generateBatchIds({ format, count, uppercase, noHyphens, nanoidLength }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [format, count, uppercase, noHyphens, nanoidLength, seed],
  );

  const inspected = useMemo(() => inspectId(inspectInput), [inspectInput]);

  const handleCopyOne = async (id: string, idx: number) => {
    const ok = await copyToClipboard(id);
    if (ok) {
      setCopiedIdx(idx);
      pushToast('success', '已复制 ID');
      setTimeout(() => setCopiedIdx((c) => (c === idx ? null : c)), 1200);
    }
  };

  const handleCopyAll = async (asJson = false) => {
    const text = asJson ? JSON.stringify(ids, null, 2) : ids.join('\n');
    const ok = await copyToClipboard(text);
    if (ok) pushToast('success', asJson ? '已复制为 JSON 数组' : `已复制全部 ${ids.length} 条 ID`);
  };

  const cardStyle = {
    backgroundColor: 'var(--color-bg-surface)',
    borderColor: 'var(--color-border-subtle)',
    boxShadow: 'var(--shadow-card)',
  };

  const currentMeta = FORMAT_TABS.find((t) => t.id === format)!;

  return (
    <div
      className="h-full w-full overflow-y-auto"
      style={{ padding: 'var(--canvas-padding)' }}
    >
      <div className="max-w-[1280px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
        {/* Left Config & Inspector Column (5 cols) */}
        <div className="lg:col-span-5 flex flex-col gap-3.5">
          <section className="rounded-[10px] border overflow-hidden" style={cardStyle}>
            <div
              className="h-[44px] px-4 border-b flex items-center justify-between"
              style={{ borderColor: 'var(--color-border-subtle)' }}
            >
              <span className="text-[13px] font-semibold inline-flex items-center gap-1.5" style={{ color: 'var(--color-text-primary)' }}>
                <Fingerprint size={15} strokeWidth={1.85} style={{ color: 'var(--color-brand)' }} />
                生成配置
              </span>
              <button
                type="button"
                onClick={() => setSeed((s) => s + 1)}
                className="btn-primary h-7 px-3 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1"
              >
                <RefreshCw size={12} strokeWidth={1.9} />
                重新生成
              </button>
            </div>

            <div className="p-4 flex flex-col gap-4">
              {/* Format Selector */}
              <div className="grid grid-cols-2 gap-1.5">
                {FORMAT_TABS.map((t) => {
                  const active = format === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setFormat(t.id)}
                      className="p-2.5 rounded-[7px] border text-left transition-all"
                      style={{
                        backgroundColor: active ? 'var(--color-brand-subtle)' : 'var(--color-bg-subtle)',
                        borderColor: active ? 'var(--color-brand)' : 'var(--color-border-subtle)',
                      }}
                    >
                      <div
                        className="text-[13px] font-semibold"
                        style={{ color: active ? 'var(--color-brand)' : 'var(--color-text-primary)' }}
                      >
                        {t.label}
                      </div>
                      <div className="text-[11px] mt-0.5 truncate" style={{ color: 'var(--color-text-muted)' }}>
                        {t.desc}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Count Control */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-[12px]">
                  <span style={{ color: 'var(--color-text-secondary)' }}>生成数量</span>
                  <span className="font-mono-code font-semibold tabular-nums-only" style={{ color: 'var(--color-brand)' }}>
                    {count} 条
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={100}
                  value={count}
                  onChange={(e) => setCount(Number(e.target.value))}
                  className="w-full accent-[var(--color-brand)]"
                />
                <div className="flex items-center gap-1.5">
                  {[1, 5, 10, 20, 50].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setCount(n)}
                      className="btn-surface h-6 px-2 rounded-[5px] text-[11px] font-mono-code"
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              {/* Format-Specific Options */}
              {format === 'nanoid' ? (
                <div className="flex items-center justify-between text-[12px]">
                  <span style={{ color: 'var(--color-text-secondary)' }}>NanoID 长度（6~64）</span>
                  <input
                    type="number"
                    min={6}
                    max={64}
                    value={nanoidLength}
                    onChange={(e) => setNanoidLength(Number(e.target.value) || 21)}
                    className="w-20 h-7 px-2 rounded-[6px] border font-mono-code text-[12px] outline-none"
                    style={{
                      backgroundColor: 'var(--color-bg-subtle)',
                      borderColor: 'var(--color-border-subtle)',
                      color: 'var(--color-text-primary)',
                    }}
                  />
                </div>
              ) : format === 'ulid' ? (
                <div className="text-[12px]" style={{ color: 'var(--color-text-muted)' }}>
                  ULID 采用 Crockford Base32 规范（固定 26 位大写，按生成时间严格单调递增）
                </div>
              ) : (
                <div className="flex items-center gap-4 text-[12.5px]">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={uppercase}
                      onChange={(e) => setUppercase(e.target.checked)}
                      className="accent-[var(--color-brand)]"
                    />
                    <span style={{ color: 'var(--color-text-secondary)' }}>大写字母</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={noHyphens}
                      onChange={(e) => setNoHyphens(e.target.checked)}
                      className="accent-[var(--color-brand)]"
                    />
                    <span style={{ color: 'var(--color-text-secondary)' }}>去除连字符 (-)</span>
                  </label>
                </div>
              )}
            </div>
          </section>

          {/* UUID v7 / ULID Timestamp Inspector */}
          <section className="rounded-[10px] border overflow-hidden" style={cardStyle}>
            <div
              className="h-[40px] px-4 border-b flex items-center gap-1.5"
              style={{ borderColor: 'var(--color-border-subtle)' }}
            >
              <Search size={14} strokeWidth={1.8} style={{ color: 'var(--color-brand)' }} />
              <span className="text-[12.5px] font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                UUID v7 / ULID 时间反解
              </span>
            </div>
            <div className="p-4 flex flex-col gap-2.5">
              <input
                type="text"
                value={inspectInput}
                onChange={(e) => setInspectInput(e.target.value)}
                placeholder="粘贴 UUID v7 或 ULID 提取内嵌生成时间..."
                className="h-8 px-2.5 rounded-[6px] border outline-none font-mono-code text-[12px] focus:border-[var(--color-brand)]"
                style={{
                  backgroundColor: 'var(--color-bg-subtle)',
                  borderColor: 'var(--color-border-subtle)',
                  color: 'var(--color-text-primary)',
                }}
              />
              {inspectInput.trim() && (
                <div
                  className="p-2.5 rounded-[7px] border text-[12px]"
                  style={{
                    backgroundColor: 'var(--color-bg-subtle)',
                    borderColor: 'var(--color-border-subtle)',
                  }}
                >
                  {inspected.ok ? (
                    <div className="flex flex-col gap-1">
                      <div>
                        类型：<strong style={{ color: 'var(--color-brand)' }}>{inspected.kind}</strong>
                      </div>
                      {inspected.isoTime ? (
                        <>
                          <div className="font-mono-code">ISO: {inspected.isoTime}</div>
                          <div className="font-mono-code">Epoch ms: {inspected.timestampMs}</div>
                        </>
                      ) : (
                        <div style={{ color: 'var(--color-text-muted)' }}>纯随机 UUID v4 不包含时间戳</div>
                      )}
                    </div>
                  ) : (
                    <span style={{ color: 'var(--color-error)' }}>{inspected.error}</span>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Right Generated List Card (7 cols) */}
        <section className="lg:col-span-7 rounded-[10px] border overflow-hidden flex flex-col" style={cardStyle}>
          <div
            className="h-[44px] px-4 border-b flex items-center justify-between gap-2"
            style={{ borderColor: 'var(--color-border-subtle)' }}
          >
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                生成结果 · {currentMeta.label}
              </span>
              <span
                className="text-[11px] px-2 py-0.5 rounded-full font-mono-code"
                style={{
                  backgroundColor: 'var(--color-bg-subtle)',
                  color: 'var(--color-text-muted)',
                }}
              >
                {ids.length}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleCopyAll(false)}
                className="btn-primary h-7 px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1"
              >
                <Copy size={12} strokeWidth={1.85} />
                复制全部
              </button>
              <button
                type="button"
                onClick={() => handleCopyAll(true)}
                className="btn-surface h-7 px-2.5 rounded-[6px] text-[12px] font-medium"
              >
                JSON 数组
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadTextFile(ids.join('\n'), `${format}-${ids.length}.txt`, 'text/plain;charset=utf-8');
                  pushToast('success', '已下载 ID 列表');
                }}
                title="下载 .txt"
                aria-label="下载 ID 列表"
                className="btn-surface w-7 h-7 rounded-[6px] inline-flex items-center justify-center"
              >
                <Download size={13} strokeWidth={1.8} />
              </button>
            </div>
          </div>

          <div
            className="divide-y max-h-[calc(100dvh-160px)] overflow-y-auto"
            style={{ borderColor: 'var(--color-border-subtle)' }}
          >
            {ids.map((id, idx) => (
              <div
                key={`${id}-${idx}`}
                className="px-4 py-2 flex items-center justify-between gap-3 hover:bg-[var(--json-line-hover)] transition-colors"
                style={{ borderColor: 'var(--color-border-subtle)' }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-6 text-right font-mono-code text-[11px] shrink-0 select-none tabular-nums-only"
                    style={{ color: 'var(--color-text-muted)' }}
                  >
                    {idx + 1}
                  </span>
                  <code
                    className="font-mono-code truncate select-all"
                    style={{ fontSize: 'var(--text-code)', color: 'var(--color-text-primary)' }}
                  >
                    {id}
                  </code>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyOne(id, idx)}
                  className="btn-ghost-action h-6 px-2 rounded-[5px] text-[11px] inline-flex items-center gap-1 shrink-0"
                >
                  {copiedIdx === idx ? (
                    <>
                      <Check size={12} strokeWidth={2} style={{ color: 'var(--color-success)' }} />
                      <span style={{ color: 'var(--color-success)' }}>已复制</span>
                    </>
                  ) : (
                    <>
                      <Copy size={11} strokeWidth={1.8} />
                      <span>复制</span>
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
