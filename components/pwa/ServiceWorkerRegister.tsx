'use client';

import { useEffect } from 'react';

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!('serviceWorker' in navigator)) return;

    // In development mode, unregister any lingering service workers to prevent ChunkLoadError issues
    if (process.env.NODE_ENV !== 'production') {
      navigator.serviceWorker.getRegistrations().then((regs) => {
        regs.forEach((reg) => reg.unregister().catch(() => undefined));
      }).catch(() => undefined);
      return;
    }

    const isLocalhost =
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1';
    if (!window.isSecureContext && !isLocalhost) return;

    let cancelled = false;

    const register = async () => {
      try {
        const reg = await navigator.serviceWorker.register('/sw.js', {
          scope: '/',
          updateViaCache: 'none',
        });
        if (!cancelled) {
          void reg.update().catch(() => undefined);
        }
      } catch {
        // Silent fail in restricted preview contexts or unsupported origins.
      }
    };

    if (document.readyState === 'complete') {
      void register();
    } else {
      window.addEventListener('load', register, { once: true });
      return () => {
        cancelled = true;
        window.removeEventListener('load', register);
      };
    }

    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
