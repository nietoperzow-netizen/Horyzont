'use client';

import React, { useMemo } from 'react';
import { Crosshair, Eye, Trash2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useAppStore } from '@/lib/store/appStore';
import { computeEffectiveObserverHeightM } from '@/lib/visibility/visibilityEngine';
import { useVisibilityStore } from './useVisibilityStore';

export function VisibilityModule() {
  const { t } = useI18n();
  const storeObjects = useAppStore((s) => s.objects);
  const objects = useMemo(
    () => storeObjects.filter((o) => o.status !== 'inactive'),
    [storeObjects]
  );

  const config = useVisibilityStore((s) => s.config);
  const observerGroundElevationM = useVisibilityStore((s) => s.observerGroundElevationM);
  const viewshedResult = useVisibilityStore((s) => s.viewshedResult);
  const isComputing = useVisibilityStore((s) => s.isComputing);
  const progressPercent = useVisibilityStore((s) => s.progressPercent);
  const updateConfig = useVisibilityStore((s) => s.updateConfig);
  const setObserverPoint = useVisibilityStore((s) => s.setObserverPoint);
  const computeViewshed = useVisibilityStore((s) => s.computeViewshed);
  const clearViewshed = useVisibilityStore((s) => s.clearViewshed);

  const effectiveEyeM = computeEffectiveObserverHeightM(
    observerGroundElevationM,
    config.observerHumanHeightM,
    config.postureOffsetM
  );
  const aboveGroundM = Math.max(
    0.2,
    config.observerHumanHeightM + config.postureOffsetM
  );

  const handleSelectObserverObject = (objectId: string) => {
    if (!objectId) {
      updateConfig({ observerObjectId: null });
      return;
    }
    const found = objects.find((o) => o.id === objectId);
    if (found) {
      setObserverPoint(
        found.lat,
        found.lon,
        found.groundElevationM,
        found.id,
        found.heightOffsetM
      );
    }
  };

  const handleRequestPickObserver = () => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('horizon:request-pick-mode', {
          detail: { mode: 'pick_observer' },
        })
      );
    }
  };

  return (
    <div className="space-y-4">
      {/* Header row with Pick Observer action */}
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
          {t('visibility.viewshedGroupTitle')}
        </span>
        <button
          type="button"
          onClick={handleRequestPickObserver}
          className="min-h-[36px] md:min-h-0 flex items-center gap-1 font-mono text-[11px] text-[var(--text-primary)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Crosshair className="w-3.5 h-3.5" />
          <span>{t('map.pickObserverBtn')}</span>
        </button>
      </div>

      {/* Observer Source & Coordinates */}
      <div className="p-3.5 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] space-y-2.5">
        <label className="block space-y-1">
          <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
            {t('visibility.observerSource')}
          </span>
          <select
            value={config.observerObjectId ?? ''}
            onChange={(e) => handleSelectObserverObject(e.target.value)}
            className="w-full bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
          >
            <option value="">{t('visibility.customPoint')}</option>
            {objects.map((obj) => (
              <option key={obj.id} value={obj.id}>
                {obj.name} ({obj.groundElevationM} m)
              </option>
            ))}
          </select>
        </label>

        <div className="flex items-center justify-between text-xs pt-2 border-t border-[var(--border-subtle)]">
          <span className="text-[var(--text-muted)]">
            {t('visibility.observerCoords')}
          </span>
          <span className="font-mono tabular-nums text-[var(--text-primary)]">
            {config.observerLat.toFixed(5)}, {config.observerLon.toFixed(5)} ·{' '}
            {observerGroundElevationM.toFixed(1)} m
          </span>
        </div>
      </div>

      {/* Human Height & Posture Offset */}
      <div className="p-3.5 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-xs text-[var(--text-muted)] block">
              {t('visibility.humanHeight')}
            </span>
            <input
              type="number"
              step="0.05"
              min="0.5"
              max="3.0"
              value={config.observerHumanHeightM}
              onChange={(e) =>
                updateConfig({
                  observerHumanHeightM: Math.max(0.5, Number(e.target.value) || 1.75),
                })
              }
              className="w-full bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </label>

          <label className="space-y-1">
            <span className="text-xs text-[var(--text-muted)] block">
              {t('visibility.postureOffset')}
            </span>
            <input
              type="number"
              step="0.1"
              min="-1.6"
              max="80"
              value={config.postureOffsetM}
              onChange={(e) =>
                updateConfig({ postureOffsetM: Number(e.target.value) || 0 })
              }
              className="w-full bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </label>
        </div>

        {/* Posture Quick Presets */}
        <div className="grid grid-cols-2 gap-1.5">
          {[
            { label: t('visibility.postureLying'), offset: -1.4 },
            { label: t('visibility.postureKneeling'), offset: -0.7 },
            { label: t('visibility.postureStanding'), offset: 0 },
            { label: t('visibility.postureTower'), offset: 4.0 },
          ].map((preset) => {
            const isSelected = Math.abs(config.postureOffsetM - preset.offset) < 0.05;
            return (
              <button
                key={preset.offset}
                type="button"
                onClick={() => updateConfig({ postureOffsetM: preset.offset })}
                className={`min-h-[38px] md:min-h-0 px-2.5 py-1.5 rounded-[6px] border text-[11px] font-mono tabular-nums transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                    : 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between text-xs pt-2 border-t border-[var(--border-subtle)]">
          <span className="text-[var(--text-muted)]">
            {t('visibility.effectiveEyeHeight')}
          </span>
          <span className="font-mono tabular-nums text-[var(--status-clear)] font-medium">
            +{aboveGroundM.toFixed(2)} m ({effectiveEyeM.toFixed(1)} m n.p.m.)
          </span>
        </div>
      </div>

      {/* Radius, Target Height & Sector */}
      <div className="p-3.5 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-xs text-[var(--text-muted)] block">
              {t('visibility.radiusKm')}
            </span>
            <input
              type="number"
              step="0.5"
              min="0.5"
              max="20"
              value={Number((config.radiusM / 1000).toFixed(1))}
              onChange={(e) =>
                updateConfig({
                  radiusM: Math.max(
                    500,
                    Math.min(20000, (Number(e.target.value) || 3) * 1000)
                  ),
                })
              }
              className="w-full bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </label>

          <label className="space-y-1">
            <span className="text-xs text-[var(--text-muted)] block">
              {t('visibility.targetHeight')}
            </span>
            <input
              type="number"
              step="0.5"
              min="0"
              max="50"
              value={config.targetHeightM}
              onChange={(e) =>
                updateConfig({
                  targetHeightM: Math.max(0, Number(e.target.value) || 0),
                })
              }
              className="w-full bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </label>
        </div>

        {/* Sector Mode Toggle */}
        <div className="space-y-1.5">
          <span className="text-xs text-[var(--text-muted)] block">
            {t('visibility.sectorMode')}
          </span>
          <div className="grid grid-cols-2 gap-1 p-1 bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px]">
            <button
              type="button"
              onClick={() => updateConfig({ sectorAngleDeg: 360 })}
              className={`py-1 text-xs font-mono rounded-[4px] transition-colors cursor-pointer ${
                config.sectorAngleDeg >= 360
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-medium'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t('visibility.full360')}
            </button>
            <button
              type="button"
              onClick={() =>
                updateConfig({
                  sectorAngleDeg:
                    config.sectorAngleDeg >= 360 ? 90 : config.sectorAngleDeg,
                })
              }
              className={`py-1 text-xs font-mono rounded-[4px] transition-colors cursor-pointer ${
                config.sectorAngleDeg < 360
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-medium'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t('visibility.directionalSector')}
            </button>
          </div>
        </div>

        {config.sectorAngleDeg < 360 && (
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-xs text-[var(--text-muted)] block">
                {t('visibility.azimuthDeg')}
              </span>
              <input
                type="number"
                min="0"
                max="359"
                value={config.azimuthDeg}
                onChange={(e) =>
                  updateConfig({
                    azimuthDeg: (((Number(e.target.value) || 0) % 360) + 360) % 360,
                  })
                }
                className="w-full bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs text-[var(--text-muted)] block">
                {t('visibility.sectorAngleDeg')}
              </span>
              <input
                type="number"
                min="15"
                max="350"
                value={config.sectorAngleDeg}
                onChange={(e) =>
                  updateConfig({
                    sectorAngleDeg: Math.max(
                      15,
                      Math.min(350, Number(e.target.value) || 90)
                    ),
                  })
                }
                className="w-full bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
              />
            </label>
          </div>
        )}

        <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={config.earthCurvature}
            onChange={(e) => updateConfig({ earthCurvature: e.target.checked })}
            className="rounded-[3px] border-[var(--border-hover)] bg-[var(--surface-primary)] accent-[var(--accent-primary)]"
          />
          <span>{t('visibility.earthCurvature')}</span>
        </label>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => void computeViewshed()}
          disabled={isComputing}
          className="min-h-[44px] md:min-h-[38px] flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-55 text-[var(--accent-primary-fg)] text-xs font-normal transition-colors cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>
            {isComputing
              ? `${t('visibility.computing')} ${progressPercent}%`
              : t('visibility.computeViewshed')}
          </span>
        </button>

        <button
          type="button"
          onClick={clearViewshed}
          title={t('visibility.clearViewshed')}
          aria-label={t('visibility.clearViewshed')}
          className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-[38px] px-3 py-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs transition-colors cursor-pointer flex items-center justify-center"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {viewshedResult && (
        <div className="p-3.5 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] grid grid-cols-3 gap-2 text-xs">
          <div>
            <span className="text-[11px] text-[var(--text-muted)] block">
              {t('visibility.resultArea')}
            </span>
            <span className="font-mono tabular-nums font-medium text-[var(--status-clear)]">
              {viewshedResult.visibleAreaPercent}%
            </span>
          </div>
          <div>
            <span className="text-[11px] text-[var(--text-muted)] block">
              {t('visibility.resultDuration')}
            </span>
            <span className="font-mono tabular-nums font-medium text-[var(--text-primary)]">
              {viewshedResult.durationMs} ms
            </span>
          </div>
          <div>
            <span className="text-[11px] text-[var(--text-muted)] block">
              {t('visibility.resultRayCount')}
            </span>
            <span className="font-mono tabular-nums font-medium text-[var(--text-primary)]">
              {viewshedResult.rays.length}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
