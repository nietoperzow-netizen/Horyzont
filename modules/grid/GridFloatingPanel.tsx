'use client';

import React from 'react';
import { createPortal } from 'react-dom';
import { Compass, Grid3X3, HelpCircle, Power, Ruler } from 'lucide-react';
import { PanelFrame } from '@/components/panels/PanelFrame';
import {
  GRID_HIGHLIGHT_ORDER,
  resolveGridAppearance,
  resolveGridSwatchColor,
} from '@/lib/grid/gridColors';
import { COORDINATE_GRID_PROVIDERS } from '@/lib/grid/gridProviders';
import { resolveGridHint } from '@/lib/grid/tooltipPolicy';
import type {
  CoordinateGridSystemId,
  GridBrightnessLevel,
  GridInstrumentSlotId,
} from '@/lib/grid/types';
import { useI18n } from '@/lib/i18n';
import {
  MAP_INTERACTION_RULES,
  useEscapeAction,
} from '@/lib/map/mapInteractions';
import { useGridStore } from './gridStore';

interface GridFloatingPanelProps {
  open: boolean;
  onClose: () => void;
  basemapMode: 'osm' | 'dark';
  portalHost?: HTMLElement | null;
}

const GRID_SYSTEM_ORDER: CoordinateGridSystemId[] = ['mgrs', 'utm', 'wgs84'];
const BRIGHTNESS_LEVELS: GridBrightnessLevel[] = [25, 50, 75, 100];
const INSTRUMENT_SLOTS: Array<{
  id: GridInstrumentSlotId;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'compass', Icon: Compass },
  { id: 'protractor', Icon: Ruler },
];

export function GridFloatingPanel({
  open,
  onClose,
  basemapMode,
  portalHost = null,
}: GridFloatingPanelProps) {
  const { t } = useI18n();
  const enabled = useGridStore((s) => s.enabled);
  const toggleEnabled = useGridStore((s) => s.toggleEnabled);
  const showObserverPosition = useGridStore((s) => s.showObserverPosition);
  const toggleShowObserverPosition = useGridStore(
    (s) => s.toggleShowObserverPosition
  );
  const system = useGridStore((s) => s.system);
  const setSystem = useGridStore((s) => s.setSystem);
  const highlightColor = useGridStore((s) => s.highlightColor);
  const setHighlightColor = useGridStore((s) => s.setHighlightColor);
  const brightness = useGridStore((s) => s.brightness);
  const setBrightness = useGridStore((s) => s.setBrightness);
  const autoContrast = useGridStore((s) => s.autoContrast);
  const toggleAutoContrast = useGridStore((s) => s.toggleAutoContrast);
  const currentAutoStepLabel = useGridStore((s) => s.currentAutoStepLabel);
  const activeGzdLabel = useGridStore((s) => s.activeGzdLabel);
  const instrumentSlots = useGridStore((s) => s.instrumentSlots);
  const toggleInstrumentSlot = useGridStore((s) => s.toggleInstrumentSlot);
  const tooltipsEnabled = useGridStore((s) => s.tooltipsEnabled);
  const setTooltipsEnabled = useGridStore((s) => s.setTooltipsEnabled);

  const resolvedAppearance = resolveGridAppearance({
    colorId: highlightColor,
    brightness,
    basemapMode,
    autoContrast,
  });

  useEscapeAction(
    'grid-floating-panel',
    open,
    MAP_INTERACTION_RULES.escapePriority.activeDrawingTool - 5,
    onClose
  );

  if (!open) return null;

  const targetHost =
    portalHost ?? (typeof document !== 'undefined' ? document.body : null);
  if (!targetHost) return null;

  const panelClassName = portalHost
    ? 'pointer-events-auto absolute top-3 left-3 w-[340px] max-w-[calc(100%-24px)] max-h-[calc(100%-24px)]'
    : 'fixed top-14 left-3 z-[28] w-[340px] max-w-[calc(100%-24px)] max-h-[calc(100%-80px)]';

  const hint = (key: string) => resolveGridHint(tooltipsEnabled, t(key));

  const headerRight = (
    <button
      type="button"
      onClick={() => setTooltipsEnabled(!tooltipsEnabled)}
      aria-pressed={tooltipsEnabled}
      title={t('grid.tooltips.toggleHints')}
      aria-label={t('grid.tooltips.toggleHints')}
      className={`min-w-[36px] min-h-[36px] md:min-w-0 md:min-h-0 md:w-7 md:h-7 rounded-[6px] border flex items-center justify-center transition-colors cursor-pointer ${
        tooltipsEnabled
          ? 'bg-[var(--surface-primary)] border-[var(--border-hover)] text-[var(--text-primary)]'
          : 'bg-transparent border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
      }`}
    >
      <HelpCircle className="w-3.5 h-3.5" />
    </button>
  );

  const panel = (
    <PanelFrame
      panelId="grid"
      variant="floating"
      title={t('grid.title')}
      headerIcon={<Grid3X3 className="w-3.5 h-3.5" />}
      headerRight={headerRight}
      onClose={onClose}
      closeLabel={t('app.closeLabel')}
      className={panelClassName}
      bodyClassName="p-3 space-y-3"
    >
      {/* Primary Switch + Auto Raster Telemetry */}
      <div className="flex items-stretch gap-2">
        <button
          type="button"
          onClick={toggleEnabled}
          aria-pressed={enabled}
          title={hint('grid.tooltips.toggleGrid')}
          className={`flex-1 min-h-[44px] px-3 rounded-[6px] border font-mono text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer ${
            enabled
              ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
              : 'bg-[var(--surface-inset)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)]'
          }`}
        >
          <Power className="w-4 h-4 shrink-0" />
          <span>{enabled ? t('grid.stateOn') : t('grid.stateOff')}</span>
        </button>

        <div
          title={hint('grid.tooltips.autoStep')}
          className="min-h-[44px] px-3 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] flex flex-col justify-center items-end font-mono tabular-nums shrink-0"
        >
          <span className="text-[11px] font-medium text-[var(--text-primary)] leading-tight">
            {t('grid.autoStepPrefix')} · {currentAutoStepLabel}
          </span>
          {activeGzdLabel && (
            <span className="text-[10px] text-[var(--text-muted)] leading-tight">
              {activeGzdLabel}
            </span>
          )}
        </div>
      </div>

      {/* Observer Position Top Bar Switch */}
      <div
        title={hint('grid.tooltips.observerPosition')}
        className="px-2.5 py-1.5 min-h-[44px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] flex items-center justify-between gap-2.5"
      >
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium text-[var(--text-primary)] truncate">
            {t('grid.observerPositionLabel')}
          </div>
          <div className="text-[10px] text-[var(--text-muted)] truncate">
            {t('grid.observerPositionHint')}
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={showObserverPosition}
          aria-label={t('grid.observerPositionLabel')}
          onClick={toggleShowObserverPosition}
          className="min-w-[44px] min-h-[44px] md:min-h-[32px] flex items-center justify-end shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] rounded-[6px]"
        >
          <span
            aria-hidden="true"
            className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
              showObserverPosition
                ? 'bg-[var(--accent-primary)]'
                : 'bg-[var(--border-strong)]'
            }`}
          >
            <span
              className={`w-4 h-4 rounded-full transition-transform ${
                showObserverPosition
                  ? 'translate-x-4 bg-[var(--accent-primary-fg)]'
                  : 'translate-x-0 bg-[var(--surface-primary)]'
              }`}
            />
          </span>
        </button>
      </div>

      {/* Coordinate System Selection (MGRS, UTM, WGS84) */}
      <div className="space-y-1.5">
        <div className="text-[10px] font-mono uppercase tracking-[0.06em] text-[var(--text-muted)]">
          {t('grid.systemLabel')}
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {GRID_SYSTEM_ORDER.map((sysId) => {
            const provider = COORDINATE_GRID_PROVIDERS[sysId];
            const isSelected = system === sysId;
            const isAvailable = provider.available;
            return (
              <button
                key={sysId}
                type="button"
                disabled={!isAvailable}
                onClick={() => setSystem(sysId)}
                aria-pressed={isSelected}
                title={hint(`grid.tooltips.system_${sysId}`)}
                className={`min-h-[44px] px-2 rounded-[6px] border font-mono flex items-center justify-center transition-colors ${
                  !isAvailable
                    ? 'border-[var(--border-subtle)] bg-[var(--surface-inset)] text-[var(--text-muted)] opacity-60 cursor-not-allowed'
                    : isSelected
                      ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-medium cursor-pointer'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-primary)] text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer'
                }`}
              >
                <span className="text-xs font-medium tracking-wide">
                  {t(`grid.systems.${sysId}`)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Auto-Contrast Switch (removable adaptive color + brightness policy) */}
      <div
        title={hint('grid.tooltips.autoContrast')}
        className="px-2.5 py-1.5 min-h-[44px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] flex items-center justify-between gap-2.5"
      >
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium text-[var(--text-primary)] truncate">
            {t('grid.autoContrastLabel')}
          </div>
          <div className="text-[10px] text-[var(--text-muted)] truncate">
            {t('grid.autoContrastHint')}
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={autoContrast}
          aria-label={t('grid.autoContrastLabel')}
          onClick={toggleAutoContrast}
          className="min-w-[44px] min-h-[44px] md:min-h-[32px] flex items-center justify-end shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] rounded-[6px]"
        >
          <span
            aria-hidden="true"
            className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
              autoContrast
                ? 'bg-[var(--accent-primary)]'
                : 'bg-[var(--border-strong)]'
            }`}
          >
            <span
              className={`w-4 h-4 rounded-full transition-transform ${
                autoContrast
                  ? 'translate-x-4 bg-[var(--accent-primary-fg)]'
                  : 'translate-x-0 bg-[var(--surface-primary)]'
              }`}
            />
          </span>
        </button>
      </div>

      {/* Grid Contrast Highlight Color */}
      <div className="space-y-1.5">
        <div className="text-[10px] font-mono uppercase tracking-[0.06em] text-[var(--text-muted)]">
          {t('grid.colorLabel')}
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {GRID_HIGHLIGHT_ORDER.map((colorId) => {
            const isSelected = highlightColor === colorId;
            const swatch = resolveGridSwatchColor(
              colorId,
              basemapMode,
              autoContrast
            );
            const colorName = t(`grid.colors.${colorId}`);
            return (
              <button
                key={colorId}
                type="button"
                onClick={() => setHighlightColor(colorId)}
                aria-pressed={isSelected}
                aria-label={colorName}
                title={hint(`grid.tooltips.color_${colorId}`)}
                className={`min-h-[44px] rounded-[6px] border flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] ${
                  isSelected
                    ? 'bg-[var(--surface-elevated)] border-[var(--accent-primary)] ring-1 ring-[var(--accent-primary)]'
                    : 'bg-[var(--surface-primary)] border-[var(--border-subtle)] hover:border-[var(--border-hover)]'
                }`}
              >
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: swatch }}
                  className="w-6 h-6 rounded-[4px] border border-[var(--border-strong)] shrink-0"
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Grid Brightness / Opacity */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-[0.06em] text-[var(--text-muted)]">
          <span>{t('grid.brightnessLabel')}</span>
          {autoContrast && resolvedAppearance.effectiveBrightness !== brightness && (
            <span className="tabular-nums text-[var(--text-secondary)]">
              {brightness}% → {resolvedAppearance.effectiveBrightness}%
            </span>
          )}
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {BRIGHTNESS_LEVELS.map((level) => {
            const isSelected = brightness === level;
            return (
              <button
                key={level}
                type="button"
                onClick={() => setBrightness(level)}
                aria-pressed={isSelected}
                title={hint('grid.tooltips.brightness')}
                className={`min-h-[44px] px-2 rounded-[6px] border font-mono tabular-nums text-xs flex items-center justify-center transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-medium'
                    : 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)]'
                }`}
              >
                {level}%
              </button>
            );
          })}
        </div>
      </div>

      {/* Navigation Instrument Slots (Stage 2 Ready Host) */}
      <div className="space-y-1.5 pt-1 border-t border-[var(--border-subtle)]">
        <div className="text-[10px] font-mono uppercase tracking-[0.06em] text-[var(--text-muted)]">
          {t('grid.instrumentsLabel')}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {INSTRUMENT_SLOTS.map(({ id, Icon }) => {
            const active = instrumentSlots[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => toggleInstrumentSlot(id)}
                aria-pressed={active}
                title={hint(`grid.tooltips.instrument_${id}`)}
                className={`min-h-[44px] px-2.5 rounded-[6px] border font-mono text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-medium'
                    : 'bg-[var(--surface-inset)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{t(`grid.instruments.${id}`)}</span>
              </button>
            );
          })}
        </div>
      </div>
    </PanelFrame>
  );

  return createPortal(panel, targetHost);
}
