'use client';

import { useEffect } from 'react';

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!('serviceWorker' in navigator)) return;

    const isLocalhost =
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1';
    if (!window.isSecureContext && !isLocalhost) return;

    let cancelled = false;

    const register = async () => {
      try {
        const swUrl =
          process.env.NODE_ENV === 'production' ? '/sw.js' : '/sw.js?env=dev';
        const reg = await navigator.serviceWorker.register(swUrl, {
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
