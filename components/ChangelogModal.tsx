'use client';

import React from 'react';
import { getBrandShortName } from '@/lib/config/appBrand';
import { useI18n } from '@/lib/i18n';
import { APP_VERSION } from '@/lib/version';
import { VERSION_HISTORY } from '@/lib/versionHistory';
import { ModalDialog } from '@/ui/ModalDialog';

interface ChangelogModalProps {
  open: boolean;
  onClose: () => void;
}

export function ChangelogModal({ open, onClose }: ChangelogModalProps) {
  const { locale, t } = useI18n();

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      maxWidthClass="max-w-lg"
      title={
        <>
          {getBrandShortName(locale)} · {t('app.changelogTitle')}
        </>
      }
      subtitle={
        <span className="font-mono tabular-nums">
          {t('app.versionLabel')}: v{APP_VERSION}
        </span>
      }
      closeLabel={t('app.closeLabel')}
      bodyClassName="p-5 space-y-4 overflow-y-auto flex-1 min-h-0"
    >
      {(VERSION_HISTORY || []).map((entry) => (
        <div
          key={entry.version}
          className="pb-4 border-b border-[var(--border-subtle)] last:border-b-0 last:pb-0"
        >
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-mono font-medium tabular-nums text-[var(--text-primary)]">
              v{entry.version}
            </span>
            <span className="font-mono tabular-nums text-[var(--text-subtle)]">
              {entry.date}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            {locale === 'pl' ? entry.summaryPl : entry.summaryEn}
          </p>
        </div>
      ))}
    </ModalDialog>
  );
}
