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
  leftLabel = '原始 JSON',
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

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    e.preventDefault();
    setDragging(true);
  }, []);

  useEffect(() => {
    if (!dragging) return;

    const handlePointerMove = (e: PointerEvent) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return;
      const nextRatio = (e.clientX - rect.left) / rect.width;
      const minRatio = Math.max(0.24, 300 / rect.width);
      const maxRatio = Math.min(0.76, 1 - 320 / rect.width);
      onRatioChange(Math.min(maxRatio, Math.max(minRatio, nextRatio)));
    };

    const handlePointerUp = () => setDragging(false);

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [dragging, onRatioChange]);

  const cardStyle = {
    backgroundColor: 'var(--color-bg-surface)',
    borderColor: 'var(--color-border-subtle)',
    boxShadow: 'var(--shadow-card)',
  };

  if (rightFullscreen) {
    return (
      <div className="h-full w-full p-2.5 sm:p-3 flex flex-col min-h-0">
        <div
          className="h-full w-full flex flex-col min-h-0 rounded-[10px] border overflow-hidden"
          style={cardStyle}
        >
          {right}
        </div>
      </div>
    );
  }

  if (isCompact) {
    return (
      <div className="h-full w-full p-2.5 flex flex-col gap-2.5 min-h-0">
        {/* Segmented mobile/tablet tab switcher */}
        <div
          className="shrink-0 flex items-center gap-1 p-1 rounded-[9px]"
          style={{
            backgroundColor: 'var(--color-bg-control)',
          }}
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeMobileTab === 'left'}
            onClick={() => setActiveMobileTab('left')}
            className="flex-1 h-9 rounded-[7px] text-[13px] font-medium transition-all"
            style={{
              backgroundColor:
                activeMobileTab === 'left' ? 'var(--color-bg-surface)' : 'transparent',
              color:
                activeMobileTab === 'left'
                  ? 'var(--color-text-primary)'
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
            className="flex-1 h-9 rounded-[7px] text-[13px] font-medium transition-all"
            style={{
              backgroundColor:
                activeMobileTab === 'right' ? 'var(--color-bg-surface)' : 'transparent',
              color:
                activeMobileTab === 'right'
                  ? 'var(--color-text-primary)'
                  : 'var(--color-text-secondary)',
              boxShadow: activeMobileTab === 'right' ? 'var(--shadow-sm)' : 'none',
            }}
          >
            {rightLabel}
          </button>
        </div>

        <div
          className="flex-1 min-h-0 rounded-[10px] border overflow-hidden flex flex-col"
          style={cardStyle}
        >
          <div className={activeMobileTab === 'left' ? 'h-full w-full flex flex-col min-h-0' : 'hidden'}>
            {left}
          </div>
          <div className={activeMobileTab === 'right' ? 'h-full w-full flex flex-col min-h-0' : 'hidden'}>
            {right}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="h-full w-full flex min-h-0 overflow-hidden"
      style={{ padding: 'var(--canvas-padding)' }}
    >
      {/* Left Floating Card */}
      <div
        className="h-full min-w-0 flex flex-col overflow-hidden rounded-[10px] border"
        style={{
          ...cardStyle,
          width: `calc(${(ratio * 100).toFixed(3)}% - 6px)`,
        }}
      >
        {left}
      </div>

      {/* Subtle 12px Breathing Gap with Hover Pill Drag Handle */}
      <div
        role="separator"
        tabIndex={0}
        aria-orientation="vertical"
        aria-valuenow={Math.round(ratio * 100)}
        aria-valuemin={25}
        aria-valuemax={75}
        aria-label="拖拽或使用方向键调整左右分栏宽度，双击重置"
        title="拖拽调整宽度，双击重置比例"
        onPointerDown={handlePointerDown}
        onDoubleClick={() => onRatioChange(defaultRatio)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') {
            e.preventDefault();
            onRatioChange(Math.max(0.25, ratio - 0.03));
          } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            onRatioChange(Math.min(0.75, ratio + 0.03));
          } else if (e.key === 'Home') {
            e.preventDefault();
            onRatioChange(defaultRatio);
          }
        }}
        className="group w-[12px] shrink-0 cursor-col-resize flex items-center justify-center select-none touch-none"
      >
        <div
          className="w-[4px] h-10 rounded-full transition-all duration-150"
          style={{
            backgroundColor: dragging
              ? 'var(--color-brand)'
              : 'var(--color-border-default)',
            opacity: dragging ? 1 : 0.65,
            transform: dragging ? 'scaleY(1.25)' : 'scaleY(1)',
          }}
        />
      </div>

      {/* Right Floating Card */}
      <div
        className="h-full flex-1 min-w-0 flex flex-col overflow-hidden rounded-[10px] border"
        style={cardStyle}
      >
        {right}
      </div>
    </div>
  );
}
