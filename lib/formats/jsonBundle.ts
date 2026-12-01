import { APP_VERSION } from '@/lib/version';
import {
  DEFAULT_LAYERS,
  DEFAULT_OPERATION_ID,
  DEFAULT_OPERATION_NAME,
} from '@/lib/seed/defaultScenario';
import type { AppStateBundle, VectorLayer } from '@/lib/types/domain';

export function normalizeAppStateBundle(bundle: AppStateBundle): AppStateBundle {
  const layers: VectorLayer[] =
    Array.isArray(bundle.layers) && bundle.layers.length > 0
      ? bundle.layers
      : DEFAULT_LAYERS;

  const validLayerIds = new Set(layers.map((l) => l.id));
  const activeLayerId =
    typeof bundle.activeLayerId === 'string' && validLayerIds.has(bundle.activeLayerId)
      ? bundle.activeLayerId
      : layers[0].id;

  const fallbackLayerId = layers[0].id;
  const objects = bundle.objects.map((obj) => ({
    ...obj,
    layerId:
      typeof obj.layerId === 'string' && validLayerIds.has(obj.layerId)
        ? obj.layerId
        : fallbackLayerId,
  }));

  return {
    ...bundle,
    operationId: bundle.operationId || DEFAULT_OPERATION_ID,
    operationName: bundle.operationName || DEFAULT_OPERATION_NAME,
    activeLayerId,
    layers,
    objects,
  };
}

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
  return normalizeAppStateBundle(parsed as AppStateBundle);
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
