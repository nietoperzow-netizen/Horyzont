'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { Map as MapLibreMap } from 'maplibre-gl';
import {
  Battery,
  Clock,
  Crosshair,
  Gauge,
  Mountain,
  Navigation,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import {
  MAP_INTERACTION_RULES,
  isMultiSelectModifier,
  useEscapeAction,
} from '@/lib/map/mapInteractions';
import { useDevToolsStore } from '@/modules/devTools/devToolsStore';
import { MapInspectorCard } from '@/ui/MapInspectorCard';
import {
  useGpsServerStore,
  type GpsDevicePosition,
} from './gpsServerStore';

interface GpsServerMapLayerProps {
  map: MapLibreMap | null;
  mapLoaded: boolean;
  basemapMode?: 'osm' | 'dark';
  suppressInteractions?: boolean;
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
  onSelect: (deviceId: string, ev: MouseEvent) => void
): ManagedTrackerMarker {
  const rootEl = document.createElement('button');
  rootEl.type = 'button';
  rootEl.className =
    'group flex items-center justify-center w-11 h-11 bg-transparent border-0 p-0 focus:outline-none select-none';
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
    'absolute top-full left-1/2 -translate-x-1/2 mt-0.5 px-1.5 py-0.5 rounded-[6px] bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-mono text-[10px] leading-tight font-medium whitespace-nowrap shadow-[var(--ring-card)] pointer-events-none';
  labelEl.textContent = device.name;

  rootEl.appendChild(markerCoreWrap);
  rootEl.appendChild(labelEl);

  rootEl.addEventListener('click', (ev) => {
    ev.stopPropagation();
    onSelect(device.id, ev);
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
  isSelected: boolean,
  suppressInteractions: boolean
): void {
  const stale = isDeviceStale(device);

  managed.marker.setLngLat([device.lon, device.lat]);
  managed.rootEl.setAttribute('aria-label', device.name);
  managed.rootEl.classList.toggle('pointer-events-none', suppressInteractions);
  managed.rootEl.classList.toggle('pointer-events-auto', !suppressInteractions);
  managed.rootEl.classList.toggle('cursor-crosshair', suppressInteractions);
  managed.rootEl.classList.toggle('cursor-pointer', !suppressInteractions);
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

  managed.labelEl.className = `absolute top-full left-1/2 -translate-x-1/2 mt-0.5 px-1.5 py-0.5 rounded-[6px] font-mono text-[10px] leading-tight font-medium whitespace-nowrap shadow-[var(--ring-card)] pointer-events-none ${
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
  suppressInteractions = false,
}: GpsServerMapLayerProps) {
  const { t } = useI18n();
  const enabled = useGpsServerStore((s) => s.enabled);
  const pollingIntervalSec = useGpsServerStore((s) => s.pollingIntervalSec);
  const devices = useGpsServerStore((s) => s.devices);
  const selectedDeviceIds = useGpsServerStore((s) => s.selectedDeviceIds);
  const clearSelectedDevices = useGpsServerStore((s) => s.clearSelectedDevices);
  const dismissDevice = useGpsServerStore((s) => s.dismissDevice);
  const focusRequest = useGpsServerStore((s) => s.focusRequest);
  const mockGpsEnabled = useDevToolsStore((s) => s.mockGpsEnabled);
  const mockGpsDevices = useDevToolsStore((s) => s.mockGpsDevices);

  const trackersActive = enabled || mockGpsEnabled;

  const effectiveDevices = useMemo(() => {
    const base = enabled ? devices : [];
    if (!mockGpsEnabled || mockGpsDevices.length === 0) return base;
    const mockIds = new Set(mockGpsDevices.map((m) => m.id));
    return [
      ...base.filter((d) => !mockIds.has(d.id)),
      ...mockGpsDevices,
    ];
  }, [enabled, devices, mockGpsEnabled, mockGpsDevices]);

  const markersRef = useRef<Map<string, ManagedTrackerMarker>>(new Map());
  const suppressInteractionsRef = useRef(suppressInteractions);
  useEffect(() => {
    suppressInteractionsRef.current = suppressInteractions;
  }, [suppressInteractions]);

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

    if (!map || !mapLoaded || !trackersActive) {
      markers.forEach((entry) => entry.marker.remove());
      markers.clear();
      return;
    }

    const activeIds = new Set(effectiveDevices.map((d) => d.id));

    // Remove markers for devices no longer present
    markers.forEach((entry, id) => {
      if (!activeIds.has(id)) {
        entry.marker.remove();
        markers.delete(id);
      }
    });

    // Create or update markers in place
    for (const device of effectiveDevices) {
      let managed = markers.get(device.id);
      if (!managed) {
        managed = createTrackerMarker(device, (deviceId, ev) => {
          if (suppressInteractionsRef.current) return;
          useGpsServerStore.getState().selectDevice(deviceId, {
            multi: isMultiSelectModifier(ev),
          });
        });
        managed.marker.addTo(map);
        markers.set(device.id, managed);
      }
      updateTrackerMarkerVisuals(
        managed,
        device,
        selectedDeviceIds.includes(device.id),
        suppressInteractions
      );
    }
  }, [
    map,
    mapLoaded,
    trackersActive,
    effectiveDevices,
    selectedDeviceIds,
    suppressInteractions,
  ]);

  // Clean up all markers only on unmount or map instance change
  useEffect(() => {
    const markers = markersRef.current;
    return () => {
      markers.forEach((entry) => entry.marker.remove());
      markers.clear();
    };
  }, [map]);

  const selectedDevices = trackersActive
    ? selectedDeviceIds
        .map((id) => effectiveDevices.find((d) => d.id === id) ?? null)
        .filter((d): d is GpsDevicePosition => d !== null)
    : [];

  useEscapeAction(
    'gps-tracker-cards',
    MAP_INTERACTION_RULES.escapeClearsGpsTrackers && selectedDevices.length > 0,
    MAP_INTERACTION_RULES.escapePriority.gpsTrackerCards,
    clearSelectedDevices
  );

  if (selectedDevices.length === 0) {
    return null;
  }

  return (
    <div className="absolute bottom-14 left-3 z-20 w-[min(320px,calc(100%-24px))] max-h-[calc(100%-130px)] overflow-y-auto flex flex-col gap-2 pointer-events-none">
      {selectedDevices.map((device) => {
        const stale = isDeviceStale(device);

        return (
          <MapInspectorCard
            key={device.id}
            className="pointer-events-auto shrink-0 shadow-[var(--ring-card)]"
            badge={
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  stale
                    ? 'bg-[var(--status-warning)]'
                    : 'bg-[var(--status-clear)]'
                }`}
              />
            }
            title={<span className="font-mono">{device.name}</span>}
            subtitle={`${device.lat.toFixed(5)}, ${device.lon.toFixed(5)}`}
            headerActions={
              <button
                type="button"
                onClick={() => useGpsServerStore.getState().focusDevice(device)}
                title={t('gpsServer.centerOnTracker')}
                aria-label={t('gpsServer.centerOnTracker')}
                className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-7 md:h-7 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] text-[var(--text-primary)] flex items-center justify-center cursor-pointer transition-colors"
              >
                <Crosshair className="w-3.5 h-3.5" />
              </button>
            }
            onClose={() => dismissDevice(device.id)}
            closeLabel={t('gpsServer.closeInspector')}
            bodyClassName="px-3 py-2"
            footer={
              <div className="flex items-center justify-between font-mono tabular-nums text-[10px] text-[var(--text-muted)]">
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {formatTimeShort(device.updatedAt)}
                </span>
                <span>
                  {stale ? t('gpsServer.statusStale') : t('gpsServer.statusFresh')}
                </span>
              </div>
            }
          >
            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 font-mono tabular-nums text-[11px]">
              <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                <Gauge className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                <span>{device.speedKmh.toFixed(1)} km/h</span>
              </div>

              <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                <Navigation className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                <span>
                  {typeof device.bearing === 'number'
                    ? `${device.bearing}°`
                    : '—'}
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                <Mountain className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                <span>
                  {typeof device.altitudeM === 'number'
                    ? `${device.altitudeM} m`
                    : '—'}
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                <Battery
                  className={`w-3.5 h-3.5 shrink-0 ${
                    typeof device.batteryPct === 'number' &&
                    device.batteryPct <= 20
                      ? 'text-[var(--status-blocked)]'
                      : 'text-[var(--status-clear)]'
                  }`}
                />
                <span>
                  {typeof device.batteryPct === 'number'
                    ? `${device.batteryPct}%`
                    : '—'}
                </span>
              </div>
            </div>
          </MapInspectorCard>
        );
      })}
    </div>
  );
}
