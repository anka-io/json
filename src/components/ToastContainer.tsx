import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';
import { useAppStore } from '@/core/store/useAppStore';

export function ToastContainer() {
  const toasts = useAppStore((s) => s.toasts);
  const dismissToast = useAppStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 flex flex-col gap-2 pointer-events-none"
      style={{ zIndex: 'var(--z-toast)' }}
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const iconMap = {
          success: <CheckCircle2 size={16} strokeWidth={1.75} style={{ color: 'var(--color-success)' }} />,
          error: <AlertCircle size={16} strokeWidth={1.75} style={{ color: 'var(--color-error)' }} />,
          warning: <AlertTriangle size={16} strokeWidth={1.75} style={{ color: 'var(--color-warning)' }} />,
          info: <Info size={16} strokeWidth={1.75} style={{ color: 'var(--color-info)' }} />,
        };
        return (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-center gap-2 px-3 py-2 text-[13px] rounded-[6px] border"
            style={{
              backgroundColor: 'var(--color-bg-elevated)',
              borderColor: 'var(--color-border-subtle)',
              color: 'var(--color-text-primary)',
              boxShadow: 'var(--shadow-md)',
            }}
          >
            {iconMap[toast.type]}
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="关闭提示"
              className="ml-1 p-0.5 rounded-[4px] hover:bg-[var(--color-bg-hover)]"
              style={{ color: 'var(--color-text-muted)' }}
            >
              <X size={14} strokeWidth={1.75} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
