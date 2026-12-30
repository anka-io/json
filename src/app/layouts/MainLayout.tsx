import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Braces,
  ChevronDown,
  Clock,
  FileText,
  Github,
  Globe,
  Image as ImageIcon,
  LayoutGrid,
  Lock,
  Moon,
  Paintbrush,
  Search,
  Star,
  Sun,
  Wrench,
} from 'lucide-react';
import { getToolsByCategory, TOOL_CATEGORIES } from '@/core/registry';
import type { ToolCategoryId } from '@/core/registry/types';
import { useAppStore } from '@/core/store/useAppStore';
import { CommandPalette } from '@/components/CommandPalette';
import { HistoryDrawer } from '@/components/HistoryDrawer';
import { ToastContainer } from '@/components/ToastContainer';

function CategoryIcon({ name }: { name: string }) {
  const props = { size: 15, strokeWidth: 1.75 };
  switch (name) {
    case 'Braces':
      return <Braces {...props} />;
    case 'Paintbrush':
      return <Paintbrush {...props} />;
    case 'Wrench':
      return <Wrench {...props} />;
    case 'Image':
      return <ImageIcon {...props} />;
    case 'Globe':
      return <Globe {...props} />;
    case 'FileText':
      return <FileText {...props} />;
    case 'Lock':
      return <Lock {...props} />;
    default:
      return <LayoutGrid {...props} />;
  }
}

interface MainLayoutProps {
  children: ReactNode;
}

export function MainLayout({ children }: MainLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const theme = useAppStore((s) => s.theme);
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  const favorites = useAppStore((s) => s.favorites);
  const toggleFavorite = useAppStore((s) => s.toggleFavorite);
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const setHistoryDrawerOpen = useAppStore((s) => s.setHistoryDrawerOpen);
  const pushToast = useAppStore((s) => s.pushToast);

  const [openCategory, setOpenCategory] = useState<ToolCategoryId | null>(null);
  const subnavRef = useRef<HTMLDivElement>(null);

  const isDirectory = location.pathname === '/directory';
  const isHomeFav = favorites.includes('json-formatter');

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (subnavRef.current && !subnavRef.current.contains(e.target as Node)) {
        setOpenCategory(null);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  return (
    <div
      className="h-[100dvh] w-full flex flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--color-bg-canvas)' }}
    >
      {/* Level 1: Global Header (52px) */}
      <header
        className="shrink-0 h-[52px] px-4 flex items-center justify-between border-b"
        style={{
          backgroundColor: 'var(--color-bg-surface)',
          borderColor: 'var(--color-border-subtle)',
          zIndex: 'var(--z-header)',
        }}
      >
        <div className="flex items-center gap-6 min-w-0">
          <Link
            to="/"
            className="flex items-center gap-1.5 text-[20px] font-bold tracking-tight shrink-0 no-underline"
            aria-label="OpenJson 首页"
          >
            <span style={{ color: 'var(--color-brand)' }}>Open</span>
            <span style={{ color: 'var(--color-text-primary)' }}>Json</span>
          </Link>

          <nav className="hidden sm:flex items-center gap-5" aria-label="主导航">
            <Link
              to="/"
              className="text-[14px] font-medium transition-colors no-underline"
              style={{
                color: !isDirectory ? 'var(--color-brand)' : 'var(--color-text-secondary)',
              }}
            >
              工具
            </Link>
            <Link
              to="/directory"
              className="text-[14px] font-medium transition-colors no-underline hover:text-[var(--color-text-primary)]"
              style={{
                color: isDirectory ? 'var(--color-brand)' : 'var(--color-text-secondary)',
              }}
            >
              应用广场
            </Link>
          </nav>
        </div>

        {/* Right utility icon buttons */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            aria-label="搜索工具 (Ctrl+K)"
            title="搜索工具 (Ctrl+K)"
            className="h-7 px-2 sm:w-auto flex items-center justify-center gap-1.5 rounded-[4px] transition-colors hover:bg-[var(--color-bg-hover)]"
            style={{ color: 'var(--color-text-secondary)' }}
          >
            <Search size={16} strokeWidth={1.75} />
            <span
              className="hidden md:inline-block text-[11px] px-1.5 py-0.5 rounded-[4px] border font-mono-code"
              style={{
                borderColor: 'var(--color-border-subtle)',
                color: 'var(--color-text-muted)',
                backgroundColor: 'var(--color-bg-subtle)',
              }}
            >
              Ctrl K
            </span>
          </button>

          <button
            type="button"
            onClick={() => setHistoryDrawerOpen(true)}
            aria-label="本地历史记录"
            title="本地历史记录"
            className="w-7 h-7 flex items-center justify-center rounded-[4px] transition-colors hover:bg-[var(--color-bg-hover)]"
            style={{ color: 'var(--color-text-secondary)' }}
          >
            <Clock size={16} strokeWidth={1.75} />
          </button>

          <button
            type="button"
            onClick={() => {
              toggleFavorite('json-formatter');
              pushToast('info', isHomeFav ? '已取消收藏当前工具' : '已收藏当前工具');
            }}
            aria-label={isHomeFav ? '取消收藏' : '收藏当前工具'}
            title={isHomeFav ? '已收藏' : '收藏当前工具'}
            className="w-7 h-7 flex items-center justify-center rounded-[4px] transition-colors hover:bg-[var(--color-bg-hover)]"
            style={{ color: isHomeFav ? 'var(--color-warning)' : 'var(--color-text-secondary)' }}
          >
            <Star size={16} strokeWidth={1.75} fill={isHomeFav ? 'currentColor' : 'none'} />
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? '切换到深色模式' : '切换到浅色模式'}
            title={theme === 'light' ? '切换到深色模式' : '切换到浅色模式'}
            className="w-7 h-7 flex items-center justify-center rounded-[4px] transition-colors hover:bg-[var(--color-bg-hover)]"
            style={{ color: 'var(--color-text-secondary)' }}
          >
            {theme === 'light' ? (
              <Sun size={16} strokeWidth={1.75} />
            ) : (
              <Moon size={16} strokeWidth={1.75} />
            )}
          </button>

          <button
            type="button"
            onClick={() => navigate('/directory')}
            aria-label="应用广场"
            title="应用广场"
            className="w-7 h-7 flex items-center justify-center rounded-[4px] transition-colors hover:bg-[var(--color-bg-hover)]"
            style={{ color: isDirectory ? 'var(--color-brand)' : 'var(--color-text-secondary)' }}
          >
            <LayoutGrid size={16} strokeWidth={1.75} />
          </button>

          <a
            href="https://github.com"
            target="_blank"
            rel="noreferrer"
            aria-label="GitHub 开源仓库"
            title="GitHub 开源仓库"
            className="w-7 h-7 flex items-center justify-center rounded-[4px] transition-colors hover:bg-[var(--color-bg-hover)]"
            style={{ color: 'var(--color-text-secondary)' }}
          >
            <Github size={16} strokeWidth={1.75} />
          </a>
        </div>
      </header>

      {/* Level 2: Category Sub-Navigation Bar (40px) */}
      <div
        ref={subnavRef}
        className="shrink-0 h-[40px] px-4 flex items-center justify-between border-b relative"
        style={{
          backgroundColor: 'var(--color-bg-subtle)',
          borderColor: 'var(--color-border-subtle)',
          zIndex: 'var(--z-dropdown)',
        }}
      >
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-1">
          {TOOL_CATEGORIES.map((cat) => {
            const isOpen = openCategory === cat.id;
            const isActiveCat = cat.id === 'json' && !isDirectory;
            return (
              <div key={cat.id} className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setOpenCategory(isOpen ? null : cat.id)}
                  aria-expanded={isOpen}
                  className="h-7 px-2.5 rounded-[4px] flex items-center gap-1.5 text-[13px] transition-colors hover:bg-[var(--color-bg-hover)]"
                  style={{
                    color:
                      isActiveCat || isOpen
                        ? 'var(--color-brand)'
                        : 'var(--color-text-secondary)',
                    backgroundColor: isOpen ? 'var(--color-bg-hover)' : 'transparent',
                    fontWeight: isActiveCat ? 500 : 400,
                  }}
                >
                  <CategoryIcon name={cat.iconName} />
                  <span>{cat.label}</span>
                  <ChevronDown
                    size={13}
                    strokeWidth={1.75}
                    className={`transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    style={{ color: 'var(--color-text-muted)' }}
                  />
                </button>
              </div>
            );
          })}

          <Link
            to="/directory"
            className="shrink-0 h-7 px-2.5 rounded-[4px] flex items-center gap-1.5 text-[13px] transition-colors hover:bg-[var(--color-bg-hover)] no-underline"
            style={{
              color: isDirectory ? 'var(--color-brand)' : 'var(--color-text-secondary)',
              fontWeight: isDirectory ? 500 : 400,
            }}
          >
            <LayoutGrid size={15} strokeWidth={1.75} />
            <span>应用广场</span>
          </Link>
        </div>

        {/* Subtle right tagline matching Json.cn */}
        <span
          className="hidden xl:inline-block text-[12px] shrink-0 pl-4 select-none"
          style={{ color: 'var(--color-text-muted)' }}
        >
          本地解析 · 零上传 · 开源无广告
        </span>

        {/* Category Dropdown Overlay */}
        {openCategory && (
          <div
            className="absolute left-4 top-[42px] w-[300px] sm:w-[340px] rounded-[8px] border p-1.5"
            style={{
              backgroundColor: 'var(--color-bg-elevated)',
              borderColor: 'var(--color-border-subtle)',
              boxShadow: 'var(--shadow-md)',
              zIndex: 'var(--z-dropdown)',
            }}
          >
            {getToolsByCategory(openCategory).map((tool) => (
              <button
                key={tool.id}
                type="button"
                onClick={() => {
                  setOpenCategory(null);
                  if (tool.status === 'ready') {
                    navigate(tool.path);
                  } else {
                    pushToast('info', `「${tool.name}」规划中，欢迎提 PR 一起共建`);
                  }
                }}
                className="w-full px-2.5 py-2 rounded-[6px] text-left flex items-start justify-between gap-2 transition-colors hover:bg-[var(--color-bg-hover)]"
              >
                <div className="min-w-0">
                  <div
                    className="text-[13px] font-medium truncate"
                    style={{ color: 'var(--color-text-primary)' }}
                  >
                    {tool.name}
                  </div>
                  <div
                    className="text-[12px] truncate mt-0.5"
                    style={{ color: 'var(--color-text-muted)' }}
                  >
                    {tool.description}
                  </div>
                </div>
                {tool.status === 'ready' ? (
                  <span
                    className="shrink-0 text-[11px] px-1.5 py-0.5 rounded-[4px] font-medium"
                    style={{
                      backgroundColor: 'var(--color-brand-subtle)',
                      color: 'var(--color-brand)',
                    }}
                  >
                    可用
                  </span>
                ) : (
                  <span
                    className="shrink-0 text-[11px] px-1.5 py-0.5 rounded-[4px]"
                    style={{
                      backgroundColor: 'var(--color-bg-subtle)',
                      color: 'var(--color-text-muted)',
                    }}
                  >
                    Soon
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Content Area (calc(100dvh - 92px)) */}
      <main className="flex-1 min-h-0 w-full overflow-hidden">{children}</main>

      {/* Global Overlays */}
      <CommandPalette />
      <HistoryDrawer />
      <ToastContainer />
    </div>
  );
}
