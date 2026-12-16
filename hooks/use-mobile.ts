import * as React from 'react';
import type { ShellModePreference } from '@/lib/adapters/uiLayoutStorage';

const PORTRAIT_MOBILE_MAX_WIDTH = 768;
const LANDSCAPE_TOUCH_MAX_HEIGHT = 560;
const LANDSCAPE_TOUCH_MAX_WIDTH = 1024;
const LANDSCAPE_COMPACT_MAX_HEIGHT = 500;
const LANDSCAPE_COMPACT_MAX_WIDTH = 960;

export type ActiveShellMode = 'desktop' | 'mobile';

function subscribeViewport(callback: () => void) {
  if (typeof window === 'undefined') {
    return () => {};
  }
  const mqlPortrait = window.matchMedia(
    `(max-width: ${PORTRAIT_MOBILE_MAX_WIDTH - 1}px)`
  );
  const mqlLandscape = window.matchMedia(
    `(max-height: ${LANDSCAPE_TOUCH_MAX_HEIGHT}px)`
  );
  const mqlPointer = window.matchMedia('(pointer: coarse)');

  mqlPortrait.addEventListener('change', callback);
  mqlLandscape.addEventListener('change', callback);
  mqlPointer.addEventListener('change', callback);
  window.addEventListener('resize', callback);
  window.addEventListener('orientationchange', callback);

  return () => {
    mqlPortrait.removeEventListener('change', callback);
    mqlLandscape.removeEventListener('change', callback);
    mqlPointer.removeEventListener('change', callback);
    window.removeEventListener('resize', callback);
    window.removeEventListener('orientationchange', callback);
  };
}

/**
 * Detects smartphones (portrait and landscape, e.g., Motorola Moto G24 806x360)
 * and compact 8.7" tablets in landscape (e.g., Galaxy Tab A9 893x533)
 * assuming fullscreen / PWA / Capacitor container sizing.
 */
function getAutoMobileSnapshot(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (w < PORTRAIT_MOBILE_MAX_WIDTH) {
    return true;
  }
  const hasCoarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;

  if (
    hasCoarsePointer &&
    h <= LANDSCAPE_TOUCH_MAX_HEIGHT &&
    w <= LANDSCAPE_TOUCH_MAX_WIDTH
  ) {
    return true;
  }

  return h <= LANDSCAPE_COMPACT_MAX_HEIGHT && w <= LANDSCAPE_COMPACT_MAX_WIDTH;
}

function getServerSnapshot(): boolean {
  return false;
}

export function useIsMobile(): boolean {
  return React.useSyncExternalStore(
    subscribeViewport,
    getAutoMobileSnapshot,
    getServerSnapshot
  );
}

export function useShellMode(preference: ShellModePreference): ActiveShellMode {
  const autoMobile = useIsMobile();
  if (preference === 'mobile') return 'mobile';
  if (preference === 'desktop') return 'desktop';
  return autoMobile ? 'mobile' : 'desktop';
}
