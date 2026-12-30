import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

interface SplitPaneProps {
  left: ReactNode;
  right: ReactNode;
  leftLabel?: string;
  rightLabel?: string;
  ratio: number;
  onRatioChange: (ratio: number) => void;
  defaultRatio?: number;
  rightFullscreen?: boolean;
}

export function SplitPane({
  left,
  right,
  leftLabel = '原始输入',
  rightLabel = '格式化视图',
  ratio,
  onRatioChange,
  defaultRatio = 0.45,
  rightFullscreen = false,
}: SplitPaneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const [isCompact, setIsCompact] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false,
  );
  const [activeMobileTab, setActiveMobileTab] = useState<'left' | 'right'>('left');

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    const update = () => setIsCompact(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setDragging(true);
  }, []);

  useEffect(() => {
    if (!dragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return;
      const nextRatio = (e.clientX - rect.left) / rect.width;
      const minRatio = Math.max(0.22, 280 / rect.width);
      const maxRatio = Math.min(0.78, 1 - 280 / rect.width);
      onRatioChange(Math.min(maxRatio, Math.max(minRatio, nextRatio)));
    };

    const handleMouseUp = () => setDragging(false);

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [dragging, onRatioChange]);

  if (rightFullscreen) {
    return (
      <div className="h-full w-full flex flex-col min-h-0" style={{ backgroundColor: 'var(--color-bg-surface)' }}>
        {right}
      </div>
    );
  }

  if (isCompact) {
    return (
      <div className="h-full w-full flex flex-col min-h-0">
        {/* Segmented mobile/tablet tab switcher */}
        <div
          className="shrink-0 flex items-center gap-1 px-3 py-1.5 border-b"
          style={{
            backgroundColor: 'var(--color-bg-subtle)',
            borderColor: 'var(--color-border-subtle)',
          }}
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeMobileTab === 'left'}
            onClick={() => setActiveMobileTab('left')}
            className="flex-1 h-9 rounded-[6px] text-[13px] font-medium transition-colors"
            style={{
              backgroundColor:
                activeMobileTab === 'left' ? 'var(--color-bg-surface)' : 'transparent',
              color:
                activeMobileTab === 'left'
                  ? 'var(--color-brand)'
                  : 'var(--color-text-secondary)',
              boxShadow: activeMobileTab === 'left' ? 'var(--shadow-sm)' : 'none',
            }}
          >
            {leftLabel}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeMobileTab === 'right'}
            onClick={() => setActiveMobileTab('right')}
            className="flex-1 h-9 rounded-[6px] text-[13px] font-medium transition-colors"
            style={{
              backgroundColor:
                activeMobileTab === 'right' ? 'var(--color-bg-surface)' : 'transparent',
              color:
                activeMobileTab === 'right'
                  ? 'var(--color-brand)'
                  : 'var(--color-text-secondary)',
              boxShadow: activeMobileTab === 'right' ? 'var(--shadow-sm)' : 'none',
            }}
          >
            {rightLabel}
          </button>
        </div>

        <div className="flex-1 min-h-0 relative">
          <div className={activeMobileTab === 'left' ? 'h-full w-full flex flex-col' : 'hidden'}>
            {left}
          </div>
          <div className={activeMobileTab === 'right' ? 'h-full w-full flex flex-col' : 'hidden'}>
            {right}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="h-full w-full flex min-h-0 overflow-hidden">
      <div
        className="h-full min-w-0 flex flex-col overflow-hidden"
        style={{
          width: `calc(${(ratio * 100).toFixed(3)}% - 3px)`,
          backgroundColor: 'var(--color-bg-surface)',
        }}
      >
        {left}
      </div>

      {/* Draggable 6px hit-area splitter with 1px visual line */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="拖拽调整左右分栏宽度，双击重置"
        title="拖拽调整宽度，双击重置"
        onMouseDown={handleMouseDown}
        onDoubleClick={() => onRatioChange(defaultRatio)}
        className="group relative w-[6px] shrink-0 cursor-col-resize flex items-center justify-center select-none"
        style={{ backgroundColor: 'var(--color-bg-canvas)' }}
      >
        <div
          className="h-full transition-all"
          style={{
            width: dragging ? '2px' : '1px',
            backgroundColor: dragging ? 'var(--color-brand)' : 'var(--color-border-subtle)',
          }}
        />
        <div
          className="absolute inset-y-0 w-[2px] opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"
          style={{ backgroundColor: 'var(--color-brand)' }}
        />
      </div>

      <div
        className="h-full flex-1 min-w-0 flex flex-col overflow-hidden"
        style={{ backgroundColor: 'var(--color-bg-surface)' }}
      >
        {right}
      </div>
    </div>
  );
}
