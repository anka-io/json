import { useMemo, useState } from 'react';
import { Copy, Globe, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useAppStore } from '@/core/store/useAppStore';
import { copyToClipboard } from '@/core/utils/io';
import {
  buildUrlFromParts,
  parseUrlString,
  safeDecodeUriComponent,
  SAMPLE_URL,
  type QueryParamRow,
} from './engine/url';

export default function UrlParserPage() {
  const pushToast = useAppStore((s) => s.pushToast);

  const [urlInput, setUrlInput] = useState<string>(SAMPLE_URL);
  const [paramsOverride, setParamsOverride] = useState<QueryParamRow[] | null>(null);
  const [codecText, setCodecText] = useState<string>('');

  const parsed = useMemo(() => parseUrlString(urlInput), [urlInput]);
  const activeParams = paramsOverride ?? parsed.params;

  const syncFromParams = (nextParams: QueryParamRow[]) => {
    setParamsOverride(nextParams);
    if (parsed.ok) {
      const rebuilt = buildUrlFromParts({ ...parsed, params: nextParams });
      setUrlInput(rebuilt);
    }
  };

  const handleUrlTextChange = (next: string) => {
    setParamsOverride(null);
    setUrlInput(next);
  };

  const handleCopy = async (text: string, label = '已复制') => {
    if (!text) return;
    const ok = await copyToClipboard(text);
    if (ok) pushToast('success', label);
  };

  const cardStyle = {
    backgroundColor: 'var(--color-bg-surface)',
    borderColor: 'var(--color-border-subtle)',
    boxShadow: 'var(--shadow-card)',
  };

  return (
    <div
      className="h-full w-full overflow-y-auto"
      style={{ padding: 'var(--canvas-padding)' }}
    >
      <div className="max-w-[1280px] mx-auto flex flex-col gap-3.5">
        {/* Top URL Input Card */}
        <section className="rounded-[10px] border overflow-hidden" style={cardStyle}>
          <div
            className="min-h-[44px] px-3.5 sm:px-4 py-2 sm:py-0 sm:h-[44px] border-b flex flex-wrap sm:flex-nowrap items-center justify-between gap-2"
            style={{ borderColor: 'var(--color-border-subtle)' }}
          >
            <span className="text-[13px] font-semibold inline-flex items-center gap-1.5 shrink-0" style={{ color: 'var(--color-text-primary)' }}>
              <Globe size={15} strokeWidth={1.85} style={{ color: 'var(--color-brand)' }} />
              完整 URL 地址
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => handleUrlTextChange(SAMPLE_URL)}
                className="btn-surface h-7 px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <Sparkles size={12} strokeWidth={1.8} style={{ color: 'var(--color-brand)' }} />
                示例
              </button>
              <button
                type="button"
                onClick={() => handleCopy(urlInput, '已复制编码后 URL')}
                className="btn-primary h-7 px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <Copy size={12} strokeWidth={1.85} />
                复制 URL
              </button>
              <button
                type="button"
                onClick={() => handleCopy(safeDecodeUriComponent(urlInput), '已复制解码可读 URL')}
                className="btn-surface h-7 px-2.5 rounded-[6px] text-[12px] font-medium whitespace-nowrap shrink-0"
              >
                复制解码版
              </button>
            </div>
          </div>

          <div className="p-4 flex flex-col gap-2">
            <textarea
              rows={2}
              value={urlInput}
              onChange={(e) => handleUrlTextChange(e.target.value)}
              placeholder="输入任意完整 URL（自动解码中文 Query 参数并支持可视化编辑）..."
              className="w-full p-3 rounded-[8px] border resize-none outline-none font-mono-code text-[13px] leading-relaxed break-all focus:border-[var(--color-brand)]"
              style={{
                backgroundColor: 'var(--color-bg-subtle)',
                borderColor: 'var(--color-border-default)',
                color: 'var(--color-text-primary)',
              }}
            />
            {parsed.error && (
              <div className="text-[12px]" style={{ color: 'var(--color-error)' }}>
                {parsed.error}
              </div>
            )}
          </div>
        </section>

        {/* Parsed Components + Editable Query Params */}
        {parsed.ok && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
            {/* Structure Parts (4 cols) */}
            <section className="lg:col-span-4 rounded-[10px] border overflow-hidden" style={cardStyle}>
              <div
                className="h-[42px] px-4 border-b flex items-center"
                style={{ borderColor: 'var(--color-border-subtle)' }}
              >
                <span className="text-[13px] font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                  URL 结构拆解
                </span>
              </div>
              <div className="divide-y" style={{ borderColor: 'var(--color-border-subtle)' }}>
                {[
                  { label: '协议 (Protocol)', value: parsed.protocol, emptyText: '' },
                  { label: '主机 (Host)', value: parsed.hostname, emptyText: '' },
                  { label: '端口 (Port)', value: parsed.port, emptyText: '默认' },
                  { label: '路径 (Path)', value: parsed.pathname, emptyText: '' },
                  { label: '锚点 (Hash)', value: parsed.hash, emptyText: '无' },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="px-4 py-2.5 flex items-center justify-between gap-2 text-[12.5px]"
                    style={{ borderColor: 'var(--color-border-subtle)' }}
                  >
                    <span className="shrink-0" style={{ color: 'var(--color-text-secondary)' }}>
                      {item.label}
                    </span>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <code
                        className="font-mono-code truncate"
                        style={{
                          color: item.value
                            ? 'var(--color-text-primary)'
                            : 'var(--color-text-muted)',
                        }}
                      >
                        {item.value || item.emptyText}
                      </code>
                      {item.value && (
                        <button
                          type="button"
                          onClick={() => handleCopy(item.value, `已复制 ${item.label}`)}
                          aria-label={`复制 ${item.label}`}
                          title={`复制 ${item.label}`}
                          className="btn-ghost-action w-6 h-6 rounded-[5px] inline-flex items-center justify-center shrink-0"
                        >
                          <Copy size={11} strokeWidth={1.8} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Editable Query Params Table (8 cols) */}
            <section className="lg:col-span-8 rounded-[10px] border overflow-hidden" style={cardStyle}>
              <div
                className="min-h-[42px] px-3.5 sm:px-4 py-2 sm:py-0 sm:h-[42px] border-b flex flex-wrap sm:flex-nowrap items-center justify-between gap-2"
                style={{ borderColor: 'var(--color-border-subtle)' }}
              >
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[13px] font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                    Query 参数
                  </span>
                  <span
                    className="text-[11px] px-2 py-0.5 rounded-full font-mono-code"
                    style={{
                      backgroundColor: 'var(--color-bg-subtle)',
                      color: 'var(--color-text-muted)',
                    }}
                  >
                    {activeParams.length}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      const jsonObj: Record<string, string | string[]> = {};
                      for (const p of activeParams) {
                        if (!p.enabled || !p.key) continue;
                        const existing = jsonObj[p.key];
                        if (existing === undefined) {
                          jsonObj[p.key] = p.value;
                        } else if (Array.isArray(existing)) {
                          existing.push(p.value);
                        } else {
                          jsonObj[p.key] = [existing, p.value];
                        }
                      }
                      handleCopy(JSON.stringify(jsonObj, null, 2), '已复制参数 JSON');
                    }}
                    className="btn-surface h-7 px-2.5 rounded-[6px] text-[12px] font-medium whitespace-nowrap shrink-0"
                  >
                    复制为 JSON
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      syncFromParams([
                        ...activeParams,
                        { id: `qp-new-${Date.now()}`, key: '', value: '', enabled: true },
                      ])
                    }
                    className="btn-primary h-7 px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <Plus size={13} strokeWidth={2} />
                    添加参数
                  </button>
                </div>
              </div>

              <div className="p-3 flex flex-col gap-2">
                {activeParams.length === 0 ? (
                  <div className="py-8 text-center text-[12.5px]" style={{ color: 'var(--color-text-muted)' }}>
                    当前 URL 不包含 Query 参数，点击右上角「添加参数」可快速构造
                  </div>
                ) : (
                  activeParams.map((row) => (
                    <div key={row.id} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={row.enabled}
                        onChange={(e) =>
                          syncFromParams(
                            activeParams.map((p) =>
                              p.id === row.id ? { ...p, enabled: e.target.checked } : p,
                            ),
                          )
                        }
                        aria-label="启用参数"
                        className="accent-[var(--color-brand)] shrink-0"
                      />
                      <input
                        type="text"
                        value={row.key}
                        placeholder="参数名 Key"
                        onChange={(e) =>
                          syncFromParams(
                            activeParams.map((p) =>
                              p.id === row.id ? { ...p, key: e.target.value } : p,
                            ),
                          )
                        }
                        className="w-[34%] h-8 px-2.5 rounded-[6px] border outline-none font-mono-code text-[12.5px] focus:border-[var(--color-brand)]"
                        style={{
                          backgroundColor: 'var(--color-bg-subtle)',
                          borderColor: 'var(--color-border-subtle)',
                          color: row.enabled ? 'var(--json-key)' : 'var(--color-text-disabled)',
                        }}
                      />
                      <input
                        type="text"
                        value={row.value}
                        placeholder="参数值 Value"
                        onChange={(e) =>
                          syncFromParams(
                            activeParams.map((p) =>
                              p.id === row.id ? { ...p, value: e.target.value } : p,
                            ),
                          )
                        }
                        className="flex-1 h-8 px-2.5 rounded-[6px] border outline-none font-mono-code text-[12.5px] focus:border-[var(--color-brand)]"
                        style={{
                          backgroundColor: 'var(--color-bg-subtle)',
                          borderColor: 'var(--color-border-subtle)',
                          color: row.enabled ? 'var(--json-string)' : 'var(--color-text-disabled)',
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => syncFromParams(activeParams.filter((p) => p.id !== row.id))}
                        aria-label="删除参数"
                        className="btn-ghost-action w-7 h-7 rounded-[6px] inline-flex items-center justify-center shrink-0"
                      >
                        <Trash2 size={13} strokeWidth={1.8} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        )}

        {/* Quick encodeURIComponent / decodeURIComponent Helper */}
        <section className="rounded-[10px] border overflow-hidden" style={cardStyle}>
          <div
            className="min-h-[42px] px-3.5 sm:px-4 py-2 sm:py-0 sm:h-[42px] border-b flex flex-wrap sm:flex-nowrap items-center justify-between gap-2"
            style={{ borderColor: 'var(--color-border-subtle)' }}
          >
            <span className="text-[13px] font-semibold shrink-0" style={{ color: 'var(--color-text-primary)' }}>
              URL 编解码（encodeURIComponent）
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setCodecText(encodeURIComponent(codecText))}
                className="btn-surface h-7 px-2.5 rounded-[6px] text-[12px] font-medium whitespace-nowrap shrink-0"
              >
                编码
              </button>
              <button
                type="button"
                onClick={() => setCodecText(safeDecodeUriComponent(codecText))}
                className="btn-surface h-7 px-2.5 rounded-[6px] text-[12px] font-medium whitespace-nowrap shrink-0"
              >
                解码
              </button>
              <button
                type="button"
                onClick={() => handleCopy(codecText, '已复制编解码文本')}
                className="btn-ghost-action h-7 px-2 rounded-[6px] text-[12px] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <Copy size={12} strokeWidth={1.8} />
                复制
              </button>
            </div>
          </div>
          <div className="p-4">
            <textarea
              rows={2}
              value={codecText}
              onChange={(e) => setCodecText(e.target.value)}
              placeholder="输入任意含中文或特殊符号的参数值，点击上方按钮一键 Encode / Decode..."
              className="w-full p-3 rounded-[8px] border resize-y outline-none font-mono-code text-[12.5px] focus:border-[var(--color-brand)]"
              style={{
                backgroundColor: 'var(--color-bg-subtle)',
                borderColor: 'var(--color-border-subtle)',
                color: 'var(--color-text-primary)',
              }}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
