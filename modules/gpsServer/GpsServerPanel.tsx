'use client';

import React, { useState } from 'react';
import {
  Activity,
  Battery,
  Crosshair,
  Database,
  Navigation,
  RefreshCw,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { isMultiSelectModifier } from '@/lib/map/mapInteractions';
import { PanelFrame } from '@/components/panels/PanelFrame';
import {
  useGpsServerStore,
  type GpsDevicePosition,
} from './gpsServerStore';

const STALE_THRESHOLD_MS = 5 * 60 * 1000;

function isDeviceStale(device: GpsDevicePosition): boolean {
  const ts = Date.parse(device.receivedAt || device.updatedAt);
  if (!Number.isFinite(ts)) return false;
  return Date.now() - ts > STALE_THRESHOLD_MS;
}

function formatClock(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(11, 19) || '—';
  return d.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function GpsServerPanel() {
  const { t } = useI18n();
  const enabled = useGpsServerStore((s) => s.enabled);
  const setEnabled = useGpsServerStore((s) => s.setEnabled);
  const pollingIntervalSec = useGpsServerStore((s) => s.pollingIntervalSec);
  const setPollingIntervalSec = useGpsServerStore(
    (s) => s.setPollingIntervalSec
  );
  const connectionStatus = useGpsServerStore((s) => s.connectionStatus);
  const storageBackend = useGpsServerStore((s) => s.storageBackend);
  const keyPrefix = useGpsServerStore((s) => s.keyPrefix);
  const lastSyncAt = useGpsServerStore((s) => s.lastSyncAt);
  const devices = useGpsServerStore((s) => s.devices);
  const selectedDeviceIds = useGpsServerStore((s) => s.selectedDeviceIds);
  const selectDevice = useGpsServerStore((s) => s.selectDevice);
  const focusDevice = useGpsServerStore((s) => s.focusDevice);
  const removeDevice = useGpsServerStore((s) => s.removeDevice);
  const fetchTelemetry = useGpsServerStore((s) => s.fetchTelemetry);

  const [refreshing, setRefreshing] = useState(false);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    try {
      await fetchTelemetry();
    } finally {
      window.setTimeout(() => setRefreshing(false), 350);
    }
  };

  const statusText =
    !enabled || connectionStatus === 'disconnected'
      ? t('gpsServer.statusDisconnected')
      : connectionStatus === 'connected'
        ? t('gpsServer.statusConnected')
        : connectionStatus === 'error'
          ? t('gpsServer.statusError')
          : t('gpsServer.statusConnecting');

  const statusColorClass =
    !enabled || connectionStatus === 'disconnected'
      ? 'text-[var(--text-muted)]'
      : connectionStatus === 'connected'
        ? 'text-[var(--status-clear)]'
        : connectionStatus === 'error'
          ? 'text-[var(--status-blocked)]'
          : 'text-[var(--status-warning)]';

  const storageLabel =
    storageBackend === 'upstash-redis'
      ? t('gpsServer.storageRedis')
      : storageBackend === 'memory'
        ? t('gpsServer.storageMemory')
        : t('gpsServer.storageUnknown');

  return (
    <PanelFrame
      panelId="gpsServer"
      title={t('gpsServer.panelTitle')}
      scrollable={true}
      bodyClassName="p-3.5"
    >
      <div className="space-y-4">
        {/* Enable toggle, live status & storage diagnostics */}
        <div className="p-3 bg-[var(--surface-inset)] rounded-[6px] border border-[var(--border-subtle)] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--text-primary)]">
              {t('gpsServer.enableLabel')}
            </span>
            <label className="relative inline-flex items-center cursor-pointer min-h-[44px] sm:min-h-[36px] px-1">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-[var(--border-strong)] peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--accent-primary)] rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-1/2 after:-translate-y-1/2 after:left-[6px] after:bg-[var(--surface-primary)] after:border after:border-[var(--border-subtle)] after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[var(--accent-primary)]" />
            </label>
          </div>

          <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
            <span className={`flex items-center gap-1.5 min-w-0 truncate ${statusColorClass}`}>
              {enabled && connectionStatus === 'connected' ? (
                <Wifi className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <WifiOff className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="truncate">{statusText}</span>
            </span>

            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={refreshing || !enabled}
              title={t('gpsServer.refreshTitle')}
              className="min-h-[44px] sm:min-h-[36px] px-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] disabled:opacity-50 text-[11px] text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
              />
              <span>{t('gpsServer.refreshBtn')}</span>
            </button>
          </div>

          <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1 font-mono text-[10px] tabular-nums text-[var(--text-secondary)]">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1 text-[var(--text-muted)]">
                <Database className="w-3 h-3 shrink-0" />
                {t('gpsServer.storageLabel')}
              </span>
              <span
                className={
                  storageBackend === 'upstash-redis'
                    ? 'text-[var(--status-clear)] font-medium'
                    : 'text-[var(--text-secondary)]'
                }
              >
                {storageLabel}
              </span>
            </div>

            {keyPrefix && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-muted)] shrink-0">
                  {t('gpsServer.keyPrefixLabel')}
                </span>
                <span className="text-[var(--text-secondary)] truncate">
                  {keyPrefix}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--text-muted)]">
                {t('gpsServer.lastSyncLabel')}
              </span>
              <span className="text-[var(--text-secondary)]">
                {formatClock(lastSyncAt)}
              </span>
            </div>
          </div>
        </div>

        {/* Active trackers list (auto-populated from live webhook) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-primary)]">
            <span>
              {t('gpsServer.devicesHeading')} ({devices.length})
            </span>
            <Activity className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          </div>

          {devices.length === 0 ? (
            <div className="p-3.5 rounded-[6px] border border-dashed border-[var(--border-subtle)] bg-[var(--surface-inset)] text-center space-y-1">
              <p className="text-xs font-medium text-[var(--text-primary)]">
                {t('gpsServer.emptyTitle')}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                {t('gpsServer.emptyHint')}
              </p>
            </div>
          ) : (
            <div className="space-y-1.5 max-h-[280px] overflow-y-auto pr-0.5">
              {devices.map((device) => {
                const isSelected = selectedDeviceIds.includes(device.id);
                const stale = isDeviceStale(device);

                return (
                  <div
                    key={device.id}
                    className={`rounded-[6px] border transition-colors ${
                      isSelected
                        ? 'border-[var(--accent-primary)] bg-[var(--surface-elevated)]'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)]'
                    }`}
                  >
                    <div className="flex items-stretch">
                      <button
                        type="button"
                        onClick={(e) => {
                          if (isMultiSelectModifier(e)) {
                            selectDevice(device.id, { multi: true });
                          } else {
                            focusDevice(device);
                          }
                        }}
                        title={t('gpsServer.centerOnTracker')}
                        className="flex-1 min-w-0 min-h-[44px] p-2.5 text-left cursor-pointer space-y-1 focus:outline-none"
                      >
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                          <span className="flex items-center gap-1.5 font-medium text-[var(--text-primary)] truncate">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                stale
                                  ? 'bg-[var(--status-warning)]'
                                  : 'bg-[var(--status-clear)]'
                              }`}
                            />
                            <span className="truncate">{device.name}</span>
                          </span>
                          <span className="text-[var(--text-secondary)] tabular-nums shrink-0">
                            {device.speedKmh.toFixed(1)} km/h
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 font-mono tabular-nums text-[10px] text-[var(--text-secondary)]">
                          <span>
                            {device.lat.toFixed(4)}, {device.lon.toFixed(4)}
                          </span>
                          {typeof device.batteryPct === 'number' && (
                            <span
                              className={`flex items-center gap-1 shrink-0 ${
                                device.batteryPct <= 20
                                  ? 'text-[var(--status-blocked)]'
                                  : 'text-[var(--status-clear)]'
                              }`}
                            >
                              <Battery className="w-3.5 h-3.5" />
                              {device.batteryPct}%
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 font-mono tabular-nums text-[10px] text-[var(--text-muted)] pt-0.5">
                          <div className="flex items-center gap-1.5 min-w-0 truncate">
                            {typeof device.bearing === 'number' && (
                              <span className="flex items-center gap-0.5 shrink-0">
                                <Navigation className="w-2.5 h-2.5" />
                                {t('gpsServer.courseLabel')} {device.bearing}°
                              </span>
                            )}
                            {typeof device.bearing === 'number' &&
                              typeof device.altitudeM === 'number' && (
                                <span aria-hidden="true">·</span>
                              )}
                            {typeof device.altitudeM === 'number' && (
                              <span className="shrink-0">
                                {device.altitudeM} {t('gpsServer.altitudeUnit')}
                              </span>
                            )}
                          </div>
                          <span className="shrink-0">
                            {formatClock(device.updatedAt)}
                          </span>
                        </div>
                      </button>

                      <div className="flex flex-col border-l border-[var(--border-subtle)] shrink-0">
                        <button
                          type="button"
                          onClick={() => focusDevice(device)}
                          title={t('gpsServer.centerOnTracker')}
                          aria-label={t('gpsServer.centerOnTracker')}
                          className="flex-1 min-w-[44px] sm:min-w-[36px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-inset)] cursor-pointer transition-colors"
                        >
                          <Crosshair className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeDevice(device.id)}
                          title={t('gpsServer.removeTracker')}
                          aria-label={t('gpsServer.removeTracker')}
                          className="flex-1 min-w-[44px] sm:min-w-[36px] border-t border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--status-blocked)] hover:bg-[var(--surface-inset)] cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Polling interval & Traccar forward.url reference */}
        <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3">
          <div>
            <label className="block text-[11px] font-mono tabular-nums text-[var(--text-secondary)] mb-1.5">
              {t('gpsServer.pollingIntervalLabel')}: {pollingIntervalSec} s
            </label>
            <input
              type="range"
              min={5}
              max={60}
              step={5}
              value={pollingIntervalSec}
              onChange={(e) => setPollingIntervalSec(Number(e.target.value))}
              className="w-full accent-[var(--accent-primary)] min-h-[36px] cursor-pointer"
            />
          </div>

          <div>
            <label className="block text-[11px] font-mono text-[var(--text-secondary)] mb-1">
              {t('gpsServer.forwardUrlLabel')}
            </label>
            <div className="p-2 bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] font-mono text-[10px] text-[var(--text-primary)] break-all select-all leading-relaxed">
              /api/traccar-webhook/{'{uniqueId}'}?lat={'{latitude}'}&amp;lon={'{longitude}'}&amp;speed={'{speed}'}&amp;course={'{course}'}&amp;altitude={'{altitude}'}&amp;accuracy={'{accuracy}'}&amp;time={'{fixTime}'}&amp;valid={'{valid}'}&amp;attrs={'{attributes}'}
            </div>
            <p className="text-[10px] text-[var(--text-muted)] pt-1.5 leading-relaxed">
              {t('gpsServer.forwardUrlHint')}
            </p>
          </div>
        </div>
      </div>
    </PanelFrame>
  );
}
