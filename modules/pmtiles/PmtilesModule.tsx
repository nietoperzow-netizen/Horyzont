'use client';

import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import type * as maplibregl from 'maplibre-gl';
import { Database } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { PmtilesFloatingPanel } from './PmtilesFloatingPanel';
import { PmtilesMapLayer } from './PmtilesMapLayer';
import { usePmtilesStore } from './pmtilesStore';

interface PmtilesModuleProps {
  map: maplibregl.Map | null;
  mapLoaded: boolean;
  basemapMode: 'osm' | 'dark';
  topRightControlHost?: HTMLElement | null;
  floatingPanelHost?: HTMLElement | null;
}

export function PmtilesModule({
  map,
  mapLoaded,
  basemapMode,
  topRightControlHost = null,
  floatingPanelHost = null,
}: PmtilesModuleProps) {
  const { t } = useI18n();
  const mode = usePmtilesStore((s) => s.mode);
  const panelOpen = usePmtilesStore((s) => s.panelOpen);
  const togglePanel = usePmtilesStore((s) => s.togglePanel);
  const setPanelOpen = usePmtilesStore((s) => s.setPanelOpen);

  useEffect(() => {
    void usePmtilesStore.getState().hydrate();
  }, []);

  const triggerBtn = (
    <button
      type="button"
      onClick={togglePanel}
      aria-pressed={panelOpen}
      title={t('pmtiles.triggerTooltip')}
      aria-label={t('pmtiles.triggerTooltip')}
      className={`pointer-events-auto relative z-10 min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-8 md:h-8 rounded-[6px] border flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] ${
        panelOpen
          ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
          : 'bg-[var(--surface-elevated)]/95 backdrop-blur-md border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)] hover:bg-[var(--surface-hover)] shadow-[var(--ring-card)]'
      }`}
    >
      <Database className="w-3.5 h-3.5" />
      {mode !== 'online' && (
        <span
          aria-hidden="true"
          className={`absolute top-1 right-1 w-1.5 h-1.5 rounded-full ${
            mode === 'offline'
              ? 'bg-[var(--semantic-amber)]'
              : 'bg-[var(--semantic-green)]'
          }`}
        />
      )}
    </button>
  );

  return (
    <>
      {topRightControlHost ? createPortal(triggerBtn, topRightControlHost) : null}
      <PmtilesMapLayer map={map} mapLoaded={mapLoaded} basemapMode={basemapMode} />
      <PmtilesFloatingPanel
        open={panelOpen}
        onClose={() => setPanelOpen(false)}
        map={map}
        portalHost={floatingPanelHost}
      />
    </>
  );
}
