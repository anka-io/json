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
  MoveHorizontal,
  Paintbrush,
  PanelLeft,
  PanelLeftClose,
  Search,
  ShieldCheck,
  Star,
  Sun,
  Wrench,
} from 'lucide-react';
import {
  getToolById,
  getToolByPath,
  getToolsByCategory,
  TOOL_CATEGORIES,
  TOOLS_REGISTRY,
} from '@/core/registry';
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
  const sidebarPreference = useAppStore((s) => s.sidebarPreference);
  const setSidebarPreference = useAppStore((s) => s.setSidebarPreference);
  const wideMode = useAppStore((s) => s.wideMode);
  const toggleWideMode = useAppStore((s) => s.toggleWideMode);
  const pushToast = useAppStore((s) => s.pushToast);

  const [megaMenuOpen, setMegaMenuOpen] = useState(false);
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1440,
  );
  const menuRef = useRef<HTMLDivElement>(null);

  const isDesktop = viewportWidth >= 1024;
  const isLargeMonitor = viewportWidth >= 1680;
  const sidebarVisible =
    isDesktop &&
    (sidebarPreference === 'open' || (sidebarPreference === 'auto' && isLargeMonitor));

  const isDirectory = location.pathname === '/directory';
  const activeTool = getToolByPath(location.pathname);
  const activeCategory = TOOL_CATEGORIES.find((c) => c.id === activeTool?.category);
  const isCurrentFav = activeTool ? favorites.includes(activeTool.id) : false;
  const readyCount = TOOLS_REGISTRY.filter((t) => t.status === 'ready').length;

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const descEl = document.querySelector('meta[name="description"]');
    if (isDirectory) {
      document.title = '应用广场 — OpenJson';
      descEl?.setAttribute(
        'content',
        `OpenJson 应用广场 — 全部 ${readyCount} 款开源纯本地运行的开发者在线工具合集。`,
      );
    } else if (activeTool) {
      document.title = `${activeTool.shortName ?? activeTool.name} — OpenJson`;
      descEl?.setAttribute('content', `${activeTool.name}：${activeTool.description} — OpenJson`);
    } else {
      document.title = 'OpenJson — 开源 JSON 格式化与在线工具';
      descEl?.setAttribute(
        'content',
        'OpenJson — 开源、无广告、纯本地隐私优先的在线 JSON 格式化、树形编辑与开发者工具平台',
      );
    }
  }, [activeTool, isDirectory, readyCount]);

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

  const handleToggleSidebar = () => {
    const nextVisible = !sidebarVisible;
    const defaultForScreen = isLargeMonitor;
    setSidebarPreference(nextVisible === defaultForScreen ? 'auto' : nextVisible ? 'open' : 'closed');
  };

  const handleToolClick = (toolId: string, path: string, status: 'ready' | 'coming_soon', name: string) => {
    setMegaMenuOpen(false);
    if (status === 'ready') {
      navigate(path);
    } else {
      pushToast('info', `「${name}」正在按计划开发中（#${toolId}）`);
    }
  };

  // On 24"+ monitors, constrain content cleanly unless user explicitly enabled edge-to-edge wideMode
  const containerMaxWidth =
    !isLargeMonitor || wideMode ? 'none' : sidebarVisible ? '1840px' : '1600px';

  const favoriteTools = favorites
    .map((id) => getToolById(id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  return (
    <div
      className="h-[100dvh] w-full flex flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--color-bg-canvas)' }}
    >
      {/* Clean Single-Row Global Header */}
      <header
        className="shrink-0 w-full border-b relative"
        style={{
          height: 'var(--header-height)',
          backgroundColor: 'var(--color-bg-surface)',
          borderColor: 'var(--color-border-subtle)',
          zIndex: 'var(--z-header)',
        }}
      >
        <div
          className="h-full w-full mx-auto px-3 sm:px-4 flex items-center justify-between gap-3"
          style={{ maxWidth: containerMaxWidth }}
        >
          {/* Left: Sidebar Toggle + Brand + Tool Switcher Mega-Menu + Directory */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            {isDesktop && (
              <button
                type="button"
                onClick={handleToggleSidebar}
                aria-label={sidebarVisible ? '收起侧边工具栏' : '展开侧边工具栏'}
                title={sidebarVisible ? '收起侧边工具栏' : '展开侧边工具栏'}
                className="w-8 h-8 flex items-center justify-center rounded-[7px] shrink-0 transition-colors hover:bg-[var(--color-bg-hover)]"
                style={{ color: 'var(--color-text-secondary)' }}
              >
                {sidebarVisible ? (
                  <PanelLeftClose size={16} strokeWidth={1.8} />
                ) : (
                  <PanelLeft size={16} strokeWidth={1.8} />
                )}
              </button>
            )}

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
            <div ref={menuRef} className="relative min-w-0">
              <button
                type="button"
                onClick={() => setMegaMenuOpen((o) => !o)}
                aria-expanded={megaMenuOpen}
                className="h-8 px-2 sm:px-2.5 rounded-[7px] inline-flex items-center gap-1.5 text-[13px] font-medium transition-colors max-w-full"
                style={{
                  backgroundColor: megaMenuOpen
                    ? 'var(--color-bg-hover)'
                    : !isDirectory
                      ? 'var(--color-brand-subtle)'
                      : 'transparent',
                  color: !isDirectory || megaMenuOpen ? 'var(--color-brand)' : 'var(--color-text-secondary)',
                }}
              >
                <CategoryIcon name={activeCategory?.iconName ?? 'Braces'} />
                <span className="truncate max-w-[92px] sm:max-w-none">
                  {activeTool ? (activeTool.shortName ?? activeTool.name) : '切换工具'}
                </span>
                <ChevronDown
                  size={13}
                  strokeWidth={1.85}
                  className={`shrink-0 transition-transform duration-150 ${megaMenuOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {/* Multi-Column Extensible Tools Mega-Menu */}
              {megaMenuOpen && (
                <div
                  className="fixed inset-x-3 top-[58px] sm:inset-x-auto sm:absolute sm:left-0 sm:top-[42px] sm:w-[min(92vw,660px)] rounded-[12px] border p-4"
                  style={{
                    backgroundColor: 'var(--color-bg-elevated)',
                    borderColor: 'var(--color-border-subtle)',
                    boxShadow: 'var(--shadow-lg)',
                    zIndex: 'var(--z-dropdown)',
                  }}
                >
                  <div
                    className="flex items-center justify-between pb-3 mb-3 border-b"
                    style={{ borderColor: 'var(--color-border-subtle)' }}
                  >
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
                          {tools.map((tool) => {
                            const isActive = activeTool?.id === tool.id;
                            return (
                              <button
                                key={tool.id}
                                type="button"
                                onClick={() =>
                                  handleToolClick(tool.id, tool.path, tool.status, tool.name)
                                }
                                className="w-full px-2 py-1.5 rounded-[6px] text-left flex items-center justify-between gap-2 text-[13px] transition-colors hover:bg-[var(--color-bg-hover)]"
                                style={{
                                  backgroundColor: isActive ? 'var(--color-brand-subtle)' : 'transparent',
                                  color: isActive
                                    ? 'var(--color-brand)'
                                    : tool.status === 'ready'
                                      ? 'var(--color-text-primary)'
                                      : 'var(--color-text-secondary)',
                                }}
                              >
                                <span className="truncate font-medium">
                                  {tool.shortName ?? tool.name}
                                </span>
                                {isActive ? (
                                  <span
                                    className="w-1.5 h-1.5 rounded-full shrink-0"
                                    style={{ backgroundColor: 'var(--color-brand)' }}
                                  />
                                ) : tool.status === 'coming_soon' ? (
                                  <span
                                    className="text-[10px] px-1.5 py-0.5 rounded-[4px] shrink-0"
                                    style={{
                                      backgroundColor: 'var(--color-bg-subtle)',
                                      color: 'var(--color-text-muted)',
                                    }}
                                  >
                                    Soon
                                  </span>
                                ) : null}
                              </button>
                            );
                          })}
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
              className="h-8 px-2.5 sm:w-[190px] lg:w-[220px] 2xl:w-[250px] rounded-[7px] border flex items-center justify-between gap-2 text-[12px] transition-colors hover:border-[var(--color-border-strong)]"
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

            {isLargeMonitor && (
              <button
                type="button"
                onClick={toggleWideMode}
                aria-label={wideMode ? '切换为居中视宽' : '切换为宽屏铺满'}
                title={wideMode ? '当前：宽屏铺满（点击居中）' : '当前：黄金视宽居中（点击铺满）'}
                className="w-8 h-8 flex items-center justify-center rounded-[7px] transition-colors hover:bg-[var(--color-bg-hover)]"
                style={{
                  color: wideMode ? 'var(--color-brand)' : 'var(--color-text-secondary)',
                  backgroundColor: wideMode ? 'var(--color-brand-subtle)' : 'transparent',
                }}
              >
                <MoveHorizontal size={16} strokeWidth={1.75} />
              </button>
            )}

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

            {activeTool && (
              <button
                type="button"
                onClick={() => {
                  toggleFavorite(activeTool.id);
                  pushToast('info', isCurrentFav ? '已取消收藏当前工具' : '已收藏当前工具');
                }}
                aria-label={isCurrentFav ? '取消收藏' : '收藏当前工具'}
                title={isCurrentFav ? '已收藏' : '收藏当前工具'}
                className="hidden sm:flex w-8 h-8 items-center justify-center rounded-[7px] transition-colors hover:bg-[var(--color-bg-hover)]"
                style={{ color: isCurrentFav ? 'var(--color-warning)' : 'var(--color-text-secondary)' }}
              >
                <Star size={16} strokeWidth={1.75} fill={isCurrentFav ? 'currentColor' : 'none'} />
              </button>
            )}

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
              href="https://github.com/anka-io/json"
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
        </div>
      </header>

      {/* Body Wrapper — Centered Max-Width on 24"+ monitors + Optional Left Tool Sidebar */}
      <div
        className="flex-1 min-h-0 w-full mx-auto flex overflow-hidden"
        style={{ maxWidth: containerMaxWidth }}
      >
        {sidebarVisible && (
          <aside
            aria-label="工具快捷导航栏"
            className="shrink-0 h-full flex flex-col"
            style={{
              width: 'var(--sidebar-width)',
              paddingTop: 'var(--canvas-padding)',
              paddingBottom: 'var(--canvas-padding)',
              paddingLeft: 'var(--canvas-padding)',
              paddingRight: 0,
            }}
          >
            <div
              className="h-full w-full rounded-[10px] border flex flex-col overflow-hidden"
              style={{
                backgroundColor: 'var(--color-bg-surface)',
                borderColor: 'var(--color-border-subtle)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <div className="flex-1 min-h-0 overflow-y-auto p-2.5 flex flex-col gap-3.5">
                {favoriteTools.length > 0 && (
                  <div className="flex flex-col gap-0.5">
                    <div
                      className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-semibold tracking-wide"
                      style={{ color: 'var(--color-text-muted)' }}
                    >
                      <Star size={12} strokeWidth={1.8} style={{ color: 'var(--color-warning)' }} />
                      <span>常用收藏</span>
                    </div>
                    {favoriteTools.map((tool) => {
                      const isActive = activeTool?.id === tool.id;
                      return (
                        <button
                          key={`fav-${tool.id}`}
                          type="button"
                          onClick={() =>
                            handleToolClick(tool.id, tool.path, tool.status, tool.name)
                          }
                          className="w-full px-2.5 py-1.5 rounded-[7px] text-left flex items-center justify-between gap-2 text-[13px] transition-colors hover:bg-[var(--color-bg-hover)]"
                          style={{
                            backgroundColor: isActive ? 'var(--color-brand-subtle)' : 'transparent',
                            color: isActive ? 'var(--color-brand)' : 'var(--color-text-primary)',
                            fontWeight: isActive ? 600 : 500,
                          }}
                        >
                          <span className="truncate">{tool.shortName ?? tool.name}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {TOOL_CATEGORIES.map((cat) => {
                  const tools = getToolsByCategory(cat.id);
                  return (
                    <div key={cat.id} className="flex flex-col gap-0.5">
                      <div
                        className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-semibold tracking-wide"
                        style={{ color: 'var(--color-text-muted)' }}
                      >
                        <CategoryIcon name={cat.iconName} />
                        <span>{cat.label}</span>
                      </div>
                      {tools.map((tool) => {
                        const isActive = activeTool?.id === tool.id;
                        const isReady = tool.status === 'ready';
                        return (
                          <button
                            key={tool.id}
                            type="button"
                            onClick={() =>
                              handleToolClick(tool.id, tool.path, tool.status, tool.name)
                            }
                            className="w-full px-2.5 py-1.5 rounded-[7px] text-left flex items-center justify-between gap-2 text-[13px] transition-colors hover:bg-[var(--color-bg-hover)]"
                            style={{
                              backgroundColor: isActive
                                ? 'var(--color-brand-subtle)'
                                : 'transparent',
                              color: isActive
                                ? 'var(--color-brand)'
                                : isReady
                                  ? 'var(--color-text-primary)'
                                  : 'var(--color-text-muted)',
                              fontWeight: isActive ? 600 : isReady ? 500 : 400,
                            }}
                          >
                            <span className="truncate">{tool.shortName ?? tool.name}</span>
                            {isActive ? (
                              <span
                                className="w-1.5 h-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: 'var(--color-brand)' }}
                              />
                            ) : !isReady ? (
                              <span
                                className="text-[10px] px-1.5 py-0.5 rounded-[4px] shrink-0"
                                style={{
                                  backgroundColor: 'var(--color-bg-subtle)',
                                  color: 'var(--color-text-muted)',
                                }}
                              >
                                Soon
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>

              {/* Sidebar Footer */}
              <div
                className="shrink-0 h-[34px] px-3 border-t flex items-center justify-between text-[11px] tabular-nums-only"
                style={{
                  backgroundColor: 'var(--color-bg-subtle)',
                  borderColor: 'var(--color-border-subtle)',
                  color: 'var(--color-text-muted)',
                }}
              >
                <span>
                  已上线 {readyCount}/{TOOLS_REGISTRY.length}
                </span>
                <Link
                  to="/directory"
                  className="font-medium no-underline hover:underline"
                  style={{ color: 'var(--color-brand)' }}
                >
                  全部工具
                </Link>
              </div>
            </div>
          </aside>
        )}

        {/* Main Content Area */}
        <main className="flex-1 min-w-0 min-h-0 overflow-hidden">{children}</main>
      </div>

      {/* Global Overlays */}
      <CommandPalette />
      <HistoryDrawer />
      <ToastContainer />
    </div>
  );
}
