'use client';

import React, { useState } from 'react';
import { Download, PlusSquare, Share, Smartphone } from 'lucide-react';
import { usePWAInstall } from '@/hooks/usePWAInstall';
import { useI18n } from '@/lib/i18n';
import { ModalDialog } from '@/ui/ModalDialog';

interface PWAInstallButtonProps {
  variant?: 'card' | 'menuRow';
}

export function PWAInstallButton({ variant = 'card' }: PWAInstallButtonProps) {
  const { t } = useI18n();
  const { isInstalled, isIOS, hasNativePrompt, triggerInstall } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    if (hasNativePrompt) {
      const outcome = await triggerInstall();
      if (outcome === 'unavailable') {
        setGuideOpen(true);
      }
      return;
    }
    setGuideOpen(true);
  };

  const buttonLabel = isIOS
    ? t('pwa.installButtonIos')
    : t('pwa.installButton');

  const guideModal = (
    <ModalDialog
      open={guideOpen}
      onClose={() => setGuideOpen(false)}
      maxWidthClass="max-w-[360px]"
      icon={<Smartphone className="w-4 h-4" />}
      title={t('pwa.guideModalTitle')}
      subtitle={
        isIOS
          ? t('pwa.guideModalSubtitleIos')
          : t('pwa.guideModalSubtitleBrowser')
      }
      closeLabel={t('app.closeLabel')}
      footer={
        <button
          type="button"
          onClick={() => setGuideOpen(false)}
          className="w-full min-h-[44px] md:min-h-[34px] px-3 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-xs font-medium cursor-pointer transition-colors"
        >
          {t('pwa.confirmCloseBtn')}
        </button>
      }
    >
      {isIOS ? (
        <ol className="space-y-2.5 text-xs text-[var(--text-primary)]">
          <li className="flex items-start gap-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-2.5">
            <Share className="w-4 h-4 text-[var(--text-secondary)] shrink-0 mt-0.5" />
            <span className="leading-snug">{t('pwa.iosStep1')}</span>
          </li>
          <li className="flex items-start gap-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-2.5">
            <PlusSquare className="w-4 h-4 text-[var(--text-secondary)] shrink-0 mt-0.5" />
            <span className="leading-snug">{t('pwa.iosStep2')}</span>
          </li>
          <li className="flex items-start gap-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-2.5">
            <Smartphone className="w-4 h-4 text-[var(--text-secondary)] shrink-0 mt-0.5" />
            <span className="leading-snug">{t('pwa.iosStep3')}</span>
          </li>
        </ol>
      ) : (
        <div className="space-y-2.5 text-xs text-[var(--text-primary)]">
          <div className="flex items-start gap-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-2.5">
            <Download className="w-4 h-4 text-[var(--text-secondary)] shrink-0 mt-0.5" />
            <span className="leading-snug">{t('pwa.browserStep1')}</span>
          </div>
          <div className="flex items-start gap-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-2.5">
            <PlusSquare className="w-4 h-4 text-[var(--text-secondary)] shrink-0 mt-0.5" />
            <span className="leading-snug">{t('pwa.browserStep2')}</span>
          </div>
          <p className="text-[11px] text-[var(--text-muted)] leading-snug px-0.5">
            {t('pwa.browserIframeHint')}
          </p>
        </div>
      )}
    </ModalDialog>
  );

  if (variant === 'menuRow') {
    return (
      <>
        <button
          type="button"
          onClick={() => void handleInstallClick()}
          className="w-full min-h-[44px] px-3 py-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] hover:border-[var(--border-hover)] hover:bg-[var(--surface-hover)] flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Download className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                {buttonLabel}
              </div>
              <div className="text-[10px] font-mono text-[var(--text-muted)] truncate">
                {t('pwa.installMenuSubtitle')}
              </div>
            </div>
          </div>
        </button>
        {guideModal}
      </>
    );
  }

  return (
    <>
      <div className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3 space-y-2.5">
        <div className="space-y-1">
          <div className="text-xs font-medium text-[var(--text-primary)]">
            {t('pwa.installTitle')}
          </div>
          <div className="text-[11px] text-[var(--text-muted)] leading-snug">
            {t('pwa.installHint')}
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handleInstallClick()}
          className="w-full min-h-[44px] md:min-h-[34px] px-3 py-1.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] flex items-center justify-center gap-2 text-xs font-medium cursor-pointer transition-colors"
        >
          {isIOS ? (
            <Share className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <Download className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{buttonLabel}</span>
        </button>
      </div>
      {guideModal}
    </>
  );
}
