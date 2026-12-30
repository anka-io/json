import { useEffect, useMemo, useState } from 'react';
import { Clock, Copy, Pause, Play, RefreshCw, Sparkles } from 'lucide-react';
import { useAppStore } from '@/core/store/useAppStore';
import { copyToClipboard } from '@/core/utils/io';
import {
  batchConvertLines,
  formatDateInZone,
  parseTimestampOrDate,
  type TimestampUnit,
} from './engine/time';

function toDateTimeLocalInput(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export default function TimestampPage() {
  const pushToast = useAppStore((s) => s.pushToast);

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [paused, setPaused] = useState<boolean>(false);

  const [tsInput, setTsInput] = useState<string>(() => String(Math.floor(Date.now() / 1000)));
  const [tsUnit, setTsUnit] = useState<TimestampUnit>('auto');

  const [dateInput, setDateInput] = useState<string>(() => toDateTimeLocalInput(Date.now()));
  const [batchInput, setBatchInput] = useState<string>('');

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [paused]);

  const parsedFromTs = useMemo(
    () => parseTimestampOrDate(tsInput, tsUnit, nowMs),
    [tsInput, tsUnit, nowMs],
  );

  const parsedFromDate = useMemo(
    () => parseTimestampOrDate(dateInput, 'auto', nowMs),
    [dateInput, nowMs],
  );

  const batchRows = useMemo(() => batchConvertLines(batchInput), [batchInput]);

  const handleCopy = async (text: string, label = '已复制') => {
    const ok = await copyToClipboard(text);
    if (ok) pushToast('success', label);
  };

  const cardStyle = {
    backgroundColor: 'var(--color-bg-surface)',
    borderColor: 'var(--color-border-subtle)',
    boxShadow: 'var(--shadow-card)',
  };

  const nowSec = Math.floor(nowMs / 1000);

  return (
    <div
      className="h-full w-full overflow-y-auto"
      style={{ padding: 'var(--canvas-padding)' }}
    >
      <div className="max-w-[1280px] mx-auto flex flex-col gap-3.5">
        {/* Live Ticking Unix Clock Banner Card */}
        <section
          className="rounded-[10px] border p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
          style={cardStyle}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-[10px] flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--color-brand-subtle)',
                color: 'var(--color-brand)',
              }}
            >
              <Clock size={20} strokeWidth={1.85} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[12px] font-medium" style={{ color: 'var(--color-text-muted)' }}>
                  当前 Unix 时间戳
                </span>
                <span
                  className="text-[11px] px-1.5 py-0.5 rounded-full font-medium"
                  style={{
                    backgroundColor: paused ? 'var(--color-warning-bg)' : 'var(--color-success-bg)',
                    color: paused ? 'var(--color-warning)' : 'var(--color-success)',
                  }}
                >
                  {paused ? '已暂停' : '实时'}
                </span>
              </div>
              <div className="flex items-baseline gap-3 flex-wrap mt-0.5">
                <span
                  className="font-mono-code text-[22px] font-bold tracking-tight tabular-nums-only"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  {nowSec}
                </span>
                <span
                  className="font-mono-code text-[13px] tabular-nums-only"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {formatDateInZone(nowMs)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => handleCopy(String(nowSec), `已复制秒级时间戳 ${nowSec}`)}
              className="btn-primary h-8 px-3 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1.5"
            >
              <Copy size={13} strokeWidth={1.85} />
              复制秒 (s)
            </button>
            <button
              type="button"
              onClick={() => handleCopy(String(nowMs), `已复制毫秒时间戳 ${nowMs}`)}
              className="btn-surface h-8 px-3 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1.5"
            >
              <Copy size={13} strokeWidth={1.8} />
              复制毫秒 (ms)
            </button>
            <button
              type="button"
              onClick={() => handleCopy(new Date(nowMs).toISOString(), '已复制 ISO 8601')}
              className="btn-surface h-8 px-3 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1.5"
            >
              复制 ISO
            </button>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              title={paused ? '继续刷新' : '暂停刷新'}
              aria-label={paused ? '继续实时刷新' : '暂停实时刷新'}
              className="btn-surface w-8 h-8 rounded-[6px] inline-flex items-center justify-center"
            >
              {paused ? <Play size={14} strokeWidth={1.8} /> : <Pause size={14} strokeWidth={1.8} />}
            </button>
          </div>
        </section>

        {/* Two Symmetrical Conversion Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {/* Card 1: Timestamp -> Date & Timezones */}
          <section className="rounded-[10px] border overflow-hidden flex flex-col" style={cardStyle}>
            <div
              className="h-[44px] px-4 border-b flex items-center justify-between gap-2"
              style={{ borderColor: 'var(--color-border-subtle)' }}
            >
              <span className="text-[13px] font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                时间戳 → 日期时间
              </span>
              <div className="flex items-center gap-1.5">
                <select
                  aria-label="时间戳单位"
                  value={tsUnit}
                  onChange={(e) => setTsUnit(e.target.value as TimestampUnit)}
                  className="h-7 px-2 rounded-[6px] border text-[12px] outline-none"
                  style={{
                    backgroundColor: 'var(--color-bg-subtle)',
                    borderColor: 'var(--color-border-subtle)',
                    color: 'var(--color-text-primary)',
                  }}
                >
                  <option value="auto">自动识别单位</option>
                  <option value="s">秒 (10位)</option>
                  <option value="ms">毫秒 (13位)</option>
                </select>
                <button
                  type="button"
                  onClick={() => setTsInput(String(Math.floor(Date.now() / 1000)))}
                  title="填入当前时间戳"
                  className="btn-surface h-7 px-2 rounded-[6px] text-[12px] inline-flex items-center gap-1"
                >
                  <RefreshCw size={12} strokeWidth={1.8} />
                  当前
                </button>
              </div>
            </div>

            <div className="p-4 flex flex-col gap-3">
              <input
                type="text"
                value={tsInput}
                onChange={(e) => setTsInput(e.target.value)}
                placeholder="输入 Unix 时间戳（支持秒 / 毫秒 / 微秒 / 纳秒）或 ISO 字符串..."
                className="h-9 px-3 rounded-[7px] border outline-none font-mono-code text-[13.5px] transition-colors focus:border-[var(--color-brand)]"
                style={{
                  backgroundColor: 'var(--color-bg-subtle)',
                  borderColor: 'var(--color-border-default)',
                  color: 'var(--color-text-primary)',
                }}
              />

              {parsedFromTs.error && (
                <div className="text-[12px]" style={{ color: 'var(--color-error)' }}>
                  {parsedFromTs.error}
                </div>
              )}

              {parsedFromTs.ok && (
                <div
                  className="rounded-[8px] border divide-y overflow-hidden"
                  style={{ borderColor: 'var(--color-border-subtle)' }}
                >
                  {[
                    { label: '本地时间', val: parsedFromTs.localFormatted ?? '', badge: parsedFromTs.relative },
                    { label: 'ISO 8601 (UTC)', val: parsedFromTs.isoUtc ?? '' },
                    ...(parsedFromTs.zones ?? []).map((z) => ({ label: z.label, val: z.formatted })),
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="px-3 py-2 flex items-center justify-between gap-2 text-[12.5px] hover:bg-[var(--json-line-hover)]"
                      style={{ borderColor: 'var(--color-border-subtle)' }}
                    >
                      <span style={{ color: 'var(--color-text-secondary)' }}>{row.label}</span>
                      <div className="flex items-center gap-2">
                        {row.badge && (
                          <span
                            className="text-[11px] px-1.5 py-0.5 rounded-[4px]"
                            style={{
                              backgroundColor: 'var(--color-brand-subtle)',
                              color: 'var(--color-brand)',
                            }}
                          >
                            {row.badge}
                          </span>
                        )}
                        <span
                          className="font-mono-code font-medium tabular-nums-only"
                          style={{ color: 'var(--color-text-primary)' }}
                        >
                          {row.val}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(row.val, `已复制 ${row.label}`)}
                          aria-label={`复制 ${row.label}`}
                          className="btn-ghost-action w-6 h-6 rounded-[5px] inline-flex items-center justify-center"
                        >
                          <Copy size={12} strokeWidth={1.8} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Card 2: Date -> Timestamp */}
          <section className="rounded-[10px] border overflow-hidden flex flex-col" style={cardStyle}>
            <div
              className="h-[44px] px-4 border-b flex items-center justify-between gap-2"
              style={{ borderColor: 'var(--color-border-subtle)' }}
            >
              <span className="text-[13px] font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                日期时间 → 时间戳
              </span>
              <div className="flex items-center gap-1">
                {[
                  { label: '现在', fn: () => setDateInput(toDateTimeLocalInput(Date.now())) },
                  {
                    label: '今日 00:00',
                    fn: () => {
                      const d = new Date();
                      d.setHours(0, 0, 0, 0);
                      setDateInput(toDateTimeLocalInput(d.getTime()));
                    },
                  },
                  {
                    label: '+7天',
                    fn: () => setDateInput(toDateTimeLocalInput(Date.now() + 7 * 86400_000)),
                  },
                ].map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={p.fn}
                    className="btn-surface h-6 px-2 rounded-[5px] text-[11px] font-medium"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 flex flex-col gap-3">
              <input
                type="datetime-local"
                step="1"
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                className="h-9 px-3 rounded-[7px] border outline-none font-mono-code text-[13.5px] transition-colors focus:border-[var(--color-brand)]"
                style={{
                  backgroundColor: 'var(--color-bg-subtle)',
                  borderColor: 'var(--color-border-default)',
                  color: 'var(--color-text-primary)',
                }}
              />

              {parsedFromDate.ok && (
                <div
                  className="rounded-[8px] border divide-y overflow-hidden"
                  style={{ borderColor: 'var(--color-border-subtle)' }}
                >
                  {[
                    { label: 'Unix 秒 (10位)', val: String(parsedFromDate.epochSec) },
                    { label: 'Unix 毫秒 (13位)', val: String(parsedFromDate.epochMs) },
                    { label: 'ISO 8601 (UTC)', val: parsedFromDate.isoUtc ?? '' },
                    { label: '相对当前时间', val: parsedFromDate.relative ?? '' },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="px-3 py-2.5 flex items-center justify-between gap-2 text-[12.5px] hover:bg-[var(--json-line-hover)]"
                      style={{ borderColor: 'var(--color-border-subtle)' }}
                    >
                      <span style={{ color: 'var(--color-text-secondary)' }}>{row.label}</span>
                      <div className="flex items-center gap-2">
                        <span
                          className="font-mono-code font-semibold tabular-nums-only"
                          style={{ color: 'var(--color-text-primary)' }}
                        >
                          {row.val}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(row.val, `已复制 ${row.label}`)}
                          aria-label={`复制 ${row.label}`}
                          className="btn-ghost-action w-6 h-6 rounded-[5px] inline-flex items-center justify-center"
                        >
                          <Copy size={12} strokeWidth={1.8} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Batch Multi-line Converter Card */}
        <section className="rounded-[10px] border overflow-hidden" style={cardStyle}>
          <div
            className="h-[44px] px-4 border-b flex items-center justify-between gap-2"
            style={{ borderColor: 'var(--color-border-subtle)' }}
          >
            <span className="text-[13px] font-semibold" style={{ color: 'var(--color-text-primary)' }}>
              批量多行转换（每行一个时间戳或日期）
            </span>
            <button
              type="button"
              onClick={() =>
                setBatchInput(
                  `${nowSec}\n${nowMs}\n2026-01-01 00:00:00\n2026-12-31T23:59:59Z`,
                )
              }
              className="btn-surface h-7 px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1"
            >
              <Sparkles size={12} strokeWidth={1.8} style={{ color: 'var(--color-brand)' }} />
              填入示例
            </button>
          </div>
          <div className="p-4 grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            <textarea
              value={batchInput}
              onChange={(e) => setBatchInput(e.target.value)}
              placeholder="每行输入一个时间戳或日期字符串，自动识别方向并批量转换..."
              rows={5}
              className="w-full p-3 rounded-[8px] border resize-y outline-none font-mono-code text-[12.5px] leading-relaxed focus:border-[var(--color-brand)]"
              style={{
                backgroundColor: 'var(--color-bg-subtle)',
                borderColor: 'var(--color-border-subtle)',
                color: 'var(--color-text-primary)',
              }}
            />
            <div
              className="rounded-[8px] border overflow-auto max-h-[180px] divide-y"
              style={{
                backgroundColor: 'var(--color-bg-surface)',
                borderColor: 'var(--color-border-subtle)',
              }}
            >
              {batchRows.length === 0 ? (
                <div className="p-6 text-center text-[12px]" style={{ color: 'var(--color-text-muted)' }}>
                  批量转换结果将实时展示在此
                </div>
              ) : (
                batchRows.map((row, idx) => (
                  <div
                    key={idx}
                    className="px-3 py-2 flex items-center justify-between gap-2 text-[12px] font-mono-code"
                    style={{ borderColor: 'var(--color-border-subtle)' }}
                  >
                    <span className="truncate" style={{ color: 'var(--color-text-muted)' }}>
                      {row.input}
                    </span>
                    <span
                      className="truncate font-medium"
                      style={{ color: row.ok ? 'var(--color-text-primary)' : 'var(--color-error)' }}
                    >
                      {row.output}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
