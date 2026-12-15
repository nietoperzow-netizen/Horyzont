'use client';

import React, { useEffect } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { TrackerTelemetryLayer } from '@/ui/TrackerTelemetryLayer';
import { useGpsServerStore } from './gpsServerStore';

interface GpsServerMapLayerProps {
  map: MapLibreMap | null;
  mapLoaded: boolean;
  basemapMode?: 'osm' | 'dark';
  suppressInteractions?: boolean;
  bottomLeftControlHost?: HTMLElement | null;
}

export function GpsServerMapLayer({
  map,
  mapLoaded,
  suppressInteractions = false,
  bottomLeftControlHost = null,
}: GpsServerMapLayerProps) {
  const enabled = useGpsServerStore((s) => s.enabled);
  const pollingIntervalSec = useGpsServerStore((s) => s.pollingIntervalSec);
  const devices = useGpsServerStore((s) => s.devices);
  const selectedDeviceIds = useGpsServerStore((s) => s.selectedDeviceIds);
  const selectDevice = useGpsServerStore((s) => s.selectDevice);
  const clearSelectedDevices = useGpsServerStore((s) => s.clearSelectedDevices);
  const dismissDevice = useGpsServerStore((s) => s.dismissDevice);
  const focusRequest = useGpsServerStore((s) => s.focusRequest);
  const focusDevice = useGpsServerStore((s) => s.focusDevice);

  // Always-active background polling while telemetry layer is enabled
  useEffect(() => {
    if (!enabled) return;

    const poll = () => {
      void useGpsServerStore.getState().fetchTelemetry();
    };

    poll();
    const intervalMs = Math.max(5, pollingIntervalSec) * 1000;
    const timer = window.setInterval(poll, intervalMs);
    window.addEventListener('online', poll);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', poll);
    };
  }, [enabled, pollingIntervalSec]);

  return (
    <TrackerTelemetryLayer
      ownerId="gpsServer"
      map={map}
      mapLoaded={mapLoaded}
      active={enabled}
      devices={devices}
      selectedDeviceIds={selectedDeviceIds}
      focusRequest={focusRequest}
      suppressInteractions={suppressInteractions}
      cardHost={bottomLeftControlHost}
      onSelectDevice={(id, multi) => selectDevice(id, { multi })}
      onDismissDevice={dismissDevice}
      onClearSelectedDevices={clearSelectedDevices}
      onFocusDevice={focusDevice}
    />
  );
}
