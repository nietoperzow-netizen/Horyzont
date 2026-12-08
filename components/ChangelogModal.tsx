'use client';

import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X } from 'lucide-react';
import { getBrandShortName } from '@/lib/config/appBrand';
import { useI18n } from '@/lib/i18n';
import { APP_VERSION, VERSION_HISTORY } from '@/lib/version';

interface ChangelogModalProps {
  open: boolean;
  onClose: () => void;
}

export function ChangelogModal({ open, onClose }: ChangelogModalProps) {
  const { locale, t } = useI18n();

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="fixed inset-0 z-50 bg-black/35 dark:bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: 4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-lg bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] overflow-hidden shadow-[var(--shadow-popover)]"
          >
            <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex items-center justify-between">
              <div>
                <h2 className="font-[family-name:var(--font-display)] text-xs font-medium uppercase tracking-[0.071em] text-[var(--text-primary)]">
                  {getBrandShortName(locale)} · {t('app.changelogTitle')}
                </h2>
                <p className="text-xs font-mono tabular-nums text-[var(--text-muted)] mt-0.5">
                  {t('app.versionLabel')}: v{APP_VERSION}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-[6px] border border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border-subtle)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
                aria-label={t('app.closeLabel')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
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
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
