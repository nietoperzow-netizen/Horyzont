'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
} from 'react';
import { APP_BRAND } from '@/lib/config/appBrand';
import type { Locale } from '@/lib/types/domain';
import plDict from './pl.json';
import enDict from './en.json';

type Dictionary = typeof plDict;

const DICTS: Record<Locale, Dictionary> = {
  pl: plDict,
  en: enDict,
};

interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: string) => string;
  dict: Dictionary;
}

const I18nContext = createContext<I18nContextValue | null>(null);

const LOCALE_STORAGE_KEY = `${APP_BRAND.technicalId}_locale`;
const localeListeners = new Set<() => void>();

function subscribeLocale(callback: () => void): () => void {
  localeListeners.add(callback);
  const handleStorage = (e: StorageEvent) => {
    if (e.key === LOCALE_STORAGE_KEY) {
      callback();
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorage);
  }
  return () => {
    localeListeners.delete(callback);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorage);
    }
  };
}

function readLocaleSnapshot(fallback: Locale): Locale {
  if (typeof window === 'undefined') return fallback;
  try {
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved === 'pl' || saved === 'en') {
      return saved;
    }
  } catch {
    // Ignore storage read errors
  }
  return fallback;
}

function resolvePath(obj: unknown, path: string): string {
  const parts = path.split('.');
  let current: unknown = obj;
  for (const part of parts) {
    if (current && typeof current === 'object' && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return path;
    }
  }
  return typeof current === 'string' ? current : path;
}

export function I18nProvider({
  children,
  initialLocale = 'pl',
}: {
  children: React.ReactNode;
  initialLocale?: Locale;
}) {
  const locale = useSyncExternalStore(
    subscribeLocale,
    () => readLocaleSnapshot(initialLocale),
    () => initialLocale
  );

  const setLocale = useCallback((next: Locale) => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
      } catch {
        // Ignore storage write errors
      }
      localeListeners.forEach((cb) => cb());
    }
  }, []);

  const t = useCallback(
    (key: string) => resolvePath(DICTS[locale], key),
    [locale]
  );

  const value = useMemo(
    () => ({
      locale,
      setLocale,
      t,
      dict: DICTS[locale],
    }),
    [locale, setLocale, t]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within I18nProvider');
  }
  return ctx;
}
