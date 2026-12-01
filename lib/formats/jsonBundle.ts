import { APP_VERSION } from '@/lib/version';
import type { AppStateBundle } from '@/lib/types/domain';

export function serializeStateBundle(bundle: AppStateBundle): string {
  return JSON.stringify(
    {
      ...bundle,
      schemaVersion: '1.0',
      appVersion: APP_VERSION,
      exportedAt: new Date().toISOString(),
    },
    null,
    2
  );
}

export function parseStateBundle(rawJson: string): AppStateBundle {
  const parsed = JSON.parse(rawJson) as Partial<AppStateBundle>;
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    parsed.schemaVersion !== '1.0' ||
    !Array.isArray(parsed.objects) ||
    !Array.isArray(parsed.reports) ||
    !Array.isArray(parsed.operators) ||
    !parsed.visibilityConfig
  ) {
    throw new Error('Invalid JSON state bundle schema');
  }
  return parsed as AppStateBundle;
}

export function triggerTextDownload(
  filename: string,
  content: string,
  mimeType: string
): void {
  if (typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
