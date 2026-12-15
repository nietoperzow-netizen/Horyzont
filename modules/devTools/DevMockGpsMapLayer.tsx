'use client';

import React from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { TrackerTelemetryLayer } from '@/ui/TrackerTelemetryLayer';
import { useDevToolsStore } from './devToolsStore';

interface DevMockGpsMapLayerProps {
  map: MapLibreMap | null;
  mapLoaded: boolean;
  suppressInteractions?: boolean;
  bottomLeftControlHost?: HTMLElement | null;
}

export function DevMockGpsMapLayer({
  map,
  mapLoaded,
  suppressInteractions = false,
  bottomLeftControlHost = null,
}: DevMockGpsMapLayerProps) {
  const mockGpsEnabled = useDevToolsStore((s) => s.mockGpsEnabled);
  const mockGpsDevices = useDevToolsStore((s) => s.mockGpsDevices);
  const selectedMockIds = useDevToolsStore((s) => s.selectedMockIds);
  const selectMockDevice = useDevToolsStore((s) => s.selectMockDevice);
  const dismissMockDevice = useDevToolsStore((s) => s.dismissMockDevice);
  const clearSelectedMockDevices = useDevToolsStore(
    (s) => s.clearSelectedMockDevices
  );
  const focusRequest = useDevToolsStore((s) => s.focusRequest);
  const focusMockDevice = useDevToolsStore((s) => s.focusMockDevice);

  return (
    <TrackerTelemetryLayer
      ownerId="devTools"
      map={map}
      mapLoaded={mapLoaded}
      active={mockGpsEnabled}
      devices={mockGpsDevices}
      selectedDeviceIds={selectedMockIds}
      focusRequest={focusRequest}
      suppressInteractions={suppressInteractions}
      cardHost={bottomLeftControlHost}
      onSelectDevice={selectMockDevice}
      onDismissDevice={dismissMockDevice}
      onClearSelectedDevices={clearSelectedMockDevices}
      onFocusDevice={focusMockDevice}
    />
  );
}
