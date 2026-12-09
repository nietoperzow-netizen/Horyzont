'use client';

import React from 'react';

export type StatusNoticeTone = 'info' | 'warning' | 'danger' | 'success';

interface StatusNoticeProps {
  tone?: StatusNoticeTone;
  icon?: React.ReactNode;
  title?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

const TONE_STYLES: Record<StatusNoticeTone, string> = {
  info: 'border-[var(--border-subtle)] bg-[var(--surface-inset)] text-[var(--text-secondary)]',
  warning:
    'border-[var(--status-warning)]/40 bg-[var(--status-warning)]/10 text-[var(--status-warning)]',
  danger:
    'border-[var(--status-blocked)]/40 bg-[var(--status-blocked)]/10 text-[var(--status-blocked)]',
  success:
    'border-[var(--status-clear)]/40 bg-[var(--status-clear)]/10 text-[var(--status-clear)]',
};

export function StatusNotice({
  tone = 'info',
  icon,
  title,
  children,
  className = '',
}: StatusNoticeProps) {
  return (
    <div
      className={`rounded-[6px] border px-3 py-2 text-[11px] leading-relaxed flex items-start gap-2 ${TONE_STYLES[tone]} ${className}`}
    >
      {icon && <span className="shrink-0 mt-0.5">{icon}</span>}
      <div className="min-w-0 flex-1 space-y-0.5">
        {title && <div className="font-semibold">{title}</div>}
        <div>{children}</div>
      </div>
    </div>
  );
}
