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
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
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
