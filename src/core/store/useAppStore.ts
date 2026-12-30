import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark';

export interface HistoryItem {
  id: string;
  toolId: string;
  preview: string;
  content: string;
  sizeBytes: number;
  createdAt: number;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  text: string;
}

export interface PendingRestore {
  toolId: string;
  content: string;
  ts: number;
}

interface AppState {
  theme: ThemeMode;
  favorites: string[];
  history: HistoryItem[];
  pendingRestore: PendingRestore | null;
  commandPaletteOpen: boolean;
  historyDrawerOpen: boolean;
  splitRatio: number;
  sidebarPreference: 'auto' | 'open' | 'closed';
  wideMode: boolean;
  toasts: ToastMessage[];

  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  toggleFavorite: (toolId: string) => void;
  addHistory: (toolId: string, content: string) => void;
  removeHistory: (id: string) => void;
  clearHistory: () => void;
  requestRestore: (toolId: string, content: string) => void;
  clearPendingRestore: () => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setHistoryDrawerOpen: (open: boolean) => void;
  setSplitRatio: (ratio: number) => void;
  setSidebarPreference: (pref: 'auto' | 'open' | 'closed') => void;
  toggleWideMode: () => void;
  pushToast: (type: ToastMessage['type'], text: string) => void;
  dismissToast: (id: string) => void;
}

const STORAGE_KEYS = {
  THEME: 'openjson:theme',
  FAVORITES: 'openjson:favorites',
  HISTORY: 'openjson:history',
  SPLIT_RATIO: 'openjson:split-ratio',
  SIDEBAR: 'openjson:sidebar',
  WIDE_MODE: 'openjson:wide-mode',
};

const MAX_HISTORY_ITEM_BYTES = 200 * 1024;

function loadInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.THEME);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore storage access error
  }
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

function loadJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function applyThemeToDom(theme: ThemeMode) {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', theme);
  }
}

const initialTheme = loadInitialTheme();
applyThemeToDom(initialTheme);

export const useAppStore = create<AppState>((set, get) => ({
  theme: initialTheme,
  favorites: loadJsonStorage<string[]>(STORAGE_KEYS.FAVORITES, []),
  history: loadJsonStorage<HistoryItem[]>(STORAGE_KEYS.HISTORY, []),
  pendingRestore: null,
  commandPaletteOpen: false,
  historyDrawerOpen: false,
  splitRatio: loadJsonStorage<number>(STORAGE_KEYS.SPLIT_RATIO, 0.45),
  sidebarPreference: loadJsonStorage<'auto' | 'open' | 'closed'>(STORAGE_KEYS.SIDEBAR, 'auto'),
  wideMode: loadJsonStorage<boolean>(STORAGE_KEYS.WIDE_MODE, false),
  toasts: [],

  setTheme: (theme) => {
    applyThemeToDom(theme);
    try {
      localStorage.setItem(STORAGE_KEYS.THEME, theme);
    } catch {
      // ignore
    }
    set({ theme });
  },

  toggleTheme: () => {
    const next: ThemeMode = get().theme === 'light' ? 'dark' : 'light';
    get().setTheme(next);
  },

  toggleFavorite: (toolId) => {
    const current = get().favorites;
    const exists = current.includes(toolId);
    const next = exists ? current.filter((id) => id !== toolId) : [...current, toolId];
    try {
      localStorage.setItem(STORAGE_KEYS.FAVORITES, JSON.stringify(next));
    } catch {
      // ignore
    }
    set({ favorites: next });
  },

  addHistory: (toolId, content) => {
    const trimmed = content.trim();
    if (!trimmed) return;
    const sizeBytes = new Blob([trimmed]).size;
    if (sizeBytes > MAX_HISTORY_ITEM_BYTES) return;
    const current = get().history;
    // Deduplicate consecutive identical content
    if (current[0]?.content === trimmed) return;

    const preview = trimmed.replace(/\s+/g, ' ').slice(0, 120);
    const item: HistoryItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      toolId,
      preview,
      content: trimmed,
      sizeBytes,
      createdAt: Date.now(),
    };
    const next = [item, ...current.filter((h) => h.content !== trimmed)].slice(0, 20);
    try {
      localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
    set({ history: next });
  },

  removeHistory: (id) => {
    const next = get().history.filter((h) => h.id !== id);
    try {
      localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(next));
    } catch {
      // ignore
    }
    set({ history: next });
  },

  clearHistory: () => {
    try {
      localStorage.removeItem(STORAGE_KEYS.HISTORY);
    } catch {
      // ignore
    }
    set({ history: [] });
  },

  requestRestore: (toolId, content) =>
    set({ pendingRestore: { toolId, content, ts: Date.now() } }),

  clearPendingRestore: () => set({ pendingRestore: null }),

  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  setHistoryDrawerOpen: (open) => set({ historyDrawerOpen: open }),

  setSplitRatio: (ratio) => {
    const clamped = Math.min(0.75, Math.max(0.25, ratio));
    try {
      localStorage.setItem(STORAGE_KEYS.SPLIT_RATIO, JSON.stringify(clamped));
    } catch {
      // ignore
    }
    set({ splitRatio: clamped });
  },

  setSidebarPreference: (pref) => {
    try {
      localStorage.setItem(STORAGE_KEYS.SIDEBAR, JSON.stringify(pref));
    } catch {
      // ignore
    }
    set({ sidebarPreference: pref });
  },

  toggleWideMode: () => {
    const next = !get().wideMode;
    try {
      localStorage.setItem(STORAGE_KEYS.WIDE_MODE, JSON.stringify(next));
    } catch {
      // ignore
    }
    set({ wideMode: next });
  },

  pushToast: (type, text) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    set((state) => ({ toasts: [...state.toasts.slice(-3), { id, type, text }] }));
    setTimeout(() => {
      get().dismissToast(id);
    }, 2600);
  },

  dismissToast: (id) => {
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
  },
}));
