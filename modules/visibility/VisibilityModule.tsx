'use client';

import React, { useMemo } from 'react';
import { Crosshair, Eye, MapPin, Trash2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useAppStore } from '@/lib/store/appStore';
import { computeEffectiveObserverHeightM } from '@/lib/visibility/visibilityEngine';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { useVisibilityStore } from './useVisibilityStore';

export function VisibilityModule() {
  const { t } = useI18n();
  const storeObjects = useAppStore((s) => s.objects);
  const devicePosition = useAppStore((s) => s.devicePosition);
  const analysisOriginMode = useAppStore((s) => s.mapContext.analysisOriginMode);
  const virtualObserver = useAppStore((s) => s.mapContext.virtualObserver);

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
  const setAnalysisOriginMode = useVisibilityStore((s) => s.setAnalysisOriginMode);
  const setVirtualObserverPoint = useVisibilityStore((s) => s.setVirtualObserverPoint);
  const computeViewshed = useVisibilityStore((s) => s.computeViewshed);
  const clearViewshed = useVisibilityStore((s) => s.clearViewshed);

  const isVirtualMode = analysisOriginMode === 'virtual';
  const isGpsLocked = devicePosition?.source === 'device_gps';
  const activeLat = isVirtualMode ? virtualObserver.lat : config.observerLat;
  const activeLon = isVirtualMode ? virtualObserver.lon : config.observerLon;
  const activeElevM = isVirtualMode
    ? virtualObserver.groundElevationM
    : observerGroundElevationM;
  const activeObjectId = isVirtualMode
    ? virtualObserver.observerObjectId
    : config.observerObjectId;

  const effectiveEyeM = computeEffectiveObserverHeightM(
    activeElevM,
    config.observerHumanHeightM,
    config.postureOffsetM
  );
  const aboveGroundM = Math.max(
    0.2,
    config.observerHumanHeightM + config.postureOffsetM
  );

  const handleSelectObserverObject = (objectId: string) => {
    if (isVirtualMode) {
      if (!objectId) {
        setVirtualObserverPoint(
          virtualObserver.lat,
          virtualObserver.lon,
          virtualObserver.groundElevationM,
          null
        );
        return;
      }
      const found = objects.find((o) => o.id === objectId);
      if (found) {
        setVirtualObserverPoint(
          found.lat,
          found.lon,
          found.groundElevationM,
          found.id,
          found.heightOffsetM
        );
      }
      return;
    }

    if (isGpsLocked) return;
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
          detail: {
            mode: isVirtualMode ? 'pick_virtual_observer' : 'pick_observer',
          },
        })
      );
    }
  };

  return (
    <div className="space-y-4">
      {/* Header row with Pick Observer / Virtual Observer action */}
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
          {t('visibility.viewshedGroupTitle')}
        </span>
        {isVirtualMode ? (
          <button
            type="button"
            onClick={handleRequestPickObserver}
            className="min-h-[44px] md:min-h-0 flex items-center gap-1 font-mono text-[11px] text-[var(--status-warning)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>{t('visibility.pickVirtualBtn')}</span>
          </button>
        ) : isGpsLocked ? (
          <span className="font-mono text-[11px] text-[var(--status-clear)] whitespace-nowrap shrink-0">
            GPS · ±{Math.round(devicePosition.accuracyM ?? 0)} m
          </span>
        ) : (
          <button
            type="button"
            onClick={handleRequestPickObserver}
            className="min-h-[44px] md:min-h-0 flex items-center gap-1 font-mono text-[11px] text-[var(--text-primary)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span>{t('map.pickObserverBtn')}</span>
          </button>
        )}
      </div>

      {/* Analysis Origin Switch (Real Observer vs Virtual Observer) & Coordinates */}
      <div className="p-3.5 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] space-y-2.5">
        <div className="space-y-1.5">
          <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-muted)] block">
            {t('visibility.analysisOriginLabel')}
          </span>
          <SegmentedControl
            size="sm"
            ariaLabel={t('visibility.analysisOriginLabel')}
            value={analysisOriginMode}
            onChange={(val) =>
              setAnalysisOriginMode(val as 'observer' | 'virtual')
            }
            className="w-full grid grid-cols-2"
            options={[
              {
                value: 'observer',
                label: t('visibility.originObserverShort'),
              },
              {
                value: 'virtual',
                label: t('visibility.originVirtualShort'),
              },
            ]}
          />
        </div>

        <label className="block space-y-1">
          <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
            {t('visibility.observerSource')}
          </span>
          <select
            value={activeObjectId ?? ''}
            disabled={!isVirtualMode && isGpsLocked}
            onChange={(e) => handleSelectObserverObject(e.target.value)}
            className="w-full min-h-[44px] md:min-h-[34px] bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)] disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <option value="">
              {!isVirtualMode && isGpsLocked
                ? t('visibility.gpsDeviceSourceOption')
                : t('visibility.customPoint')}
            </option>
            {objects.map((obj) => (
              <option key={obj.id} value={obj.id}>
                {obj.name} ({obj.groundElevationM} m)
              </option>
            ))}
          </select>
        </label>

        {isVirtualMode ? (
          <p className="text-[11px] text-[var(--status-warning)] leading-snug">
            {t('visibility.virtualModeNotice')}
          </p>
        ) : isGpsLocked ? (
          <p className="text-[11px] text-[var(--text-muted)] leading-snug">
            {t('visibility.observerLockedToGpsNotice')}
          </p>
        ) : null}

        <div className="flex items-center justify-between text-xs pt-2 border-t border-[var(--border-subtle)]">
          <span className="text-[var(--text-muted)]">
            {isVirtualMode
              ? t('visibility.virtualObserverCoords')
              : t('visibility.observerCoords')}
          </span>
          <span className="font-mono tabular-nums text-[var(--text-primary)]">
            {activeLat.toFixed(5)}, {activeLon.toFixed(5)} ·{' '}
            {activeElevM.toFixed(1)} m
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
                className={`min-h-[44px] md:min-h-[34px] px-2.5 py-1.5 rounded-[6px] border text-[11px] font-mono tabular-nums transition-colors cursor-pointer ${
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
            +{aboveGroundM.toFixed(2)} m ({effectiveEyeM.toFixed(1)} {t('map.elevationUnit')})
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
          <SegmentedControl<'full' | 'directional'>
            fullWidth
            size="sm"
            ariaLabel={t('visibility.sectorMode')}
            value={config.sectorAngleDeg >= 360 ? 'full' : 'directional'}
            onChange={(mode) =>
              updateConfig({
                sectorAngleDeg:
                  mode === 'full'
                    ? 360
                    : config.sectorAngleDeg >= 360
                      ? 90
                      : config.sectorAngleDeg,
              })
            }
            options={[
              {
                value: 'full',
                label: <span className="font-mono">{t('visibility.full360')}</span>,
              },
              {
                value: 'directional',
                label: (
                  <span className="font-mono">{t('visibility.directionalSector')}</span>
                ),
              },
            ]}
          />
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
