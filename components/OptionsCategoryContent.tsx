'use client';

import React, { useMemo, useSyncExternalStore } from 'react';
import {
  getUiLayoutServerSnapshot,
  getUiLayoutSnapshot,
  subscribeUiLayout,
  updateUiLayoutPreferences,
  type ShellModePreference,
} from '@/lib/adapters/uiLayoutStorage';
import { useI18n } from '@/lib/i18n';
import {
  resolvePluginTitle,
  useRegisteredPlugins,
} from '@/lib/plugins/pluginRegistry';
import { useAppStore } from '@/lib/store/appStore';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { PWAInstallButton } from './pwa/PWAInstallButton';

export type OptionsTabId = 'plugins' | 'map' | 'interface';

export interface OptionsTabDef {
  id: OptionsTabId;
  labelKey: string;
}

export const OPTIONS_TABS: OptionsTabDef[] = [
  { id: 'plugins', labelKey: 'options.tabs.plugins' },
  { id: 'map', labelKey: 'options.tabs.map' },
  { id: 'interface', labelKey: 'options.tabs.interface' },
];

interface OptionsCategoryContentProps {
  activeTab: OptionsTabId;
  touchMode?: boolean;
}

export function OptionsCategoryContent({
  activeTab,
  touchMode = false,
}: OptionsCategoryContentProps) {
  const { locale, t } = useI18n();
  const disabledModules = useAppStore((s) => s.disabledModules);
  const setModuleEnabled = useAppStore((s) => s.setModuleEnabled);
  const registeredPlugins = useRegisteredPlugins();
  const uiLayout = useSyncExternalStore(
    subscribeUiLayout,
    getUiLayoutSnapshot,
    getUiLayoutServerSnapshot
  );

  const plugins = useMemo(
    () =>
      [...registeredPlugins].sort((a, b) => {
        if (Boolean(a.isExternal) !== Boolean(b.isExternal)) {
          return a.isExternal ? 1 : -1;
        }
        return (a.order ?? 99) - (b.order ?? 99);
      }),
    [registeredPlugins]
  );

  const switchButtonSizeClass = touchMode
    ? 'min-w-[44px] min-h-[44px]'
    : 'min-w-[44px] min-h-[44px] md:min-h-[32px]';

  const containerClass = touchMode
    ? 'space-y-0 divide-y divide-[var(--border-subtle)]'
    : 'rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] divide-y divide-[var(--border-subtle)] overflow-hidden';

  const rowClass = touchMode
    ? 'px-2 py-2 min-h-[44px] flex items-center justify-between gap-3'
    : 'px-3 py-1.5 min-h-[44px] flex items-center justify-between gap-3';

  if (activeTab === 'plugins') {
    return (
      <div role="tabpanel" className={containerClass}>
        {plugins.map((plugin) => {
          const enabled = !disabledModules.includes(plugin.id);
          const label = resolvePluginTitle(plugin, locale, t);

          return (
            <div key={plugin.id} className={rowClass}>
              <div className="min-w-0 flex items-baseline gap-1.5">
                <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                  {label}
                </span>
                {plugin.isExternal && (
                  <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)] shrink-0">
                    · {t('options.plugins.externalTag')} v{plugin.version}
                  </span>
                )}
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                aria-label={label}
                onClick={() => setModuleEnabled(plugin.id, !enabled)}
                className={`${switchButtonSizeClass} flex items-center justify-end shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] rounded-[6px]`}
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
    );
  }

  if (activeTab === 'map') {
    return (
      <div role="tabpanel" className={containerClass}>
        <div className={rowClass}>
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
            className={`${switchButtonSizeClass} flex items-center justify-end shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] rounded-[6px]`}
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
          className={`${rowClass} transition-opacity ${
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
            className={`${switchButtonSizeClass} flex items-center justify-end shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] rounded-[6px] ${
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
                  uiLayout.showSecondaryWgs84
                    ? 'translate-x-4'
                    : 'translate-x-0'
                }`}
              />
            </span>
          </button>
        </div>

        <div className={rowClass}>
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
            className={`${switchButtonSizeClass} flex items-center justify-end shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] rounded-[6px]`}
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
    );
  }

  return (
    <div role="tabpanel" className="space-y-3">
      <div className={touchMode ? 'p-1 space-y-2' : 'rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-3 space-y-2.5'}>
        <div className="space-y-1">
          <div className="text-xs font-medium text-[var(--text-primary)]">
            {t('options.interface.shellModeLabel')}
          </div>
          <div className="text-[11px] text-[var(--text-muted)] leading-snug">
            {t('options.interface.shellModeHint')}
          </div>
        </div>
        <SegmentedControl
          size={touchMode ? 'md' : 'sm'}
          ariaLabel={t('options.interface.shellModeLabel')}
          value={uiLayout.shellMode}
          onChange={(val) =>
            updateUiLayoutPreferences({
              shellMode: val as ShellModePreference,
            })
          }
          className={
            touchMode
              ? 'w-full grid grid-cols-3 [&>button]:min-h-[44px]'
              : 'w-full grid grid-cols-3'
          }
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
  );
}
