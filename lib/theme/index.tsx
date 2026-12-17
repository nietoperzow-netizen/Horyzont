'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from 'react';
import { APP_BRAND } from '@/lib/config/appBrand';
import { DEFAULT_FONT_PRESET, type FontPresetId } from '@/lib/config/typography';

export type ThemeMode = 'light' | 'dark';

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  fontPreset: FontPresetId;
  setFontPreset: (preset: FontPresetId) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const THEME_STORAGE_KEY = `${APP_BRAND.technicalId}_theme`;
const FONT_STORAGE_KEY = `${APP_BRAND.technicalId}_font`;

const listeners = new Set<() => void>();

function subscribeStore(callback: () => void): () => void {
  listeners.add(callback);
  const handleStorage = (e: StorageEvent) => {
    if (e.key === THEME_STORAGE_KEY || e.key === FONT_STORAGE_KEY) {
      callback();
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorage);
  }
  return () => {
    listeners.delete(callback);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorage);
    }
  };
}

function notifyListeners(): void {
  listeners.forEach((cb) => cb());
}

function readThemeSnapshot(fallback: ThemeMode): ThemeMode {
  if (typeof window === 'undefined') return fallback;
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
  } catch {
    // Ignore storage read errors in restricted contexts
  }
  return fallback;
}

function readFontSnapshot(): FontPresetId {
  if (typeof window === 'undefined') return DEFAULT_FONT_PRESET;
  try {
    const saved = window.localStorage.getItem(FONT_STORAGE_KEY);
    if (saved === 'architectural' || saved === 'technical_hud') {
      return saved;
    }
  } catch {
    // Ignore storage read errors in restricted contexts
  }
  return DEFAULT_FONT_PRESET;
}

const THEME_CHROME_COLOR: Record<ThemeMode, string> = {
  light: '#fafafa',
  dark: '#0a0a0a',
};

function syncBrowserChromeTheme(mode: ThemeMode): void {
  if (typeof document === 'undefined') return;

  const root = document.documentElement;
  root.classList.toggle('dark', mode === 'dark');
  root.style.colorScheme = mode;

  const chromeColor = THEME_CHROME_COLOR[mode];
  const head = document.head;
  if (!head) return;

  const existingThemeMetas = Array.from(
    head.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
  );
  const primaryThemeMeta = existingThemeMetas[0] ?? document.createElement('meta');
  primaryThemeMeta.name = 'theme-color';
  primaryThemeMeta.removeAttribute('media');
  primaryThemeMeta.content = chromeColor;
  if (!primaryThemeMeta.parentNode) {
    head.appendChild(primaryThemeMeta);
  }
  for (let i = 1; i < existingThemeMetas.length; i += 1) {
    existingThemeMetas[i].remove();
  }

  let colorSchemeMeta = head.querySelector<HTMLMetaElement>(
    'meta[name="color-scheme"]'
  );
  if (!colorSchemeMeta) {
    colorSchemeMeta = document.createElement('meta');
    colorSchemeMeta.name = 'color-scheme';
    head.appendChild(colorSchemeMeta);
  }
  colorSchemeMeta.content = mode;
}

export function ThemeProvider({
  children,
  initialTheme = 'light',
}: {
  children: React.ReactNode;
  initialTheme?: ThemeMode;
}) {
  const theme = useSyncExternalStore(
    subscribeStore,
    () => readThemeSnapshot(initialTheme),
    () => initialTheme
  );

  const fontPreset = useSyncExternalStore(
    subscribeStore,
    readFontSnapshot,
    () => DEFAULT_FONT_PRESET
  );

  useEffect(() => {
    syncBrowserChromeTheme(theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-font-preset', fontPreset);
  }, [fontPreset]);

  const setTheme = useCallback((mode: ThemeMode) => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, mode);
      } catch {
        // Ignore storage write errors
      }
      notifyListeners();
    }
  }, []);

  const setFontPreset = useCallback((preset: FontPresetId) => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(FONT_STORAGE_KEY, preset);
      } catch {
        // Ignore storage write errors
      }
      notifyListeners();
    }
  }, []);

  const value = useMemo(
    () => ({
      theme,
      setTheme,
      fontPreset,
      setFontPreset,
    }),
    [theme, setTheme, fontPreset, setFontPreset]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return ctx;
}
