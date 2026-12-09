'use client';

import React from 'react';
import { X } from 'lucide-react';

interface IconCloseButtonProps {
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  label: string;
  size?: 'sm' | 'md';
  className?: string;
}

export function IconCloseButton({
  onClick,
  label,
  size = 'md',
  className = '',
}: IconCloseButtonProps) {
  const desktopSize =
    size === 'sm' ? 'md:w-7 md:h-7' : 'md:w-8 md:h-8';
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`inline-flex items-center justify-center shrink-0 min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 ${desktopSize} rounded-[6px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] active:bg-[var(--surface-hover)] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] ${className}`}
    >
      <X className="w-4 h-4" />
    </button>
  );
}
