import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ArrowRight, Sparkles, X } from 'lucide-react';
import { searchTools, TOOL_CATEGORIES } from '@/core/registry';
import { useAppStore } from '@/core/store/useAppStore';

export function CommandPalette() {
  const open = useAppStore((s) => s.commandPaletteOpen);
  const setOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const pushToast = useAppStore((s) => s.pushToast);
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => searchTools(query), [query]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(!open);
      } else if (e.key === 'Escape' && open) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, setOpen]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  if (!open) return null;

  const handleSelect = (idx: number) => {
    const tool = results[idx];
    if (!tool) return;
    setOpen(false);
    if (tool.status === 'ready') {
      navigate(tool.path);
    } else {
      pushToast('info', `「${tool.name}」正在规划开发中，欢迎参与开源贡献`);
    }
  };

  return (
    <div
      className="fixed inset-0 flex items-start justify-center pt-[12vh] px-4"
      style={{ zIndex: 'var(--z-modal)', backgroundColor: 'rgba(15, 23, 42, 0.45)' }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div
        className="w-full max-w-[540px] rounded-[12px] border overflow-hidden flex flex-col"
        style={{
          backgroundColor: 'var(--color-bg-elevated)',
          borderColor: 'var(--color-border-subtle)',
          boxShadow: 'var(--shadow-lg)',
        }}
        role="dialog"
        aria-modal="true"
        aria-label="全局工具搜索"
      >
        <div
          className="flex items-center gap-2 px-3 h-12 border-b"
          style={{ borderColor: 'var(--color-border-subtle)' }}
        >
          <Search size={16} strokeWidth={1.75} style={{ color: 'var(--color-text-muted)' }} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIndex((i) => Math.min(results.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIndex((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                handleSelect(selectedIndex);
              }
            }}
            placeholder="搜索工具名称或关键词（如 JSON、Base64、JWT、Diff）..."
            className="flex-1 bg-transparent border-0 outline-none text-[14px]"
            style={{ color: 'var(--color-text-primary)' }}
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="关闭搜索"
            className="w-7 h-7 flex items-center justify-center rounded-[4px] hover:bg-[var(--color-bg-hover)]"
            style={{ color: 'var(--color-text-muted)' }}
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>

        <div className="max-h-[360px] overflow-y-auto py-1.5">
          {results.length === 0 ? (
            <div className="py-10 text-center text-[13px]" style={{ color: 'var(--color-text-muted)' }}>
              未找到匹配的工具
            </div>
          ) : (
            results.map((tool, idx) => {
              const cat = TOOL_CATEGORIES.find((c) => c.id === tool.category);
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => handleSelect(idx)}
                  className="w-full px-3 py-2 flex items-center justify-between text-left transition-colors"
                  style={{
                    backgroundColor: isSelected ? 'var(--color-bg-hover)' : 'transparent',
                  }}
                >
                  <div className="min-w-0 pr-3">
                    <div className="flex items-center gap-2">
                      <span
                        className="text-[13px] font-medium truncate"
                        style={{ color: 'var(--color-text-primary)' }}
                      >
                        {tool.name}
                      </span>
                      {cat && (
                        <span
                          className="text-[11px] px-1.5 py-0.5 rounded-[4px]"
                          style={{
                            backgroundColor: 'var(--color-bg-subtle)',
                            color: 'var(--color-text-muted)',
                          }}
                        >
                          {cat.label}
                        </span>
                      )}
                      {tool.status === 'coming_soon' && (
                        <span
                          className="text-[11px] px-1.5 py-0.5 rounded-[4px]"
                          style={{
                            backgroundColor: 'var(--color-warning-bg)',
                            color: 'var(--color-warning)',
                          }}
                        >
                          Soon
                        </span>
                      )}
                    </div>
                    <p
                      className="text-[12px] truncate mt-0.5"
                      style={{ color: 'var(--color-text-muted)' }}
                    >
                      {tool.description}
                    </p>
                  </div>
                  {tool.status === 'ready' ? (
                    <ArrowRight size={14} strokeWidth={1.75} style={{ color: 'var(--color-brand)' }} />
                  ) : (
                    <Sparkles size={14} strokeWidth={1.75} style={{ color: 'var(--color-text-muted)' }} />
                  )}
                </button>
              );
            })
          )}
        </div>

        <div
          className="px-3 py-2 border-t flex items-center justify-between text-[12px]"
          style={{
            borderColor: 'var(--color-border-subtle)',
            backgroundColor: 'var(--color-bg-subtle)',
            color: 'var(--color-text-muted)',
          }}
        >
          <span>↑↓ 选择 · Enter 打开 · Esc 关闭</span>
          <span>Ctrl + K</span>
        </div>
      </div>
    </div>
  );
}
