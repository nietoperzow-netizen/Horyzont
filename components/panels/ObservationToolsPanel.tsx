'use client';

import React from 'react';
import { useI18n } from '@/lib/i18n';
import { useAppStore } from '@/lib/store/appStore';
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
  const disabledModules = useAppStore((s) => s.disabledModules);
  const visibilityEnabled = !disabledModules.includes('visibility');
  const losEnabled = !disabledModules.includes('los');

  if (!visibilityEnabled && !losEnabled) return null;

  return (
    <PanelFrame
      panelId="visibility"
      title={visibilityEnabled ? t('visibility.sectionTitle') : t('los.sectionTitle')}
    >
      <div className="space-y-5">
        {visibilityEnabled && (
          <ErrorBoundary moduleId="visibility">
            <VisibilityModule />
          </ErrorBoundary>
        )}

        {losEnabled && (
          <div
            className={
              visibilityEnabled ? 'border-t border-[var(--border-subtle)] pt-4' : ''
            }
            aria-label={t('los.sectionTitle')}
          >
            <ErrorBoundary moduleId="los">
              <LosControlsView />
            </ErrorBoundary>
          </div>
        )}
      </div>
    </PanelFrame>
  );
}
