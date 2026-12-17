'use client';

import { isExternalPluginId } from '@/lib/store/appStore';
import { initHoryzontSdkBridge } from '@/lib/plugins/horyzontSdkBridge';

export interface ExternalPluginManifestEntry {
  id: string;
  url: string;
  enabled?: boolean;
}

export interface ExternalPluginManifest {
  plugins: ExternalPluginManifestEntry[];
}

export interface RuntimePluginLoadReport {
  loadedIds: string[];
  failed: Array<{ id: string; url: string; reason: string }>;
}

const SCRIPT_LOAD_TIMEOUT_MS = 8000;
const SAFE_PLUGIN_URL_RE = /^\/plugins\/[a-zA-Z0-9._/-]+\.js(\?[a-zA-Z0-9._=&%-]*)?$/;

let activeLoadPromise: Promise<RuntimePluginLoadReport> | null = null;
let lastLoadReport: RuntimePluginLoadReport = { loadedIds: [], failed: [] };

function isSafePluginScriptUrl(url: string): boolean {
  if (typeof url !== 'string') return false;
  if (url.includes('..') || url.includes('//')) return false;
  return SAFE_PLUGIN_URL_RE.test(url);
}

function injectPluginScript(id: string, url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof document === 'undefined') {
      reject(new Error('No document available'));
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>(
      `script[data-horyzont-plugin-id="${id}"]`
    );
    if (existing) {
      resolve();
      return;
    }

    const script = document.createElement('script');
    script.src = url;
    script.async = true;
    script.defer = true;
    script.dataset.horyzontPluginId = id;

    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      script.remove();
      reject(new Error(`Timeout after ${SCRIPT_LOAD_TIMEOUT_MS}ms`));
    }, SCRIPT_LOAD_TIMEOUT_MS);

    script.onload = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve();
    };

    script.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      script.remove();
      reject(new Error('Script load failed'));
    };

    document.head.appendChild(script);
  });
}

export function loadExternalRuntimePlugins(
  manifestUrl = '/plugins/plugins.json'
): Promise<RuntimePluginLoadReport> {
  if (typeof window === 'undefined') {
    return Promise.resolve({ loadedIds: [], failed: [] });
  }
  if (activeLoadPromise) {
    return activeLoadPromise;
  }

  initHoryzontSdkBridge();

  activeLoadPromise = (async () => {
    const report: RuntimePluginLoadReport = { loadedIds: [], failed: [] };

    let manifest: ExternalPluginManifest | null = null;
    try {
      const response = await fetch(manifestUrl, { cache: 'no-store' });
      if (!response.ok) {
        lastLoadReport = report;
        return report;
      }
      const parsed = (await response.json()) as unknown;
      if (
        parsed &&
        typeof parsed === 'object' &&
        Array.isArray((parsed as ExternalPluginManifest).plugins)
      ) {
        manifest = parsed as ExternalPluginManifest;
      }
    } catch {
      lastLoadReport = report;
      return report;
    }

    if (!manifest || manifest.plugins.length === 0) {
      lastLoadReport = report;
      return report;
    }

    const seenIds = new Set<string>();
    const tasks = manifest.plugins.map(async (entry) => {
      if (!entry || typeof entry !== 'object') return;
      if (entry.enabled === false) return;

      const id = typeof entry.id === 'string' ? entry.id.trim() : '';
      const url = typeof entry.url === 'string' ? entry.url.trim() : '';

      if (!isExternalPluginId(id)) {
        report.failed.push({
          id: id || '(unknown)',
          url,
          reason: 'Invalid external plugin id (must start with ext-)',
        });
        return;
      }
      if (seenIds.has(id)) return;
      seenIds.add(id);

      if (!isSafePluginScriptUrl(url)) {
        report.failed.push({
          id,
          url,
          reason: 'Blocked unsafe plugin script URL (must be /plugins/*.js)',
        });
        return;
      }

      try {
        await injectPluginScript(id, url);
        report.loadedIds.push(id);
      } catch (err) {
        const reason = err instanceof Error ? err.message : 'Load error';
        report.failed.push({ id, url, reason });
        console.warn(`[Horyzont Plugins] Failed to load "${id}" (${url}): ${reason}`);
      }
    });

    await Promise.allSettled(tasks);
    lastLoadReport = report;
    return report;
  })();

  return activeLoadPromise;
}

export function getRuntimePluginLoadReport(): RuntimePluginLoadReport {
  return lastLoadReport;
}
