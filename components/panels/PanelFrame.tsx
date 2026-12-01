'use client';

import React from 'react';

interface PanelFrameProps {
  panelId: string;
  title?: string;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  scrollable?: boolean;
}

/**
 * Standalone, position-agnostic panel container with monochromatic surface tokens.
 * Can be mounted inside a left/right rail, bottom tray, or overlay without layout coupling.
 */
export function PanelFrame({
  panelId,
  title,
  headerRight,
  children,
  className = '',
  bodyClassName = '',
  scrollable = true,
}: PanelFrameProps) {
  return (
    <section
      data-panel-id={panelId}
      className={`relative flex flex-col min-h-0 h-full bg-[var(--surface-primary)] text-[var(--text-primary)] ${className}`}
    >
      {title && (
        <header className="shrink-0 px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex items-center justify-between gap-3">
          <h2 className="font-[family-name:var(--font-display)] text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--text-primary)] truncate">
            {title}
          </h2>
          {headerRight && <div className="shrink-0">{headerRight}</div>}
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
