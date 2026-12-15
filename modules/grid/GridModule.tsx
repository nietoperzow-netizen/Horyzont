'use client';

import React, { useEffect } from 'react';
import type * as maplibregl from 'maplibre-gl';
import { installOwnPositionResponder } from '@/lib/grid/positionQueryContract';
import { GridFloatingPanel } from './GridFloatingPanel';
import { GridInstrumentsDock } from './GridInstrumentsDock';
import { GridMapLayer } from './GridMapLayer';
import { useGridStore } from './gridStore';

interface GridModuleProps {
  map: maplibregl.Map | null;
  mapLoaded: boolean;
  basemapMode: 'osm' | 'dark';
  panelOpen: boolean;
  onClosePanel: () => void;
  floatingPanelHost?: HTMLElement | null;
}

/**
 * Built-in, permanent Coordinate Grid & Navigation Instruments module.
 * Deliberately NOT registered in pluginRegistry so it cannot be toggled off,
 * while remaining decoupled via appStore, contextMenuRegistry, and CustomEvent.
 */
export function GridModule({
  map,
  mapLoaded,
  basemapMode,
  panelOpen,
  onClosePanel,
  floatingPanelHost = null,
}: GridModuleProps) {
  useEffect(() => {
    useGridStore.getState().hydrateFromStorage();
    const uninstallPositionResponder = installOwnPositionResponder();
    return () => {
      uninstallPositionResponder();
    };
  }, []);

  return (
    <>
      <GridMapLayer map={map} mapLoaded={mapLoaded} basemapMode={basemapMode} />
      <GridInstrumentsDock />
      <GridFloatingPanel
        open={panelOpen}
        onClose={onClosePanel}
        basemapMode={basemapMode}
        portalHost={floatingPanelHost}
      />
    </>
  );
}
