'use client';

import React, { useEffect } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { DevMockGpsMapLayer } from './DevMockGpsMapLayer';
import { DevToolsFloatingPanel } from './DevToolsFloatingPanel';
import { useDevToolsStore } from './devToolsStore';

interface DevToolsModuleProps {
  map: MapLibreMap | null;
  mapLoaded: boolean;
  basemapMode?: 'osm' | 'dark';
  suppressInteractions?: boolean;
  bottomLeftControlHost?: HTMLElement | null;
  floatingPanelHost?: HTMLElement | null;
}

export function DevToolsModule({
  map,
  mapLoaded,
  suppressInteractions = false,
  bottomLeftControlHost = null,
  floatingPanelHost = null,
}: DevToolsModuleProps) {
  const panelOpen = useDevToolsStore((s) => s.panelOpen);

  // Sync floating panel state to TopHeader without creating store import coupling
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('horizon:devtools-panel-state', {
        detail: { open: panelOpen },
      })
    );
  }, [panelOpen]);

  // Listen to decoupled toggle/open events and clean up everything when module unmounts
  useEffect(() => {
    const handleToggle = () => {
      useDevToolsStore.getState().togglePanelOpen();
    };
    const handleOpen = () => {
      useDevToolsStore.getState().setPanelOpen(true);
    };

    window.addEventListener('horizon:devtools-toggle', handleToggle);
    window.addEventListener('horizon:devtools-open', handleOpen);
    window.dispatchEvent(new CustomEvent('horizon:devtools-ready'));

    return () => {
      window.removeEventListener('horizon:devtools-toggle', handleToggle);
      window.removeEventListener('horizon:devtools-open', handleOpen);
      useDevToolsStore.getState().resetEphemeral();
      window.dispatchEvent(
        new CustomEvent('horizon:devtools-panel-state', {
          detail: { open: false },
        })
      );
      window.dispatchEvent(
        new CustomEvent('horizon:request-pick-mode', {
          detail: { mode: 'idle', onlyIfOwner: 'devTools' },
        })
      );
    };
  }, []);

  return (
    <>
      <DevMockGpsMapLayer
        map={map}
        mapLoaded={mapLoaded}
        suppressInteractions={suppressInteractions}
        bottomLeftControlHost={bottomLeftControlHost}
      />
      <DevToolsFloatingPanel portalHost={floatingPanelHost} />
    </>
  );
}
