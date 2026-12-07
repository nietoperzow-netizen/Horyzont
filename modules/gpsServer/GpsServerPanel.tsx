'use client';

import React, { useState } from 'react';
import { Radio, RefreshCw, Server, Shield, Wifi, WifiOff, Battery, Activity } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useGpsServerStore } from './gpsServerStore';
import { PanelFrame } from '@/components/panels/PanelFrame';

export function GpsServerPanel() {
  const { t } = useI18n();
  const {
    enabled,
    setEnabled,
    serverUrl,
    setServerUrl,
    pollingIntervalSec,
    setPollingIntervalSec,
    connectionStatus,
    devices,
    fetchTelemetry,
  } = useGpsServerStore();

  const [refreshing, setRefreshing] = useState(false);

  // Periodic polling when enabled
  React.useEffect(() => {
    if (!enabled) return;
    fetchTelemetry();
    const interval = setInterval(() => {
      fetchTelemetry();
    }, Math.max(5, pollingIntervalSec) * 1000);
    return () => clearInterval(interval);
  }, [enabled, pollingIntervalSec, fetchTelemetry]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    await fetchTelemetry();
    setTimeout(() => setRefreshing(false), 500);
  };

  return (
    <PanelFrame
      panelId="gpsServer"
      title="Serwer GPS / Webhook Traccar"
      scrollable={true}
    >
      <div className="space-y-4 p-3">
        {/* Enable toggle & status badge */}
        <div className="p-3 bg-[var(--surface-inset)] rounded-[6px] border border-[var(--border-subtle)] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-primary)]">
              Odbiór telemetrii Traccar
            </span>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-[var(--border-strong)] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[var(--accent-primary)]"></div>
            </label>
          </div>

          <div className="flex items-center justify-between pt-1 font-mono text-[11px]">
            {connectionStatus === 'connected' ? (
              <span className="flex items-center gap-1 text-[var(--status-clear)]">
                <Wifi className="w-3.5 h-3.5" /> Webhook aktywny (nasłuch)
              </span>
            ) : (
              <span className="flex items-center gap-1 text-[var(--text-muted)]">
                <WifiOff className="w-3.5 h-3.5" /> Wyłączony
              </span>
            )}
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={refreshing}
              title="Odśwież telemetrię"
              className="px-2 py-0.5 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:bg-[var(--surface-hover)] text-[10px] text-[var(--text-secondary)] flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
              Odśwież
            </button>
          </div>
        </div>

        {/* Webhook endpoint URL & info */}
        <div className="space-y-2.5">
          <div>
            <label className="block text-[11px] font-mono text-[var(--text-secondary)] mb-1">
              Docelowy wzorzec URL w Traccar (forward.url):
            </label>
            <div className="p-2 bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] font-mono text-[10px] text-[var(--accent-primary-fg-text,#171717)] dark:text-[#f2f2f2] break-all select-all leading-relaxed">
              https://horyzont-alpha.vercel.app/api/traccar-webhook/{'{uniqueId}'}?lat={'{latitude}'}&lon={'{longitude}'}&speed={'{speed}'}&course={'{course}'}&altitude={'{altitude}'}&accuracy={'{accuracy}'}&fixTime={'{fixTime}'}&name={'{name}'}&attributes={'{attributes}'}
            </div>
            <p className="text-[10px] text-[var(--text-muted)] pt-1 leading-relaxed">
              Obsługiwane zmienne z <code className="font-mono text-[10px]">PositionForwarderUrl</code>: <strong className="font-mono text-[var(--text-primary)]">{'{latitude}'}</strong>, <strong className="font-mono text-[var(--text-primary)]">{'{longitude}'}</strong>, <strong className="font-mono text-[var(--text-primary)]">{'{speed}'}</strong>, <strong className="font-mono text-[var(--text-primary)]">{'{course}'}</strong>, <strong className="font-mono text-[var(--text-primary)]">{'{altitude}'}</strong>, <strong className="font-mono text-[var(--text-primary)]">{'{accuracy}'}</strong>, <strong className="font-mono text-[var(--text-primary)]">{'{fixTime}'}</strong>, <strong className="font-mono text-[var(--text-primary)]">{'{name}'}</strong> oraz <strong className="font-mono text-[var(--text-primary)]">{'{attributes}'}</strong> (z którego automatycznie wyciągany jest stan baterii <code className="font-mono text-[9px]">batteryLevel</code>).
            </p>
          </div>

          <div>
            <label className="block text-[11px] font-mono text-[var(--text-secondary)] mb-1">
              Odświeżanie podglądu (interwał): {pollingIntervalSec} s
            </label>
            <input
              type="range"
              min={5}
              max={60}
              step={5}
              value={pollingIntervalSec}
              onChange={(e) => setPollingIntervalSec(Number(e.target.value))}
              className="w-full accent-[var(--accent-primary)]"
            />
          </div>
        </div>

        {/* Active trackers list */}
        <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-primary)]">
            <span>Odebrane pozycje ({devices.length})</span>
            <Activity className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          </div>

          <div className="space-y-1.5 max-h-[240px] overflow-y-auto">
            {devices.map((d) => (
              <div
                key={d.id}
                className="p-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-xs space-y-1"
              >
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className="font-medium text-[var(--text-primary)] truncate max-w-[190px]">
                    {d.name}
                  </span>
                  <span className="text-[var(--text-muted)] shrink-0">{d.speedKmh} km/h</span>
                </div>
                <div className="flex items-center justify-between font-mono text-[10px] text-[var(--text-secondary)]">
                  <span>
                    {d.lat.toFixed(4)}, {d.lon.toFixed(4)}
                  </span>
                  {typeof d.batteryPct === 'number' && (
                    <span className="flex items-center gap-1 text-[var(--status-clear)]">
                      <Battery className="w-3.5 h-3.5" /> {d.batteryPct}%
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between font-mono text-[9px] text-[var(--text-muted)] pt-0.5">
                  <div className="flex items-center gap-2">
                    {typeof d.altitudeM === 'number' && <span>{d.altitudeM} m n.p.m.</span>}
                    {typeof d.bearing === 'number' && <span>kurs {d.bearing}°</span>}
                    {d.protocol && <span className="opacity-75">[{d.protocol}]</span>}
                  </div>
                  <span>{d.updatedAt.slice(11, 19)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </PanelFrame>
  );
}
