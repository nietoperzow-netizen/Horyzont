'use client';

import React, { useMemo } from 'react';
import {
  APP_BRAND,
  getBrandFullName,
  getBrandShortName,
} from '@/lib/config/appBrand';
import { useI18n } from '@/lib/i18n';
import { APP_VERSION, VERSION_HISTORY } from '@/lib/version';

interface AppColophonFooterProps {
  unbordered?: boolean;
  className?: string;
}

export function AppColophonFooter({
  unbordered = false,
  className = '',
}: AppColophonFooterProps) {
  const { locale } = useI18n();

  const releaseMonthYear = useMemo(() => {
    const rawDate = VERSION_HISTORY[0]?.date ?? '2026-12-15';
    const [yearPart, monthPart] = rawDate.split('-');
    const yearNum = Number(yearPart);
    const monthNum = Number(monthPart);
    if (!Number.isFinite(yearNum) || !Number.isFinite(monthNum)) {
      return rawDate;
    }
    const utcDate = new Date(Date.UTC(yearNum, Math.max(0, monthNum - 1), 1));
    return new Intl.DateTimeFormat(locale === 'pl' ? 'pl-PL' : 'en-US', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(utcDate);
  }, [locale]);

  return (
    <footer
      className={`flex flex-col gap-0.5 text-[var(--text-muted)] ${
        unbordered ? '' : 'pt-2.5 border-t border-[var(--border-subtle)]'
      } ${className}`.trim()}
    >
      <div
        className="text-[11px] font-mono tabular-nums text-[var(--text-secondary)] truncate"
        title={getBrandFullName(locale)}
      >
        {getBrandShortName(locale)} · v{APP_VERSION} · {releaseMonthYear}
      </div>
      <div className="text-[10px] font-mono text-[var(--text-muted)] truncate">
        © {APP_BRAND.author}
      </div>
    </footer>
  );
}
