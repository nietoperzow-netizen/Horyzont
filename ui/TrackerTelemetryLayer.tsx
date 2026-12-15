'use client';

import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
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
import type { GpsDevicePosition } from '@/lib/types/domain';
import { MapInspectorCard } from './MapInspectorCard';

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

export interface TrackerTelemetryLayerProps {
  ownerId: string;
  map: MapLibreMap | null;
  mapLoaded: boolean;
  active: boolean;
  devices: GpsDevicePosition[];
  selectedDeviceIds: string[];
  focusRequest: { id: string; lat: number; lon: number; ts: number } | null;
  suppressInteractions?: boolean;
  cardHost?: HTMLElement | null;
  onSelectDevice: (deviceId: string, multi: boolean) => void;
  onDismissDevice: (deviceId: string) => void;
  onClearSelectedDevices: () => void;
  onFocusDevice: (device: GpsDevicePosition) => void;
}

export function TrackerTelemetryLayer({
  ownerId,
  map,
  mapLoaded,
  active,
  devices,
  selectedDeviceIds,
  focusRequest,
  suppressInteractions = false,
  cardHost = null,
  onSelectDevice,
  onDismissDevice,
  onClearSelectedDevices,
  onFocusDevice,
}: TrackerTelemetryLayerProps) {
  const { t } = useI18n();
  const markersRef = useRef<Map<string, ManagedTrackerMarker>>(new Map());
  const suppressInteractionsRef = useRef(suppressInteractions);
  const onSelectRef = useRef(onSelectDevice);
  const onClearRef = useRef(onClearSelectedDevices);

  useEffect(() => {
    suppressInteractionsRef.current = suppressInteractions;
    onSelectRef.current = onSelectDevice;
    onClearRef.current = onClearSelectedDevices;
  }, [suppressInteractions, onSelectDevice, onClearSelectedDevices]);

  // Coordinate non-Ctrl single-selection across independent telemetry layers
  useEffect(() => {
    const handleOtherSingleSelect = (ev: Event) => {
      const detail = (ev as CustomEvent<{ ownerId?: string }>).detail;
      if (detail?.ownerId && detail.ownerId !== ownerId) {
        onClearRef.current();
      }
    };
    window.addEventListener(
      'horizon:telemetry-single-select',
      handleOtherSingleSelect
    );
    return () =>
      window.removeEventListener(
        'horizon:telemetry-single-select',
        handleOtherSingleSelect
      );
  }, [ownerId]);

  const focusTs = focusRequest?.ts ?? 0;
  useEffect(() => {
    if (!map || !mapLoaded || !focusRequest) return;
    map.flyTo({
      center: [focusRequest.lon, focusRequest.lat],
      zoom: Math.max(map.getZoom(), 14),
      duration: 550,
    });
  }, [map, mapLoaded, focusTs, focusRequest]);

  // Sync managed MapLibre DOM markers in place
  useEffect(() => {
    const markers = markersRef.current;

    if (!map || !mapLoaded || !active) {
      markers.forEach((entry) => entry.marker.remove());
      markers.clear();
      return;
    }

    const activeIds = new Set(devices.map((d) => d.id));

    markers.forEach((entry, id) => {
      if (!activeIds.has(id)) {
        entry.marker.remove();
        markers.delete(id);
      }
    });

    for (const device of devices) {
      let managed = markers.get(device.id);
      if (!managed) {
        managed = createTrackerMarker(device, (deviceId, ev) => {
          if (suppressInteractionsRef.current) return;
          const multi = isMultiSelectModifier(ev);
          if (!multi && typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent('horizon:telemetry-single-select', {
                detail: { ownerId },
              })
            );
          }
          onSelectRef.current(deviceId, multi);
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
    ownerId,
    map,
    mapLoaded,
    active,
    devices,
    selectedDeviceIds,
    suppressInteractions,
  ]);

  // Clean up all markers on unmount or map instance change
  useEffect(() => {
    const markers = markersRef.current;
    return () => {
      markers.forEach((entry) => entry.marker.remove());
      markers.clear();
    };
  }, [map]);

  const selectedDevices = active
    ? selectedDeviceIds
        .map((id) => devices.find((d) => d.id === id) ?? null)
        .filter((d): d is GpsDevicePosition => d !== null)
    : [];

  useEscapeAction(
    `${ownerId}-tracker-cards`,
    MAP_INTERACTION_RULES.escapeClearsGpsTrackers && selectedDevices.length > 0,
    MAP_INTERACTION_RULES.escapePriority.gpsTrackerCards,
    onClearSelectedDevices
  );

  if (selectedDevices.length === 0) {
    return null;
  }

  const cards = selectedDevices.map((device) => {
    const stale = isDeviceStale(device);

    return (
      <MapInspectorCard
        key={device.id}
        className="pointer-events-auto shrink-0 shadow-[var(--ring-card)]"
        badge={
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              stale ? 'bg-[var(--status-warning)]' : 'bg-[var(--status-clear)]'
            }`}
          />
        }
        title={<span className="font-mono">{device.name}</span>}
        subtitle={`${device.lat.toFixed(5)}, ${device.lon.toFixed(5)}`}
        headerActions={
          <button
            type="button"
            onClick={() => onFocusDevice(device)}
            title={t('gpsServer.centerOnTracker')}
            aria-label={t('gpsServer.centerOnTracker')}
            className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-7 md:h-7 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] text-[var(--text-primary)] flex items-center justify-center cursor-pointer transition-colors"
          >
            <Crosshair className="w-3.5 h-3.5" />
          </button>
        }
        onClose={() => onDismissDevice(device.id)}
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
              {typeof device.bearing === 'number' ? `${device.bearing}°` : '—'}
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
                typeof device.batteryPct === 'number' && device.batteryPct <= 20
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
  });

  if (cardHost) {
    return createPortal(<>{cards}</>, cardHost);
  }

  return (
    <div className="absolute bottom-14 left-3 z-20 w-[min(320px,calc(100%-24px))] max-h-[calc(100%-130px)] overflow-y-auto flex flex-col gap-2 pointer-events-none">
      {cards}
    </div>
  );
}
