'use client';

import React from 'react';
import { IconCloseButton } from './IconCloseButton';

interface MapInspectorCardProps {
  badge?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  headerActions?: React.ReactNode;
  onClose?: () => void;
  closeLabel?: string;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  headerClassName?: string;
  bodyClassName?: string;
}

/**
 * Shared floating map inspector card shell used by POI details, drawing/layer object details,
 * and GPS tracker telemetry cards.
 */
export function MapInspectorCard({
  badge,
  title,
  subtitle,
  headerActions,
  onClose,
  closeLabel,
  children,
  footer,
  className = '',
  headerClassName = '',
  bodyClassName = '',
}: MapInspectorCardProps) {
  return (
    <div
      className={`rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/95 backdrop-blur-md shadow-[var(--shadow-popover)] overflow-hidden text-[var(--text-primary)] ${className}`}
    >
      <div
        className={`px-3 py-2 border-b border-[var(--border-subtle)] bg-[var(--canvas-bg)]/80 flex items-center justify-between gap-2 ${headerClassName}`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {badge && <div className="shrink-0 flex items-center">{badge}</div>}
          <div className="min-w-0 flex-1">
            <div className="text-[12px] font-semibold text-[var(--text-primary)] truncate">
              {title}
            </div>
            {subtitle && (
              <div className="text-[10px] font-mono tabular-nums text-[var(--text-muted)] truncate mt-0.5">
                {subtitle}
              </div>
            )}
          </div>
        </div>

        {(headerActions || onClose) && (
          <div className="flex items-center gap-1 shrink-0">
            {headerActions}
            {onClose && closeLabel && (
              <IconCloseButton onClick={onClose} label={closeLabel} size="sm" />
            )}
          </div>
        )}
      </div>

      {children && (
        <div className={bodyClassName || 'px-3 py-2 space-y-2'}>{children}</div>
      )}

      {footer && (
        <div className="px-3 py-2 border-t border-[var(--border-subtle)] bg-[var(--canvas-bg)]/60">
          {footer}
        </div>
      )}
    </div>
  );
}
