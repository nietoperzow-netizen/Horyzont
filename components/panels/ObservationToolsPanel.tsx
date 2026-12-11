'use client';

import React from 'react';
import { useI18n } from '@/lib/i18n';
import { LosControlsView } from '@/modules/los';
import { VisibilityModule } from '@/modules/visibility';
import { ErrorBoundary } from '@/ui/ErrorBoundary';
import { PanelFrame } from './PanelFrame';

/**
 * Unified sidebar observation container hosting independent Visibility (Viewshed)
 * and Line-of-Sight (LoS) modules behind isolated ErrorBoundaries.
 */
export function ObservationToolsPanel() {
  const { t } = useI18n();

  return (
    <PanelFrame panelId="visibility" title={t('visibility.sectionTitle')}>
      <div className="space-y-5">
        <ErrorBoundary moduleId="visibility">
          <VisibilityModule />
        </ErrorBoundary>

        <div
          className="border-t border-[var(--border-subtle)] pt-4"
          aria-label={t('los.sectionTitle')}
        >
          <ErrorBoundary moduleId="los">
            <LosControlsView />
          </ErrorBoundary>
        </div>
      </div>
    </PanelFrame>
  );
}
