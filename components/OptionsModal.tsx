'use client';

import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { Settings } from 'lucide-react';
import {
  getUiLayoutServerSnapshot,
  getUiLayoutSnapshot,
  subscribeUiLayout,
  updateUiLayoutPreferences,
} from '@/lib/adapters/uiLayoutStorage';
import { useI18n } from '@/lib/i18n';
import { pluginRegistry } from '@/lib/plugins/pluginRegistry';
import { useAppStore } from '@/lib/store/appStore';
import { ModalDialog } from '@/ui/ModalDialog';
import { AppColophonFooter } from './AppColophonFooter';

import type { ShellModePreference } from '@/lib/adapters/uiLayoutStorage';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { PWAInstallButton } from './pwa/PWAInstallButton';

type OptionsTabId = 'plugins' | 'map' | 'interface';

interface OptionsTabDef {
  id: OptionsTabId;
  labelKey: string;
}

const OPTIONS_TABS: OptionsTabDef[] = [
  { id: 'plugins', labelKey: 'options.tabs.plugins' },
  { id: 'map', labelKey: 'options.tabs.map' },
  { id: 'interface', labelKey: 'options.tabs.interface' },
];

interface OptionsModalProps {
  open: boolean;
  onClose: () => void;
}

export function OptionsModal({ open, onClose }: OptionsModalProps) {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<OptionsTabId>('plugins');
  const disabledModules = useAppStore((s) => s.disabledModules);
  const setModuleEnabled = useAppStore((s) => s.setModuleEnabled);
  const uiLayout = useSyncExternalStore(
    subscribeUiLayout,
    getUiLayoutSnapshot,
    getUiLayoutServerSnapshot
  );

  const plugins = useMemo(
    () =>
      [...pluginRegistry.getAll()].sort(
        (a, b) => (a.order ?? 99) - (b.order ?? 99)
      ),
    []
  );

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

      {activeTab === 'plugins' && (
        <div
          role="tabpanel"
          className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] divide-y divide-[var(--border-subtle)] overflow-hidden"
        >
          {plugins.map((plugin) => {
            const enabled = !disabledModules.includes(plugin.id);
            const label = plugin.titleI18nKey
              ? t(plugin.titleI18nKey)
              : plugin.name;

            return (
              <div
                key={plugin.id}
                className="px-3 py-1.5 min-h-[44px] flex items-center justify-between gap-3"
              >
                <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                  {label}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={label}
                  onClick={() => setModuleEnabled(plugin.id, !enabled)}
                  className="min-w-[44px] min-h-[44px] md:min-h-[32px] flex items-center justify-end shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] rounded-[6px]"
                >
                  <span
                    aria-hidden="true"
                    className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                      enabled
                        ? 'bg-[var(--accent-primary)]'
                        : 'bg-[var(--border-strong)]'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded-full bg-[var(--surface-primary)] border border-[var(--border-subtle)] transition-transform ${
                        enabled ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {activeTab === 'map' && (
        <div
          role="tabpanel"
          className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] divide-y divide-[var(--border-subtle)] overflow-hidden"
        >
          <div className="px-3 py-1.5 min-h-[44px] flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-[var(--text-primary)] truncate">
              {t('options.map.showCoordsBar')}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={uiLayout.showMapCoordsBar}
              aria-label={t('options.map.showCoordsBar')}
              onClick={() =>
                updateUiLayoutPreferences({
                  showMapCoordsBar: !uiLayout.showMapCoordsBar,
                })
              }
              className="min-w-[44px] min-h-[44px] md:min-h-[32px] flex items-center justify-end shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] rounded-[6px]"
            >
              <span
                aria-hidden="true"
                className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                  uiLayout.showMapCoordsBar
                    ? 'bg-[var(--accent-primary)]'
                    : 'bg-[var(--border-strong)]'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full bg-[var(--surface-primary)] border border-[var(--border-subtle)] transition-transform ${
                    uiLayout.showMapCoordsBar ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>
          </div>

          <div
            className={`px-3 py-1.5 min-h-[44px] flex items-center justify-between gap-3 transition-opacity ${
              uiLayout.showMapCoordsBar ? '' : 'opacity-50'
            }`}
          >
            <span className="text-xs font-medium text-[var(--text-primary)] truncate">
              {t('options.map.showDecimalWgs84')}
            </span>
            <button
              type="button"
              role="switch"
              disabled={!uiLayout.showMapCoordsBar}
              aria-checked={uiLayout.showSecondaryWgs84}
              aria-label={t('options.map.showDecimalWgs84')}
              onClick={() =>
                updateUiLayoutPreferences({
                  showSecondaryWgs84: !uiLayout.showSecondaryWgs84,
                })
              }
              className={`min-w-[44px] min-h-[44px] md:min-h-[32px] flex items-center justify-end shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] rounded-[6px] ${
                uiLayout.showMapCoordsBar ? 'cursor-pointer' : 'cursor-not-allowed'
              }`}
            >
              <span
                aria-hidden="true"
                className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                  uiLayout.showSecondaryWgs84
                    ? 'bg-[var(--accent-primary)]'
                    : 'bg-[var(--border-strong)]'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full bg-[var(--surface-primary)] border border-[var(--border-subtle)] transition-transform ${
                    uiLayout.showSecondaryWgs84 ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>
          </div>

          <div className="px-3 py-1.5 min-h-[44px] flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-[var(--text-primary)] truncate">
              {t('options.map.showAttribution')}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={uiLayout.showMapAttribution}
              aria-label={t('options.map.showAttribution')}
              onClick={() =>
                updateUiLayoutPreferences({
                  showMapAttribution: !uiLayout.showMapAttribution,
                })
              }
              className="min-w-[44px] min-h-[44px] md:min-h-[32px] flex items-center justify-end shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] rounded-[6px]"
            >
              <span
                aria-hidden="true"
                className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                  uiLayout.showMapAttribution
                    ? 'bg-[var(--accent-primary)]'
                    : 'bg-[var(--border-strong)]'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full bg-[var(--surface-primary)] border border-[var(--border-subtle)] transition-transform ${
                    uiLayout.showMapAttribution ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>
          </div>
        </div>
      )}

      {activeTab === 'interface' && (
        <div role="tabpanel" className="space-y-3">
          <div className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3 space-y-2.5">
            <div className="space-y-1">
              <div className="text-xs font-medium text-[var(--text-primary)]">
                {t('options.interface.shellModeLabel')}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] leading-snug">
                {t('options.interface.shellModeHint')}
              </div>
            </div>
            <SegmentedControl
              size="sm"
              ariaLabel={t('options.interface.shellModeLabel')}
              value={uiLayout.shellMode}
              onChange={(val) =>
                updateUiLayoutPreferences({
                  shellMode: val as ShellModePreference,
                })
              }
              className="w-full grid grid-cols-3"
              options={[
                {
                  value: 'auto',
                  label: t('options.interface.shellModeAuto'),
                },
                {
                  value: 'desktop',
                  label: t('options.interface.shellModeDesktop'),
                },
                {
                  value: 'mobile',
                  label: t('options.interface.shellModeMobile'),
                },
              ]}
            />
          </div>

          <PWAInstallButton variant="card" />
        </div>
      )}

      <AppColophonFooter />
    </ModalDialog>
  );
}
