'use client';

import React, { useState } from 'react';
import { Settings } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { ModalDialog } from '@/ui/ModalDialog';
import { AppColophonFooter } from './AppColophonFooter';
import {
  OPTIONS_TABS,
  OptionsCategoryContent,
  type OptionsTabId,
} from './OptionsCategoryContent';

interface OptionsModalProps {
  open: boolean;
  onClose: () => void;
}

export function OptionsModal({ open, onClose }: OptionsModalProps) {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<OptionsTabId>('plugins');

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      maxWidthClass="max-w-[380px]"
      icon={<Settings className="w-4 h-4" />}
      title={t('options.title')}
      closeLabel={t('app.closeLabel')}
      bodyClassName="p-4 space-y-3 overflow-y-auto flex-1 min-h-0"
    >
      <div
        role="tablist"
        aria-label={t('options.title')}
        className="flex w-full items-center gap-0.5 p-0.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)]"
      >
        {OPTIONS_TABS.map((tab) => {
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 min-h-[44px] md:min-h-[30px] px-2.5 rounded-[4px] text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] ${
                selected
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-semibold'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
              }`}
            >
              {t(tab.labelKey)}
            </button>
          );
        })}
      </div>

      <OptionsCategoryContent activeTab={activeTab} />

      <AppColophonFooter />
    </ModalDialog>
  );
}
