'use client';

import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Crosshair,
  Mountain,
  Trash2,
} from 'lucide-react';
import { updateUiLayoutPreferences } from '@/lib/adapters/uiLayoutStorage';
import { useI18n } from '@/lib/i18n';
import { useAppStore } from '@/lib/store/appStore';
import { useLosStore } from './useLosStore';

export function LosControlsView() {
  const { t } = useI18n();
  const observer = useAppStore((s) => s.mapContext.observer);
  const losProfile = useLosStore((s) => s.losProfile);
  const isComputing = useLosStore((s) => s.isComputing);
  const clearLos = useLosStore((s) => s.clearLos);

  const handleRequestPickTarget = () => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('horizon:request-pick-mode', {
          detail: { mode: 'pick_target' },
        })
      );
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
          {t('los.sectionTitle')}
        </span>
        <span className="font-mono tabular-nums text-[11px] text-[var(--text-muted)]">
          {observer.lat.toFixed(4)}, {observer.lon.toFixed(4)}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleRequestPickTarget}
          disabled={isComputing}
          className="min-h-[44px] md:min-h-[38px] flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-[6px] bg-[var(--surface-primary)] border border-[var(--border-subtle)] hover:border-[var(--border-hover)] disabled:opacity-55 text-[var(--text-primary)] text-xs font-normal transition-colors cursor-pointer"
        >
          <Crosshair className="w-3.5 h-3.5 shrink-0" />
          <span>{t('map.pickTargetBtn')}</span>
        </button>

        <button
          type="button"
          onClick={() => updateUiLayoutPreferences({ losTrayOpen: true })}
          title={t('los.openProfileTray')}
          aria-label={t('los.openProfileTray')}
          className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-[38px] px-3 py-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs transition-colors cursor-pointer flex items-center justify-center"
        >
          <Mountain className="w-3.5 h-3.5" />
        </button>

        {losProfile && (
          <button
            type="button"
            onClick={clearLos}
            title={t('los.clearLos')}
            aria-label={t('los.clearLos')}
            className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-[38px] px-3 py-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs transition-colors cursor-pointer flex items-center justify-center"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {losProfile ? (
        <div className="p-3.5 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            {losProfile.isClear ? (
              <span className="flex items-center gap-1.5 text-[var(--status-clear)] font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{t('visibility.losClear')}</span>
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-[var(--status-blocked)] font-medium">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>{t('visibility.losBlocked')}</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--border-subtle)] font-mono tabular-nums">
            <div>
              <span className="text-[11px] text-[var(--text-muted)] block">
                {t('visibility.distance')}
              </span>
              <span className="text-[var(--text-primary)] font-medium">
                {(losProfile.distanceM / 1000).toFixed(2)} km
              </span>
            </div>
            <div>
              <span className="text-[11px] text-[var(--text-muted)] block">
                {t('visibility.azimuthDeg')}
              </span>
              <span className="text-[var(--text-primary)] font-medium">
                {losProfile.azimuthDeg.toFixed(1)}°
              </span>
            </div>
          </div>

          {!losProfile.isClear && losProfile.firstObstructionDistanceM !== null && (
            <div className="pt-1.5 border-t border-[var(--border-subtle)] font-mono tabular-nums text-[11px] text-[var(--status-blocked)]">
              {t('visibility.obstructionAt')}{' '}
              {(losProfile.firstObstructionDistanceM / 1000).toFixed(2)} km (+
              {losProfile.maxClearanceDeficitM.toFixed(1)} m)
            </div>
          )}
        </div>
      ) : (
        <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
          {t('visibility.profileEmpty')}
        </p>
      )}
    </div>
  );
}
