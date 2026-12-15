'use client';

import React from 'react';
import { Compass, Ruler } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useGridStore } from './gridStore';

/**
 * Permanent on-map dock host reserved for navigation & aiming instruments
 * (Compass, Protractor / Scale). Renders cleanly clear of top-right zoom controls
 * only when at least one instrument slot is toggled active.
 */
export function GridInstrumentsDock() {
  const { t } = useI18n();
  const compassActive = useGridStore((s) => s.instrumentSlots.compass);
  const protractorActive = useGridStore((s) => s.instrumentSlots.protractor);

  if (!compassActive && !protractorActive) {
    return null;
  }

  return (
    <div
      data-slot-id="grid_instruments_dock"
      className="pointer-events-none absolute top-3 right-14 z-[18] flex items-center gap-1.5 max-w-[calc(100%-7rem)]"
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
