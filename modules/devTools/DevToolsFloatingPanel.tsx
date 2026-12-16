'use client';

import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Crosshair,
  EyeOff,
  LocateFixed,
  Navigation,
  Plus,
  Trash2,
  Wrench,
} from 'lucide-react';
import { PanelFrame } from '@/components/panels/PanelFrame';
import { useI18n } from '@/lib/i18n';
import {
  MAP_INTERACTION_RULES,
  useEscapeAction,
} from '@/lib/map/mapInteractions';
import { useAppStore } from '@/lib/store/appStore';
import { StatusNotice } from '@/ui/StatusNotice';
import {
  MAX_MOCK_GPS_TRACKERS,
  type RadialNodeShape,
  useDevToolsStore,
} from './devToolsStore';
import { SegmentedControl } from '@/ui/SegmentedControl';

interface DevToolsFloatingPanelProps {
  portalHost?: HTMLElement | null;
}

export function DevToolsFloatingPanel({
  portalHost = null,
}: DevToolsFloatingPanelProps) {
  const { t } = useI18n();
  const panelOpen = useDevToolsStore((s) => s.panelOpen);
  const setPanelOpen = useDevToolsStore((s) => s.setPanelOpen);
  const mockGpsEnabled = useDevToolsStore((s) => s.mockGpsEnabled);
  const setMockGpsEnabled = useDevToolsStore((s) => s.setMockGpsEnabled);
  const mockGpsDevices = useDevToolsStore((s) => s.mockGpsDevices);
  const activeMockId = useDevToolsStore((s) => s.activeMockId);
  const setActiveMockId = useDevToolsStore((s) => s.setActiveMockId);
  const addMockGpsTracker = useDevToolsStore((s) => s.addMockGpsTracker);
  const removeMockGpsTracker = useDevToolsStore((s) => s.removeMockGpsTracker);
  const setMockGpsCoords = useDevToolsStore((s) => s.setMockGpsCoords);
  const focusMockDevice = useDevToolsStore((s) => s.focusMockDevice);
  const stepMockGpsHeading = useDevToolsStore((s) => s.stepMockGpsHeading);
  const showMobileSlotIndices = useDevToolsStore((s) => s.showMobileSlotIndices);
  const setShowMobileSlotIndices = useDevToolsStore(
    (s) => s.setShowMobileSlotIndices
  );
  const radialMenuShape = useDevToolsStore((s) => s.radialMenuShape);
  const setRadialMenuShape = useDevToolsStore((s) => s.setRadialMenuShape);
  const weatherModuleEnabled = useAppStore(
    (s) => !s.disabledModules.includes('weather')
  );
  const setModuleEnabled = useAppStore((s) => s.setModuleEnabled);

  const activeMockDevice =
    mockGpsDevices.find((d) => d.id === activeMockId) ?? mockGpsDevices[0];

  const handleClose = () => {
    setPanelOpen(false);
    window.dispatchEvent(
      new CustomEvent('horizon:request-pick-mode', {
        detail: { mode: 'idle', onlyIfOwner: 'devTools' },
      })
    );
  };

  useEscapeAction(
    'dev-tools-floating-panel',
    panelOpen,
    MAP_INTERACTION_RULES.escapePriority.activeDrawingTool - 5,
    handleClose
  );

  // Listen for map click coordinate picks routed via generic pick_plugin_coords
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

  if (!panelOpen || !activeMockDevice) return null;

  const handleToggleMockGps = (checked: boolean) => {
    setMockGpsEnabled(checked);
  };

  const handleAddSlot = () => {
    const { lat, lon } = useAppStore.getState().mapContext;
    addMockGpsTracker({ lat, lon });
  };

  const handleRemoveSlot = (id: string) => {
    removeMockGpsTracker(id);
  };

  const handlePickOnMap = () => {
    window.dispatchEvent(
      new CustomEvent('horizon:request-pick-mode', {
        detail: {
          mode: 'pick_plugin_coords',
          ownerId: 'devTools',
          hint: t('devTools.pickingMockGpsHint'),
          eventName: 'horizon:pick-dev-mock-gps',
        },
      })
    );
  };

  const handlePlaceAtMapCenter = () => {
    const { lat, lon, elevM } = useAppStore.getState().mapContext;
    setMockGpsCoords(lat, lon, elevM, activeMockDevice.id);
  };

  const handleCenterOnTracker = () => {
    const freshDevice =
      useDevToolsStore
        .getState()
        .mockGpsDevices.find((d) => d.id === activeMockDevice.id) ??
      activeMockDevice;
    focusMockDevice(freshDevice);
  };

  const handleDisableDevTools = () => {
    setModuleEnabled('devTools', false);
  };

  const targetHost =
    portalHost ?? (typeof document !== 'undefined' ? document.body : null);

  const panelClassName = portalHost
    ? 'pointer-events-auto absolute top-3 left-3 w-[385px] max-w-[calc(100%-24px)] max-h-[calc(100%-24px)]'
    : 'fixed top-14 left-3 z-[28] w-[385px] max-w-[calc(100%-24px)] max-h-[calc(100%-80px)]';

  const panel = (
    <PanelFrame
      panelId="devTools"
      variant="floating"
      title={t('devTools.title')}
      subtitle={t('devTools.subtitle')}
      headerIcon={<Wrench className="w-3.5 h-3.5" />}
      onClose={handleClose}
      closeLabel={t('app.closeLabel')}
      className={panelClassName}
      bodyClassName="p-3 space-y-3"
    >
      <div className="p-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-mono font-medium text-[var(--text-primary)] truncate">
              {t('devTools.mockGpsLabel')} ({mockGpsDevices.length}/
              {MAX_MOCK_GPS_TRACKERS})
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

        {/* Mockup Tracker Slot Selector (1..4) */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--border-subtle)]">
          {mockGpsDevices.map((dev, idx) => {
            const isSelectedSlot = dev.id === activeMockDevice.id;
            return (
              <div
                key={dev.id}
                className={`inline-flex items-center rounded-[6px] border font-mono text-[11px] transition-colors ${
                  isSelectedSlot
                    ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                    : 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-[var(--text-primary)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveMockId(dev.id)}
                  className="min-h-[44px] sm:min-h-[30px] px-2.5 py-1 cursor-pointer font-medium"
                >
                  #{idx + 1}
                </button>
                {mockGpsDevices.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveSlot(dev.id)}
                    title={t('devTools.removeSlotBtn')}
                    aria-label={t('devTools.removeSlotBtn')}
                    className={`min-h-[44px] min-w-[36px] sm:min-h-[30px] sm:min-w-[26px] pr-1.5 flex items-center justify-center cursor-pointer transition-opacity ${
                      isSelectedSlot
                        ? 'opacity-80 hover:opacity-100'
                        : 'text-[var(--text-muted)] hover:text-[var(--status-blocked)]'
                    }`}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}

          {mockGpsDevices.length < MAX_MOCK_GPS_TRACKERS && (
            <button
              type="button"
              onClick={handleAddSlot}
              title={t('devTools.addSlotBtn')}
              className="min-h-[44px] sm:min-h-[30px] px-2 py-1 rounded-[6px] border border-dashed border-[var(--border-hover)] bg-[var(--surface-primary)] hover:border-[var(--border-strong)] font-mono text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>{t('devTools.addSlotBtn')}</span>
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)] font-mono tabular-nums text-[11px] text-[var(--text-secondary)]">
          <span className="truncate font-medium text-[var(--text-primary)]">
            {activeMockDevice.name}
          </span>
          <span className="truncate">
            {activeMockDevice.lat.toFixed(5)}, {activeMockDevice.lon.toFixed(5)} ·{' '}
            {activeMockDevice.bearing ?? 0}°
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
              onClick={() => stepMockGpsHeading(activeMockDevice.id)}
              className="min-h-[44px] sm:min-h-[32px] px-2 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] font-mono text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Navigation className="w-3.5 h-3.5 shrink-0" />
              <span>{t('devTools.rotateHeadingBtn')}</span>
            </button>
          )}
        </div>
      </div>

      <div className="p-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-mono font-medium text-[var(--text-primary)] truncate">
            {t('devTools.weatherModuleLabel')}
          </div>
          <div className="text-[10px] text-[var(--text-muted)] leading-snug mt-0.5">
            {t('devTools.weatherModuleHint')}
          </div>
        </div>
        <label className="relative inline-flex items-center cursor-pointer min-h-[44px] sm:min-h-[36px] px-1 shrink-0">
          <input
            type="checkbox"
            checked={weatherModuleEnabled}
            onChange={(e) => setModuleEnabled('weather', e.target.checked)}
            aria-label={t('devTools.weatherModuleLabel')}
            className="sr-only peer"
          />
          <div className="w-9 h-5 bg-[var(--border-strong)] peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--accent-primary)] rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-1/2 after:-translate-y-1/2 after:left-[6px] after:bg-[var(--surface-primary)] after:border after:border-[var(--border-subtle)] after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[var(--accent-primary)]" />
        </label>
      </div>

      <div className="p-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-mono font-medium text-[var(--text-primary)] truncate">
              {t('devTools.mobileSlotIndicesLabel')}
            </div>
            <div className="text-[10px] text-[var(--text-muted)] leading-snug mt-0.5">
              {t('devTools.mobileSlotIndicesHint')}
            </div>
          </div>
          <label className="relative inline-flex items-center cursor-pointer min-h-[44px] sm:min-h-[36px] px-1 shrink-0">
            <input
              type="checkbox"
              checked={showMobileSlotIndices}
              onChange={(e) => setShowMobileSlotIndices(e.target.checked)}
              aria-label={t('devTools.mobileSlotIndicesLabel')}
              className="sr-only peer"
            />
            <div className="w-9 h-5 bg-[var(--border-strong)] peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--accent-primary)] rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-1/2 after:-translate-y-1/2 after:left-[6px] after:bg-[var(--surface-primary)] after:border after:border-[var(--border-subtle)] after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[var(--accent-primary)]" />
          </label>
        </div>

        <div className="space-y-1 pt-2 border-t border-[var(--border-subtle)]">
          <div className="text-[11px] font-mono text-[var(--text-secondary)]">
            {t('devTools.radialShapeLabel')}
          </div>
          <SegmentedControl
            size="sm"
            ariaLabel={t('devTools.radialShapeLabel')}
            value={radialMenuShape}
            onChange={(val) => setRadialMenuShape(val as RadialNodeShape)}
            className="w-full grid grid-cols-3"
            options={[
              { value: 'circle', label: t('devTools.radialShapeCircle') },
              { value: 'hexagon', label: t('devTools.radialShapeHexagon') },
              { value: 'sector', label: t('devTools.radialShapeSector') },
            ]}
          />
        </div>
      </div>

      <div className="p-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-mono font-medium text-[var(--text-primary)] truncate">
            {t('devTools.disableModuleBtn')}
          </div>
          <div className="text-[10px] text-[var(--text-muted)] leading-snug mt-0.5">
            {t('devTools.disableModuleHint')}
          </div>
        </div>
        <button
          type="button"
          onClick={handleDisableDevTools}
          title={t('devTools.disableModuleBtn')}
          aria-label={t('devTools.disableModuleBtn')}
          className="min-h-[44px] sm:min-h-[34px] px-2.5 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] text-[var(--text-primary)] font-mono text-[11px] flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
        >
          <EyeOff className="w-3.5 h-3.5 shrink-0" />
          <span>{t('devTools.disableModuleAction')}</span>
        </button>
      </div>

      <StatusNotice tone="info">
        {t('devTools.localOnlyNotice')}
      </StatusNotice>
    </PanelFrame>
  );

  if (!targetHost) return null;
  return createPortal(panel, targetHost);
}
