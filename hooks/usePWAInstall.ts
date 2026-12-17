'use client';

import { useCallback, useSyncExternalStore } from 'react';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

interface NavigatorWithStandalone extends Navigator {
  standalone?: boolean;
}

export interface PWAInstallSnapshot {
  isInstalled: boolean;
  isIOS: boolean;
  hasNativePrompt: boolean;
}

const SERVER_SNAPSHOT: PWAInstallSnapshot = {
  isInstalled: false,
  isIOS: false,
  hasNativePrompt: false,
};

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let initialized = false;
let cachedSnapshot: PWAInstallSnapshot = SERVER_SNAPSHOT;
const listeners = new Set<() => void>();

function detectInstalled(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as NavigatorWithStandalone;
  if (nav.standalone === true) return true;
  if (typeof window.matchMedia === 'function') {
    return window.matchMedia('(display-mode: standalone)').matches;
  }
  return false;
}

function detectIOS(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  const isAppleMobile = /iPhone|iPad|iPod/i.test(ua);
  const isIpadDesktopMode =
    window.navigator.platform === 'MacIntel' &&
    window.navigator.maxTouchPoints > 1;
  return isAppleMobile || isIpadDesktopMode;
}

function refreshSnapshot() {
  const nextInstalled = detectInstalled();
  const nextIOS = detectIOS();
  const nextHasPrompt = deferredPrompt !== null;

  if (
    cachedSnapshot.isInstalled === nextInstalled &&
    cachedSnapshot.isIOS === nextIOS &&
    cachedSnapshot.hasNativePrompt === nextHasPrompt
  ) {
    return;
  }

  cachedSnapshot = {
    isInstalled: nextInstalled,
    isIOS: nextIOS,
    hasNativePrompt: nextHasPrompt,
  };
  listeners.forEach((listener) => listener());
}

function ensureInitialized() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  refreshSnapshot();

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    refreshSnapshot();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    cachedSnapshot = {
      ...cachedSnapshot,
      isInstalled: true,
      hasNativePrompt: false,
    };
    listeners.forEach((listener) => listener());
  });

  if (typeof window.matchMedia === 'function') {
    const mq = window.matchMedia('(display-mode: standalone)');
    const onChange = () => refreshSnapshot();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
    } else if (typeof mq.addListener === 'function') {
      mq.addListener(onChange);
    }
  }
}

function subscribe(listener: () => void): () => void {
  ensureInitialized();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): PWAInstallSnapshot {
  ensureInitialized();
  return cachedSnapshot;
}

function getServerSnapshot(): PWAInstallSnapshot {
  return SERVER_SNAPSHOT;
}

export function usePWAInstall() {
  const snapshot = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );

  const triggerInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    const promptEvent = deferredPrompt;
    if (!promptEvent) return 'unavailable';

    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      deferredPrompt = null;
      refreshSnapshot();
      return choice.outcome;
    } catch {
      deferredPrompt = null;
      refreshSnapshot();
      return 'dismissed';
    }
  }, []);

  return {
    isInstalled: snapshot.isInstalled,
    isIOS: snapshot.isIOS,
    hasNativePrompt: snapshot.hasNativePrompt,
    triggerInstall,
  };
}
