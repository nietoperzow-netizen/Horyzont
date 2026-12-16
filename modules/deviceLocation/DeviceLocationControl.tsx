'use client';

import React from 'react';
import { useI18n } from '@/lib/i18n';
import {
  toggleDeviceLocationEnabled,
  useDeviceLocationEnabled,
  useDeviceLocationStore,
  type DeviceGpsErrorReason,
  type DeviceGpsFix,
  type DeviceGpsStatus,
} from './deviceLocationStore';

interface DeviceLocationControlProps {
  variant: 'header' | 'mobileMenu';
  onAction?: () => void;
}

function getStatusSummary(
  status: DeviceGpsStatus,
  position: DeviceGpsFix | null,
  errorReason: DeviceGpsErrorReason,
  t: (key: string) => string
): string {
  if (status === 'off') return t('deviceLocation.statusOff');
  if (status === 'connecting') return t('deviceLocation.statusConnecting');
  if (status === 'error') {
    if (errorReason === 'permission_denied') return t('deviceLocation.errorPermission');
    if (errorReason === 'unsupported') return t('deviceLocation.errorUnsupported');
    if (errorReason === 'timeout') return t('deviceLocation.errorTimeout');
    return t('deviceLocation.errorUnavailable');
  }
  const acc = position ? `${Math.round(position.accuracyM)}` : '?';
  if (status === 'good') {
    return t('deviceLocation.statusGoodWithAccuracy').replace('{accuracy}', acc);
  }
  return t('deviceLocation.statusWeakWithAccuracy').replace('{accuracy}', acc);
}

export function DeviceLocationControl({
  variant,
  onAction,
}: DeviceLocationControlProps) {
  const { t } = useI18n();
  const enabled = useDeviceLocationEnabled();
  const status = useDeviceLocationStore((s) => s.status);
  const position = useDeviceLocationStore((s) => s.position);
  const errorReason = useDeviceLocationStore((s) => s.errorReason);

  const effectiveStatus: DeviceGpsStatus = enabled ? status : 'off';
  const summary = getStatusSummary(effectiveStatus, position, errorReason, t);
  const titleText = `${t('deviceLocation.pluginTitle')} · ${summary}`;

  const handleToggle = () => {
    toggleDeviceLocationEnabled();
    onAction?.();
  };

  if (variant === 'mobileMenu') {
    const toneClass =
      effectiveStatus === 'good'
        ? 'border-[var(--status-clear)]/50 bg-[var(--status-clear)]/10 text-[var(--status-clear)]'
        : effectiveStatus === 'connecting' || effectiveStatus === 'weak'
          ? 'border-[var(--status-warning)]/50 bg-[var(--status-warning)]/10 text-[var(--status-warning)]'
          : effectiveStatus === 'error'
            ? 'border-[var(--status-blocked)]/50 bg-[var(--status-blocked)]/10 text-[var(--status-blocked)]'
            : 'border-[var(--border-subtle)] bg-[var(--surface-inset)] text-[var(--text-primary)]';

    const badgeToneClass =
      effectiveStatus === 'good'
        ? 'border-[var(--status-clear)] text-[var(--status-clear)]'
        : effectiveStatus === 'connecting' || effectiveStatus === 'weak'
          ? 'border-[var(--status-warning)] text-[var(--status-warning)]'
          : effectiveStatus === 'error'
            ? 'border-[var(--status-blocked)] text-[var(--status-blocked)]'
            : 'border-[var(--border-subtle)] text-[var(--text-muted)]';

    return (
      <button
        type="button"
        onClick={handleToggle}
        aria-pressed={enabled}
        aria-label={titleText}
        className={`w-full min-h-[44px] px-3 py-2 rounded-[6px] border flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer hover:border-[var(--border-hover)] ${toneClass}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`px-1.5 py-0.5 rounded-[4px] border bg-[var(--surface-primary)] font-mono text-[11px] font-semibold uppercase tracking-[0.06em] shrink-0 ${badgeToneClass}`}
          >
            {t('deviceLocation.buttonLabel')}
          </span>
          <div className="min-w-0">
            <div className="text-xs font-medium text-[var(--text-primary)] truncate">
              {t('deviceLocation.pluginTitle')}
            </div>
            <div className="text-[10px] font-mono text-[var(--text-muted)] truncate">
              {summary}
            </div>
          </div>
        </div>
        <span className="font-mono text-[10px] uppercase shrink-0 text-[var(--text-secondary)]">
          {enabled ? t('overlays.stateOn') : t('overlays.stateOff')}
        </span>
      </button>
    );
  }

  const headerToneClass =
    effectiveStatus === 'good'
      ? 'bg-[var(--status-clear)]/14 border-[var(--status-clear)] text-[var(--status-clear)] hover:bg-[var(--status-clear)]/20'
      : effectiveStatus === 'connecting' || effectiveStatus === 'weak'
        ? 'bg-[var(--status-warning)]/14 border-[var(--status-warning)] text-[var(--status-warning)] hover:bg-[var(--status-warning)]/20'
        : effectiveStatus === 'error'
          ? 'bg-[var(--status-blocked)]/14 border-[var(--status-blocked)] text-[var(--status-blocked)] hover:bg-[var(--status-blocked)]/20'
          : 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] hover:bg-[var(--surface-hover)]';

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={enabled}
      aria-label={titleText}
      title={titleText}
      className={`min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:h-8 px-2.5 rounded-[6px] border font-mono text-[11px] font-semibold uppercase tracking-[0.06em] flex items-center justify-center transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] ${headerToneClass}`}
    >
      {t('deviceLocation.buttonLabel')}
    </button>
  );
}
