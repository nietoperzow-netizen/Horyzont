'use client';

import React, { useSyncExternalStore } from 'react';
import { Compass, Ruler } from 'lucide-react';
import {
  getUiLayoutServerSnapshot,
  getUiLayoutSnapshot,
  subscribeUiLayout,
} from '@/lib/adapters/uiLayoutStorage';
import { useI18n } from '@/lib/i18n';
import { useGridStore } from './gridStore';

/**
 * Permanent on-map dock host reserved for navigation & aiming instruments
 * (Compass, Protractor / Scale). Renders side by side in the bottom-right corner,
 * automatically clearing the bottom-right map attribution box when visible and
 * sitting flush at bottom-3 when map attribution is hidden in Options.
 */
export function GridInstrumentsDock() {
  const { t } = useI18n();
  const compassActive = useGridStore((s) => s.instrumentSlots.compass);
  const protractorActive = useGridStore((s) => s.instrumentSlots.protractor);
  const uiLayout = useSyncExternalStore(
    subscribeUiLayout,
    getUiLayoutSnapshot,
    getUiLayoutServerSnapshot
  );

  if (!compassActive && !protractorActive) {
    return null;
  }

  const bottomOffsetClass = uiLayout.showMapAttribution
    ? 'bottom-10'
    : 'bottom-3';

  return (
    <div
      data-slot-id="grid_instruments_dock"
      className={`pointer-events-none absolute ${bottomOffsetClass} right-3 z-20 flex flex-wrap justify-end items-center gap-1.5 max-w-[calc(100%-24px)]`}
    >
      {compassActive && (
        <div
          className="pointer-events-auto flex items-center gap-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/92 backdrop-blur-md px-2.5 py-1.5 text-[11px] font-mono text-[var(--text-secondary)] shadow-[var(--ring-card)]"
          aria-label={t('grid.instruments.compass')}
        >
          <Compass className="w-3.5 h-3.5 text-[var(--text-primary)] shrink-0" />
          <span>{t('grid.instruments.compass')}</span>
          <span className="text-[10px] text-[var(--text-muted)]">·</span>
          <span className="text-[10px] text-[var(--text-muted)]">
            {t('grid.stage2Short')}
          </span>
        </div>
      )}

      {protractorActive && (
        <div
          className="pointer-events-auto flex items-center gap-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/92 backdrop-blur-md px-2.5 py-1.5 text-[11px] font-mono text-[var(--text-secondary)] shadow-[var(--ring-card)]"
          aria-label={t('grid.instruments.protractor')}
        >
          <Ruler className="w-3.5 h-3.5 text-[var(--text-primary)] shrink-0" />
          <span>{t('grid.instruments.protractor')}</span>
          <span className="text-[10px] text-[var(--text-muted)]">·</span>
          <span className="text-[10px] text-[var(--text-muted)]">
            {t('grid.stage2Short')}
          </span>
        </div>
      )}
    </div>
  );
}
