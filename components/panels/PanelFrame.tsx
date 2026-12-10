'use client';

import React from 'react';
import { IconCloseButton } from '@/ui/IconCloseButton';

interface PanelFrameProps {
  panelId: string;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  headerIcon?: React.ReactNode;
  headerRight?: React.ReactNode;
  onClose?: () => void;
  closeLabel?: string;
  variant?: 'docked' | 'floating';
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  scrollable?: boolean;
}

/**
 * Standalone, position-agnostic panel container with monochromatic surface tokens.
 * Can be mounted inside a left/right rail, bottom tray, or floating overlay without layout coupling.
 */
export function PanelFrame({
  panelId,
  title,
  subtitle,
  headerIcon,
  headerRight,
  onClose,
  closeLabel = 'Close',
  variant = 'docked',
  children,
  className = '',
  bodyClassName = '',
  scrollable = true,
}: PanelFrameProps) {
  const containerSurface =
    variant === 'floating'
      ? 'rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/95 backdrop-blur-md shadow-[var(--shadow-popover)] overflow-hidden'
      : 'h-full bg-[var(--surface-primary)]';

  const headerPadding = variant === 'floating' ? 'px-3.5 py-2.5' : 'px-4 py-2.5';

  return (
    <section
      data-panel-id={panelId}
      className={`${
        variant === 'floating' ? '' : 'relative'
      } flex flex-col min-h-0 text-[var(--text-primary)] ${containerSurface} ${className}`}
    >
      {title && (
        <header
          className={`shrink-0 ${headerPadding} border-b border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex items-center justify-between gap-2.5`}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {headerIcon && (
              <span className="shrink-0 text-[var(--text-primary)]">{headerIcon}</span>
            )}
            <div className="min-w-0 flex-1">
              <h2 className="font-[family-name:var(--font-display)] text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--text-primary)] truncate">
                {title}
              </h2>
              {subtitle && (
                <p className="text-[10px] text-[var(--text-muted)] truncate mt-0.5">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          {(headerRight || onClose) && (
            <div className="shrink-0 flex items-center gap-1">
              {headerRight}
              {onClose && (
                <IconCloseButton onClick={onClose} label={closeLabel} size="sm" />
              )}
            </div>
          )}
        </header>
      )}

      <div
        className={`flex-1 min-h-0 ${
          scrollable ? 'overflow-y-auto' : ''
        } ${bodyClassName || 'p-4'}`}
      >
        {children}
      </div>
    </section>
  );
}
