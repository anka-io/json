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
  ShieldCheck,
  Star,
  Sun,
  Wrench,
} from 'lucide-react';
import { getToolsByCategory, TOOL_CATEGORIES } from '@/core/registry';
import { useAppStore } from '@/core/store/useAppStore';
import { CommandPalette } from '@/components/CommandPalette';
import { HistoryDrawer } from '@/components/HistoryDrawer';
import { ToastContainer } from '@/components/ToastContainer';

function CategoryIcon({ name }: { name: string }) {
  const props = { size: 14, strokeWidth: 1.8 };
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

function BrandMark() {
  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 32 32"
      fill="none"
      className="shrink-0"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="8" fill="var(--color-brand)" />
      <path
        d="M12.5 9.5C10.8 9.5 10.2 10.6 10.2 12V13.8C10.2 14.9 9.4 15.6 8.3 16C9.4 16.4 10.2 17.1 10.2 18.2V20C10.2 21.4 10.8 22.5 12.5 22.5"
        stroke="#ffffff"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M19.5 9.5C21.2 9.5 21.8 10.6 21.8 12V13.8C21.8 14.9 22.6 15.6 23.7 16C22.6 16.4 21.8 17.1 21.8 18.2V20C21.8 21.4 21.2 22.5 19.5 22.5"
        stroke="#ffffff"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="16" r="1.9" fill="#ffffff" />
    </svg>
  );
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
  const historyCount = useAppStore((s) => s.history.length);
  const toggleFavorite = useAppStore((s) => s.toggleFavorite);
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const setHistoryDrawerOpen = useAppStore((s) => s.setHistoryDrawerOpen);
  const pushToast = useAppStore((s) => s.pushToast);

  const [megaMenuOpen, setMegaMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const isDirectory = location.pathname === '/directory';
  const isHomeFav = favorites.includes('json-formatter');

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMegaMenuOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMegaMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onEsc);
    };
  }, []);

  return (
    <div
      className="h-[100dvh] w-full flex flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--color-bg-canvas)' }}
    >
      {/* Clean Single-Row Global Header (52px) */}
      <header
        className="shrink-0 h-[52px] px-3 sm:px-4 flex items-center justify-between gap-3 border-b relative"
        style={{
          backgroundColor: 'var(--color-bg-surface)',
          borderColor: 'var(--color-border-subtle)',
          zIndex: 'var(--z-header)',
        }}
      >
        {/* Left: Brand + Tool Switcher Mega-Menu + Directory */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <Link
            to="/"
            className="flex items-center gap-2 shrink-0 no-underline group"
            aria-label="OpenJson 首页"
          >
            <BrandMark />
            <span className="text-[16px] font-bold tracking-tight flex items-center">
              <span style={{ color: 'var(--color-text-primary)' }}>Open</span>
              <span style={{ color: 'var(--color-brand)' }}>Json</span>
            </span>
          </Link>

          <div
            className="hidden sm:block w-[1px] h-4 shrink-0"
            style={{ backgroundColor: 'var(--color-border-subtle)' }}
          />

          {/* Tool Category Mega-Menu Trigger */}
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMegaMenuOpen((o) => !o)}
              aria-expanded={megaMenuOpen}
              className="h-8 px-2.5 rounded-[7px] inline-flex items-center gap-1.5 text-[13px] font-medium transition-colors"
              style={{
                backgroundColor: megaMenuOpen
                  ? 'var(--color-bg-hover)'
                  : !isDirectory
                    ? 'var(--color-brand-subtle)'
                    : 'transparent',
                color: !isDirectory || megaMenuOpen ? 'var(--color-brand)' : 'var(--color-text-secondary)',
              }}
            >
              <Braces size={14} strokeWidth={1.85} />
              <span className="truncate max-w-[110px] sm:max-w-none">JSON 格式化</span>
              <ChevronDown
                size={13}
                strokeWidth={1.85}
                className={`transition-transform duration-150 ${megaMenuOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {/* Multi-Column Extensible Tools Mega-Menu */}
            {megaMenuOpen && (
              <div
                className="absolute left-0 top-[42px] w-[min(92vw,660px)] rounded-[12px] border p-4"
                style={{
                  backgroundColor: 'var(--color-bg-elevated)',
                  borderColor: 'var(--color-border-subtle)',
                  boxShadow: 'var(--shadow-lg)',
                  zIndex: 'var(--z-dropdown)',
                }}
              >
                <div className="flex items-center justify-between pb-3 mb-3 border-b" style={{ borderColor: 'var(--color-border-subtle)' }}>
                  <div>
                    <div className="text-[13px] font-semibold" style={{ color: 'var(--color-text-primary)' }}>
                      开发者工具箱
                    </div>
                    <div className="text-[12px]" style={{ color: 'var(--color-text-muted)' }}>
                      所有工具均纯前端本地运行，数据零上传
                    </div>
                  </div>
                  <Link
                    to="/directory"
                    onClick={() => setMegaMenuOpen(false)}
                    className="h-7 px-2.5 rounded-[6px] text-[12px] font-medium inline-flex items-center gap-1 no-underline transition-colors hover:bg-[var(--color-bg-hover)]"
                    style={{ color: 'var(--color-brand)' }}
                  >
                    <LayoutGrid size={13} strokeWidth={1.8} />
                    查看全部
                  </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-4 max-h-[60vh] overflow-y-auto pr-1">
                  {TOOL_CATEGORIES.map((cat) => {
                    const tools = getToolsByCategory(cat.id);
                    return (
                      <div key={cat.id} className="flex flex-col gap-1">
                        <div
                          className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-semibold uppercase tracking-wide"
                          style={{ color: 'var(--color-text-muted)' }}
                        >
                          <CategoryIcon name={cat.iconName} />
                          <span>{cat.label}</span>
                        </div>
                        {tools.map((tool) => (
                          <button
                            key={tool.id}
                            type="button"
                            onClick={() => {
                              setMegaMenuOpen(false);
                              if (tool.status === 'ready') {
                                navigate(tool.path);
                              } else {
                                pushToast('info', `「${tool.name}」正在规划开发中，欢迎参与开源贡献`);
                              }
                            }}
                            className="w-full px-2 py-1.5 rounded-[6px] text-left flex items-center justify-between gap-2 text-[13px] transition-colors hover:bg-[var(--color-bg-hover)]"
                            style={{
                              color:
                                tool.status === 'ready'
                                  ? 'var(--color-text-primary)'
                                  : 'var(--color-text-secondary)',
                            }}
                          >
                            <span className="truncate font-medium">
                              {tool.shortName ?? tool.name}
                            </span>
                            {tool.status === 'ready' ? (
                              <span
                                className="w-1.5 h-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: 'var(--color-brand)' }}
                              />
                            ) : (
                              <span
                                className="text-[10px] px-1.5 py-0.5 rounded-[4px] shrink-0"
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
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <Link
            to="/directory"
            className="hidden md:inline-flex h-8 px-2.5 rounded-[7px] items-center gap-1.5 text-[13px] font-medium transition-colors no-underline hover:bg-[var(--color-bg-hover)]"
            style={{
              color: isDirectory ? 'var(--color-brand)' : 'var(--color-text-secondary)',
              backgroundColor: isDirectory ? 'var(--color-brand-subtle)' : 'transparent',
            }}
          >
            <LayoutGrid size={14} strokeWidth={1.8} />
            应用广场
          </Link>
        </div>

        {/* Right: Privacy Pill + Search Bar + Utility Icons */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div
            className="hidden xl:inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-[12px] select-none"
            style={{
              backgroundColor: 'var(--color-bg-subtle)',
              color: 'var(--color-text-muted)',
            }}
          >
            <ShieldCheck size={13} strokeWidth={1.8} style={{ color: 'var(--color-brand)' }} />
            <span>纯本地解析 · 零上传</span>
          </div>

          {/* Search Command Bar Pill */}
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            aria-label="搜索工具 (Ctrl+K)"
            className="h-8 px-2.5 sm:w-[190px] lg:w-[220px] rounded-[7px] border flex items-center justify-between gap-2 text-[12px] transition-colors hover:border-[var(--color-border-strong)]"
            style={{
              backgroundColor: 'var(--color-bg-subtle)',
              borderColor: 'var(--color-border-subtle)',
              color: 'var(--color-text-muted)',
            }}
          >
            <span className="inline-flex items-center gap-1.5 truncate">
              <Search size={14} strokeWidth={1.8} />
              <span className="hidden sm:inline">搜索工具...</span>
            </span>
            <kbd
              className="hidden sm:inline-block text-[11px] px-1.5 py-0.5 rounded-[4px] border font-mono-code leading-none"
              style={{
                backgroundColor: 'var(--color-bg-surface)',
                borderColor: 'var(--color-border-subtle)',
                color: 'var(--color-text-muted)',
              }}
            >
              Ctrl K
            </kbd>
          </button>

          <div
            className="hidden sm:block w-[1px] h-4 mx-0.5"
            style={{ backgroundColor: 'var(--color-border-subtle)' }}
          />

          <button
            type="button"
            onClick={() => setHistoryDrawerOpen(true)}
            aria-label="本地历史记录"
            title="本地历史记录"
            className="relative w-8 h-8 flex items-center justify-center rounded-[7px] transition-colors hover:bg-[var(--color-bg-hover)]"
            style={{ color: 'var(--color-text-secondary)' }}
          >
            <Clock size={16} strokeWidth={1.75} />
            {historyCount > 0 && (
              <span
                className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: 'var(--color-brand)' }}
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              toggleFavorite('json-formatter');
              pushToast('info', isHomeFav ? '已取消收藏当前工具' : '已收藏当前工具');
            }}
            aria-label={isHomeFav ? '取消收藏' : '收藏当前工具'}
            title={isHomeFav ? '已收藏' : '收藏当前工具'}
            className="hidden sm:flex w-8 h-8 items-center justify-center rounded-[7px] transition-colors hover:bg-[var(--color-bg-hover)]"
            style={{ color: isHomeFav ? 'var(--color-warning)' : 'var(--color-text-secondary)' }}
          >
            <Star size={16} strokeWidth={1.75} fill={isHomeFav ? 'currentColor' : 'none'} />
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? '切换到深色模式' : '切换到浅色模式'}
            title={theme === 'light' ? '切换到深色模式' : '切换到浅色模式'}
            className="w-8 h-8 flex items-center justify-center rounded-[7px] transition-colors hover:bg-[var(--color-bg-hover)]"
            style={{ color: 'var(--color-text-secondary)' }}
          >
            {theme === 'light' ? (
              <Sun size={16} strokeWidth={1.75} />
            ) : (
              <Moon size={16} strokeWidth={1.75} />
            )}
          </button>

          <a
            href="https://github.com"
            target="_blank"
            rel="noreferrer"
            aria-label="GitHub 开源仓库"
            title="GitHub 开源仓库"
            className="hidden sm:flex w-8 h-8 items-center justify-center rounded-[7px] transition-colors hover:bg-[var(--color-bg-hover)]"
            style={{ color: 'var(--color-text-secondary)' }}
          >
            <Github size={16} strokeWidth={1.75} />
          </a>
        </div>
      </header>

      {/* Main Content Area (calc(100dvh - 52px)) */}
      <main className="flex-1 min-h-0 w-full overflow-hidden">{children}</main>

      {/* Global Overlays */}
      <CommandPalette />
      <HistoryDrawer />
      <ToastContainer />
    </div>
  );
}
