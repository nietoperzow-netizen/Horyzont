'use client';

import React, { useEffect, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { Map as MapLibreMap } from 'maplibre-gl';
import {
  Battery,
  Clock,
  Crosshair,
  Gauge,
  Mountain,
  Navigation,
  X,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import {
  useGpsServerStore,
  type GpsDevicePosition,
} from './gpsServerStore';

interface GpsServerMapLayerProps {
  map: MapLibreMap | null;
  mapLoaded: boolean;
  basemapMode?: 'osm' | 'dark';
}

interface ManagedTrackerMarker {
  marker: maplibregl.Marker;
  rootEl: HTMLButtonElement;
  auraEl: HTMLSpanElement;
  dotEl: HTMLSpanElement;
  headingWrapEl: HTMLSpanElement;
  arrowEl: HTMLSpanElement;
  labelEl: HTMLSpanElement;
}

const STALE_THRESHOLD_MS = 5 * 60 * 1000;

function isDeviceStale(device: GpsDevicePosition): boolean {
  const ts = Date.parse(device.receivedAt || device.updatedAt);
  if (!Number.isFinite(ts)) return false;
  return Date.now() - ts > STALE_THRESHOLD_MS;
}

function formatTimeShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(11, 19) || '--:--:--';
  return d.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

function createTrackerMarker(
  device: GpsDevicePosition,
  onSelect: (deviceId: string) => void
): ManagedTrackerMarker {
  const rootEl = document.createElement('button');
  rootEl.type = 'button';
  rootEl.className =
    'group relative flex flex-col items-center justify-center min-w-[44px] min-h-[44px] bg-transparent border-0 p-0 cursor-pointer focus:outline-none select-none';
  rootEl.setAttribute('aria-label', device.name);

  const markerCoreWrap = document.createElement('span');
  markerCoreWrap.className =
    'relative flex items-center justify-center w-8 h-8 pointer-events-none';

  const auraEl = document.createElement('span');
  auraEl.className =
    'absolute w-7 h-7 rounded-full opacity-25 transition-colors';

  const headingWrapEl = document.createElement('span');
  headingWrapEl.className =
    'absolute inset-0 flex items-start justify-center transition-transform duration-300';

  // Pure CSS directional chevron arrow (no custom SVG)
  const arrowEl = document.createElement('span');
  arrowEl.className =
    'block w-0 h-0 -mt-1 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-b-[9px] drop-shadow-sm';

  headingWrapEl.appendChild(arrowEl);

  const dotEl = document.createElement('span');
  dotEl.className =
    'relative z-10 w-3.5 h-3.5 rounded-full border-2 border-[var(--surface-primary)] shadow-sm transition-transform';

  markerCoreWrap.appendChild(auraEl);
  markerCoreWrap.appendChild(headingWrapEl);
  markerCoreWrap.appendChild(dotEl);

  const labelEl = document.createElement('span');
  labelEl.className =
    'mt-0.5 px-1.5 py-0.5 rounded-[6px] bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-mono text-[10px] leading-tight font-medium whitespace-nowrap shadow-[var(--ring-card)] pointer-events-none';
  labelEl.textContent = device.name;

  rootEl.appendChild(markerCoreWrap);
  rootEl.appendChild(labelEl);

  rootEl.addEventListener('click', (ev) => {
    ev.stopPropagation();
    onSelect(device.id);
  });

  const marker = new maplibregl.Marker({
    element: rootEl,
    anchor: 'center',
  }).setLngLat([device.lon, device.lat]);

  return {
    marker,
    rootEl,
    auraEl,
    dotEl,
    headingWrapEl,
    arrowEl,
    labelEl,
  };
}

function updateTrackerMarkerVisuals(
  managed: ManagedTrackerMarker,
  device: GpsDevicePosition,
  isSelected: boolean
): void {
  const stale = isDeviceStale(device);

  managed.marker.setLngLat([device.lon, device.lat]);
  managed.rootEl.setAttribute('aria-label', device.name);
  managed.labelEl.textContent = device.name;

  managed.auraEl.className = `absolute w-7 h-7 rounded-full transition-colors ${
    stale ? 'bg-[var(--status-warning)]' : 'bg-[var(--status-clear)]'
  } ${isSelected ? 'opacity-40 scale-110' : 'opacity-22'}`;

  managed.dotEl.className = `relative z-10 w-3.5 h-3.5 rounded-full border-2 border-[var(--surface-primary)] shadow-sm transition-transform ${
    stale ? 'bg-[var(--status-warning)]' : 'bg-[var(--status-clear)]'
  } ${isSelected ? 'scale-125' : ''}`;

  managed.arrowEl.className = `block w-0 h-0 -mt-1 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-b-[9px] drop-shadow-sm ${
    stale
      ? 'border-b-[var(--status-warning)]'
      : 'border-b-[var(--status-clear)]'
  }`;

  managed.labelEl.className = `mt-0.5 px-1.5 py-0.5 rounded-[6px] font-mono text-[10px] leading-tight font-medium whitespace-nowrap shadow-[var(--ring-card)] pointer-events-none ${
    isSelected
      ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] border border-[var(--accent-primary)]'
      : 'bg-[var(--surface-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
  }`;

  if (typeof device.bearing === 'number' && Number.isFinite(device.bearing)) {
    managed.headingWrapEl.classList.remove('hidden');
    managed.headingWrapEl.style.transform = `rotate(${device.bearing}deg)`;
  } else {
    managed.headingWrapEl.classList.add('hidden');
  }
}

export function GpsServerMapLayer({
  map,
  mapLoaded,
}: GpsServerMapLayerProps) {
  const { t } = useI18n();
  const enabled = useGpsServerStore((s) => s.enabled);
  const pollingIntervalSec = useGpsServerStore((s) => s.pollingIntervalSec);
  const devices = useGpsServerStore((s) => s.devices);
  const selectedDeviceId = useGpsServerStore((s) => s.selectedDeviceId);
  const focusRequest = useGpsServerStore((s) => s.focusRequest);

  const markersRef = useRef<Map<string, ManagedTrackerMarker>>(new Map());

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

  // Smoothly center map when user focuses a tracker from the panel or inspector
  const focusTs = focusRequest?.ts ?? 0;
  useEffect(() => {
    if (!map || !mapLoaded || !focusRequest) return;
    map.flyTo({
      center: [focusRequest.lon, focusRequest.lat],
      zoom: Math.max(map.getZoom(), 14),
      duration: 550,
    });
  }, [map, mapLoaded, focusTs, focusRequest]);

  // Sync managed DOM markers in place (no flicker, offline-safe, zero custom SVG)
  useEffect(() => {
    const markers = markersRef.current;

    if (!map || !mapLoaded || !enabled) {
      markers.forEach((entry) => entry.marker.remove());
      markers.clear();
      return;
    }

    const activeIds = new Set(devices.map((d) => d.id));

    // Remove markers for devices no longer present
    markers.forEach((entry, id) => {
      if (!activeIds.has(id)) {
        entry.marker.remove();
        markers.delete(id);
      }
    });

    // Create or update markers in place
    for (const device of devices) {
      let managed = markers.get(device.id);
      if (!managed) {
        managed = createTrackerMarker(device, (deviceId) => {
          const store = useGpsServerStore.getState();
          store.setSelectedDeviceId(
            store.selectedDeviceId === deviceId ? null : deviceId
          );
        });
        managed.marker.addTo(map);
        markers.set(device.id, managed);
      }
      updateTrackerMarkerVisuals(
        managed,
        device,
        device.id === selectedDeviceId
      );
    }
  }, [map, mapLoaded, enabled, devices, selectedDeviceId]);

  // Clean up all markers only on unmount or map instance change
  useEffect(() => {
    const markers = markersRef.current;
    return () => {
      markers.forEach((entry) => entry.marker.remove());
      markers.clear();
    };
  }, [map]);

  const selectedDevice =
    enabled && selectedDeviceId
      ? devices.find((d) => d.id === selectedDeviceId) ?? null
      : null;

  if (!selectedDevice) {
    return null;
  }

  const stale = isDeviceStale(selectedDevice);

  return (
    <div className="absolute bottom-14 left-3 z-20 w-[min(320px,calc(100%-24px))] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/95 backdrop-blur-md p-3 shadow-[var(--ring-card)]">
      <div className="flex items-start justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                stale
                  ? 'bg-[var(--status-warning)]'
                  : 'bg-[var(--status-clear)]'
              }`}
            />
            <span className="font-mono text-xs font-semibold text-[var(--text-primary)] truncate">
              {selectedDevice.name}
            </span>
          </div>
          <div className="font-mono tabular-nums text-[10px] text-[var(--text-muted)] mt-0.5">
            {selectedDevice.lat.toFixed(5)}, {selectedDevice.lon.toFixed(5)}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() =>
              useGpsServerStore.getState().focusDevice(selectedDevice)
            }
            title={t('gpsServer.centerOnTracker')}
            aria-label={t('gpsServer.centerOnTracker')}
            className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] text-[var(--text-primary)] flex items-center justify-center cursor-pointer transition-colors"
          >
            <Crosshair className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              useGpsServerStore.getState().setSelectedDeviceId(null)
            }
            title={t('gpsServer.closeInspector')}
            aria-label={t('gpsServer.closeInspector')}
            className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 pt-2 font-mono tabular-nums text-[11px]">
        <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
          <Gauge className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
          <span>{selectedDevice.speedKmh.toFixed(1)} km/h</span>
        </div>

        <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
          <Navigation className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
          <span>
            {typeof selectedDevice.bearing === 'number'
              ? `${selectedDevice.bearing}°`
              : '—'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
          <Mountain className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
          <span>
            {typeof selectedDevice.altitudeM === 'number'
              ? `${selectedDevice.altitudeM} m`
              : '—'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
          <Battery
            className={`w-3.5 h-3.5 shrink-0 ${
              typeof selectedDevice.batteryPct === 'number' &&
              selectedDevice.batteryPct <= 20
                ? 'text-[var(--status-blocked)]'
                : 'text-[var(--status-clear)]'
            }`}
          />
          <span>
            {typeof selectedDevice.batteryPct === 'number'
              ? `${selectedDevice.batteryPct}%`
              : '—'}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between pt-2 mt-2 border-t border-[var(--border-subtle)] font-mono tabular-nums text-[10px] text-[var(--text-muted)]">
        <span className="flex items-center gap-1">
          <Clock className="w-3 h-3" />
          {formatTimeShort(selectedDevice.updatedAt)}
        </span>
        <span>
          {stale ? t('gpsServer.statusStale') : t('gpsServer.statusFresh')}
        </span>
      </div>
    </div>
  );
}
