'use client';

import React from 'react';

export interface SegmentedOption<T extends string> {
  value: T;
  label: React.ReactNode;
  icon?: React.ReactNode;
  title?: string;
  disabled?: boolean;
}

interface SegmentedControlProps<T extends string> {
  options: Array<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  fullWidth?: boolean;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
  ariaLabel?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  fullWidth = false,
  size = 'md',
  className = '',
  ariaLabel,
}: SegmentedControlProps<T>) {
  const buttonSizeClass =
    size === 'xs'
      ? 'h-full px-2 text-[10px]'
      : size === 'sm'
        ? 'min-h-[44px] md:min-h-[28px] px-2 text-[10px]'
        : 'min-h-[44px] md:min-h-[32px] px-2.5 text-[11px]';

  const containerSizeClass = size === 'xs' ? 'h-[44px] md:h-8' : '';

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`${
        fullWidth ? 'flex w-full' : 'inline-flex'
      } ${containerSizeClass} items-center gap-0.5 p-0.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] ${className}`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            disabled={opt.disabled}
            title={opt.title}
            onClick={() => onChange(opt.value)}
            aria-pressed={active}
            className={`${
              fullWidth ? 'flex-1' : ''
            } inline-flex items-center justify-center gap-1.5 ${buttonSizeClass} rounded-[4px] font-medium transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
              active
                ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-semibold'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
            }`}
          >
            {opt.icon}
            <span className="truncate">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
