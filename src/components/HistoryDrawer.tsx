import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Clock, Trash2, X, RotateCcw } from 'lucide-react';
import { getToolById } from '@/core/registry';
import { useAppStore } from '@/core/store/useAppStore';
import { formatBytes } from '@/core/utils/io';

export const RESTORE_HISTORY_EVENT = 'openjson:restore-history';

export function HistoryDrawer() {
  const open = useAppStore((s) => s.historyDrawerOpen);
  const setOpen = useAppStore((s) => s.setHistoryDrawerOpen);
  const history = useAppStore((s) => s.history);
  const removeHistory = useAppStore((s) => s.removeHistory);
  const clearHistory = useAppStore((s) => s.clearHistory);
  const requestRestore = useAppStore((s) => s.requestRestore);
  const pushToast = useAppStore((s) => s.pushToast);

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, setOpen]);

  if (!open) return null;

  const handleRestore = (toolId: string, content: string) => {
    const targetTool = getToolById(toolId) ?? getToolById('json-formatter');
    const targetPath = targetTool?.path ?? '/';
    const targetName = targetTool?.shortName ?? targetTool?.name ?? 'JSON 格式化';

    requestRestore(targetTool?.id ?? 'json-formatter', content);
    setOpen(false);

    if (location.pathname !== targetPath) {
      navigate(targetPath);
      pushToast('success', `已跳转至「${targetName}」并恢复历史记录`);
    } else {
      window.dispatchEvent(new CustomEvent(RESTORE_HISTORY_EVENT, { detail: { content } }));
      pushToast('success', '已恢复历史记录');
    }
  };

  return (
    <div
      className="fixed inset-0 flex justify-end"
      style={{ zIndex: 'var(--z-drawer)', backgroundColor: 'rgba(15, 23, 42, 0.35)' }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        className="w-full max-w-[380px] h-full flex flex-col border-l"
        style={{
          backgroundColor: 'var(--color-bg-elevated)',
          borderColor: 'var(--color-border-subtle)',
          boxShadow: 'var(--shadow-lg)',
        }}
        aria-label="本地历史记录"
      >
        <div
          className="h-[52px] px-4 flex items-center justify-between border-b shrink-0"
          style={{ borderColor: 'var(--color-border-subtle)' }}
        >
          <div className="flex items-center gap-2">
            <Clock size={16} strokeWidth={1.75} style={{ color: 'var(--color-brand)' }} />
            <h2 className="text-[14px] font-semibold" style={{ color: 'var(--color-text-primary)' }}>
              本地历史记录
            </h2>
            <span
              className="text-[12px] px-1.5 py-0.5 rounded-[4px] tabular-nums-only"
              style={{
                backgroundColor: 'var(--color-bg-subtle)',
                color: 'var(--color-text-muted)',
              }}
            >
              {history.length}
            </span>
          </div>
          <div className="flex items-center gap-1">
            {history.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  clearHistory();
                  pushToast('info', '已清空本地历史记录');
                }}
                className="h-7 px-2 text-[12px] rounded-[4px] hover:bg-[var(--color-bg-hover)]"
                style={{ color: 'var(--color-error)' }}
              >
                清空
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="关闭历史记录"
              className="w-7 h-7 flex items-center justify-center rounded-[4px] hover:bg-[var(--color-bg-hover)]"
              style={{ color: 'var(--color-text-secondary)' }}
            >
              <X size={16} strokeWidth={1.75} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2">
          {history.length === 0 ? (
            <div className="py-16 text-center px-4">
              <Clock
                size={28}
                strokeWidth={1.5}
                className="mx-auto mb-2"
                style={{ color: 'var(--color-text-disabled)' }}
              />
              <p className="text-[13px]" style={{ color: 'var(--color-text-secondary)' }}>
                暂无历史记录
              </p>
              <p className="text-[12px] mt-1" style={{ color: 'var(--color-text-muted)' }}>
                格式化或保存有效 JSON 时将仅存储在当前浏览器本地
              </p>
            </div>
          ) : (
            history.map((item) => {
              const toolMeta = getToolById(item.toolId);
              return (
                <div
                  key={item.id}
                  className="p-3 rounded-[8px] border transition-colors hover:border-[var(--color-brand-border)]"
                  style={{
                    backgroundColor: 'var(--color-bg-surface)',
                    borderColor: 'var(--color-border-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="text-[10.5px] px-1.5 py-0.5 rounded-[4px] font-medium shrink-0"
                        style={{
                          backgroundColor: 'var(--color-brand-subtle)',
                          color: 'var(--color-brand)',
                        }}
                      >
                        {toolMeta?.shortName ?? 'JSON 格式化'}
                      </span>
                      <span
                        className="text-[11.5px] tabular-nums-only truncate"
                        style={{ color: 'var(--color-text-muted)' }}
                      >
                        {new Date(item.createdAt).toLocaleString('zh-CN', {
                          month: '2-digit',
                          day: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        · {formatBytes(item.sizeBytes)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleRestore(item.toolId, item.content)}
                        title="恢复到编辑器"
                        className="h-6 px-2 text-[12px] rounded-[4px] flex items-center gap-1 hover:bg-[var(--color-brand-subtle)]"
                        style={{ color: 'var(--color-brand)' }}
                      >
                        <RotateCcw size={12} strokeWidth={1.75} />
                        恢复
                      </button>
                      <button
                        type="button"
                        onClick={() => removeHistory(item.id)}
                        aria-label="删除此条记录"
                        className="w-6 h-6 flex items-center justify-center rounded-[4px] hover:bg-[var(--color-bg-hover)]"
                        style={{ color: 'var(--color-text-muted)' }}
                      >
                        <Trash2 size={13} strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>
                  <pre
                    className="text-[12px] font-mono-code line-clamp-3 break-all whitespace-pre-wrap m-0"
                    style={{ color: 'var(--color-text-secondary)' }}
                  >
                    {item.preview}
                  </pre>
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
