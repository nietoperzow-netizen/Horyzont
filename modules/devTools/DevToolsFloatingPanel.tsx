'use client';

import React, { useEffect } from 'react';
import {
  Crosshair,
  LocateFixed,
  Navigation,
  Wrench,
} from 'lucide-react';
import { PanelFrame } from '@/components/panels/PanelFrame';
import { useI18n } from '@/lib/i18n';
import {
  MAP_INTERACTION_RULES,
  useEscapeAction,
} from '@/lib/map/mapInteractions';
import { useAppStore } from '@/lib/store/appStore';
import { useGpsServerStore } from '@/modules/gpsServer/gpsServerStore';
import { StatusNotice } from '@/ui/StatusNotice';
import { useDevToolsStore } from './devToolsStore';

export function DevToolsFloatingPanel() {
  const { t } = useI18n();
  const panelOpen = useDevToolsStore((s) => s.panelOpen);
  const setPanelOpen = useDevToolsStore((s) => s.setPanelOpen);
  const mockGpsEnabled = useDevToolsStore((s) => s.mockGpsEnabled);
  const setMockGpsEnabled = useDevToolsStore((s) => s.setMockGpsEnabled);
  const mockGpsDevice = useDevToolsStore((s) => s.mockGpsDevice);
  const setMockGpsCoords = useDevToolsStore((s) => s.setMockGpsCoords);
  const stepMockGpsHeading = useDevToolsStore((s) => s.stepMockGpsHeading);

  const handleClose = () => {
    setPanelOpen(false);
    window.dispatchEvent(
      new CustomEvent('horizon:request-pick-mode', {
        detail: { mode: 'idle', onlyIfMode: 'pick_dev_mock_gps' },
      })
    );
  };

  useEscapeAction(
    'dev-tools-floating-panel',
    panelOpen,
    MAP_INTERACTION_RULES.escapePriority.activeDrawingTool - 5,
    handleClose
  );

  // Listen for map click coordinate picks in pick_dev_mock_gps mode
  useEffect(() => {
    const handlePickedCoords = (ev: Event) => {
      const detail = (
        ev as CustomEvent<{ lat?: number; lon?: number; elevM?: number }>
      ).detail;
      if (
        typeof detail?.lat === 'number' &&
        typeof detail?.lon === 'number'
      ) {
        useDevToolsStore
          .getState()
          .setMockGpsCoords(detail.lat, detail.lon, detail.elevM ?? null);
      }
    };
    window.addEventListener('horizon:pick-dev-mock-gps', handlePickedCoords);
    return () =>
      window.removeEventListener(
        'horizon:pick-dev-mock-gps',
        handlePickedCoords
      );
  }, []);

  if (!panelOpen) return null;

  const handleToggleMockGps = (checked: boolean) => {
    setMockGpsEnabled(checked);
    if (!checked) {
      useGpsServerStore.getState().dismissDevice(mockGpsDevice.id);
    }
  };

  const handlePickOnMap = () => {
    window.dispatchEvent(
      new CustomEvent('horizon:request-pick-mode', {
        detail: { mode: 'pick_dev_mock_gps' },
      })
    );
  };

  const handlePlaceAtMapCenter = () => {
    const { lat, lon, elevM } = useAppStore.getState().mapContext;
    setMockGpsCoords(lat, lon, elevM);
  };

  const handleCenterOnTracker = () => {
    if (!mockGpsEnabled) {
      setMockGpsEnabled(true);
    }
    const freshDevice = useDevToolsStore.getState().mockGpsDevice;
    useGpsServerStore.getState().focusDevice(freshDevice);
  };

  return (
    <PanelFrame
      panelId="devTools"
      variant="floating"
      title={t('devTools.title')}
      subtitle={t('devTools.subtitle')}
      headerIcon={<Wrench className="w-3.5 h-3.5" />}
      onClose={handleClose}
      closeLabel={t('app.closeLabel')}
      className="fixed top-14 left-3 right-3 sm:left-auto sm:top-14 sm:right-14 z-30 sm:w-[320px] max-h-[55vh] sm:max-h-[60vh]"
      bodyClassName="p-3 space-y-3"
    >
      <div className="p-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-mono font-medium text-[var(--text-primary)] truncate">
              {t('devTools.mockGpsLabel')}
            </div>
            <div className="text-[10px] text-[var(--text-muted)] leading-snug mt-0.5">
              {t('devTools.mockGpsHint')}
            </div>
          </div>
          <label className="relative inline-flex items-center cursor-pointer min-h-[44px] sm:min-h-[36px] px-1 shrink-0">
            <input
              type="checkbox"
              checked={mockGpsEnabled}
              onChange={(e) => handleToggleMockGps(e.target.checked)}
              aria-label={t('devTools.mockGpsLabel')}
              className="sr-only peer"
            />
            <div className="w-9 h-5 bg-[var(--border-strong)] peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--accent-primary)] rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-1/2 after:-translate-y-1/2 after:left-[6px] after:bg-[var(--surface-primary)] after:border after:border-[var(--border-subtle)] after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[var(--accent-primary)]" />
          </label>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)] font-mono tabular-nums text-[11px] text-[var(--text-secondary)]">
          <span className="truncate">
            {mockGpsDevice.lat.toFixed(5)}, {mockGpsDevice.lon.toFixed(5)}
          </span>
          <span className="shrink-0 text-[10px] text-[var(--text-muted)]">
            {mockGpsDevice.bearing ?? 0}°
          </span>
        </div>

        <div className="grid grid-cols-1 gap-1.5">
          <button
            type="button"
            onClick={handlePickOnMap}
            className="w-full min-h-[44px] sm:min-h-[36px] px-2.5 py-1.5 rounded-[6px] border border-[var(--border-strong)] bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:opacity-90 font-mono text-[11px] flex items-center justify-center gap-1.5 cursor-pointer transition-opacity"
          >
            <Crosshair className="w-3.5 h-3.5 shrink-0" />
            <span>{t('devTools.pickPositionBtn')}</span>
          </button>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={handlePlaceAtMapCenter}
              className="min-h-[44px] sm:min-h-[34px] px-2 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] font-mono text-[11px] text-[var(--text-primary)] flex items-center justify-center gap-1 cursor-pointer transition-colors"
            >
              <LocateFixed className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t('devTools.placeAtCenterBtn')}</span>
            </button>

            <button
              type="button"
              onClick={handleCenterOnTracker}
              className="min-h-[44px] sm:min-h-[34px] px-2 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] font-mono text-[11px] text-[var(--text-primary)] flex items-center justify-center gap-1 cursor-pointer transition-colors"
            >
              <Crosshair className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t('devTools.focusTrackerBtn')}</span>
            </button>
          </div>

          {mockGpsEnabled && (
            <button
              type="button"
              onClick={stepMockGpsHeading}
              className="min-h-[44px] sm:min-h-[32px] px-2 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] font-mono text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Navigation className="w-3.5 h-3.5 shrink-0" />
              <span>{t('devTools.rotateHeadingBtn')}</span>
            </button>
          )}
        </div>
      </div>

      <StatusNotice tone="info">
        {t('devTools.localOnlyNotice')}
      </StatusNotice>
    </PanelFrame>
  );
}
