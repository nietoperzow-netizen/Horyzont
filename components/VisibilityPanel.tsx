'use client';

import React from 'react';
import { Eye, Trash2, Crosshair } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { computeEffectiveObserverHeightM } from '@/lib/visibility/visibilityEngine';
import type { MapObject, ViewshedResult, VisibilityConfig } from '@/lib/types/domain';
import { PanelFrame } from './panels/PanelFrame';

interface VisibilityPanelProps {
  config: VisibilityConfig;
  objects: MapObject[];
  observerGroundElevationM: number;
  viewshedResult: ViewshedResult | null;
  isComputing: boolean;
  progressPercent: number;
  onChangeConfig: (patch: Partial<VisibilityConfig>) => void;
  onComputeViewshed: () => void;
  onClearAnalysis: () => void;
  onStartPickObserver: () => void;
}

export function VisibilityPanel({
  config,
  objects,
  observerGroundElevationM,
  viewshedResult,
  isComputing,
  progressPercent,
  onChangeConfig,
  onComputeViewshed,
  onClearAnalysis,
  onStartPickObserver,
}: VisibilityPanelProps) {
  const { t } = useI18n();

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
      onChangeConfig({ observerObjectId: null });
      return;
    }
    const found = objects.find((o) => o.id === objectId);
    if (found) {
      onChangeConfig({
        observerObjectId: found.id,
        observerLat: found.lat,
        observerLon: found.lon,
        postureOffsetM: found.heightOffsetM,
      });
    }
  };

  return (
    <PanelFrame
      panelId="visibility"
      title={t('visibility.sectionTitle')}
      headerRight={
        <button
          type="button"
          onClick={onStartPickObserver}
          className="flex items-center gap-1 font-mono text-[11px] text-[var(--text-primary)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Crosshair className="w-3.5 h-3.5" />
          <span>{t('map.pickObserverBtn')}</span>
        </button>
      }
    >
      <div className="space-y-4">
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
                  onChangeConfig({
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
                  onChangeConfig({ postureOffsetM: Number(e.target.value) || 0 })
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
                  onClick={() => onChangeConfig({ postureOffsetM: preset.offset })}
                  className={`px-2.5 py-1.5 rounded-[6px] border text-[11px] font-mono tabular-nums transition-colors cursor-pointer ${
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
                  onChangeConfig({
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
                  onChangeConfig({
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
                onClick={() => onChangeConfig({ sectorAngleDeg: 360 })}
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
                  onChangeConfig({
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
                    onChangeConfig({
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
                    onChangeConfig({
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
              onChange={(e) => onChangeConfig({ earthCurvature: e.target.checked })}
              className="rounded-[3px] border-[var(--border-hover)] bg-[var(--surface-primary)] accent-[var(--accent-primary)]"
            />
            <span>{t('visibility.earthCurvature')}</span>
          </label>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onComputeViewshed}
            disabled={isComputing}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-55 text-[var(--accent-primary-fg)] text-xs font-normal transition-colors cursor-pointer"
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
            onClick={onClearAnalysis}
            title={t('visibility.clearAnalysis')}
            className="px-3 py-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs transition-colors cursor-pointer"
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
    </PanelFrame>
  );
}
