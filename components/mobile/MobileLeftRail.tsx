'use client';

import React from 'react';
import {
  Eye,
  FolderTree,
  Grid3X3,
  Map as MapIcon,
  MapPinned,
  Menu,
  MessageSquare,
  Mountain,
  PenTool,
  Radio,
  ScanEye,
  Settings,
  Shapes,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { renderPluginIcon } from '@/lib/plugins/pluginIcons';
import {
  resolvePluginTitle,
  type HorizonPlugin,
} from '@/lib/plugins/pluginRegistry';
import { useAppStore } from '@/lib/store/appStore';
import {
  isMobileSlotVisible,
  MOBILE_MAP_MENU_SLOT_CODE,
  MOBILE_OPTIONS_SLOT_CODE,
  MOBILE_RAIL_SLOTS,
  MOBILE_SYSTEM_MENU_SLOT_CODE,
  type MobileDrawerPanelId,
  type MobileDrawerSide,
  type MobileRailSlotDefinition,
} from './mobileShellConfig';

function renderSlotIcon(iconId: MobileRailSlotDefinition['iconId']) {
  switch (iconId) {
    case 'layers':
      return <Eye className="w-4 h-4 shrink-0" />;
    case 'poi':
      return <MapPinned className="w-4 h-4 shrink-0" />;
    case 'drawing':
      return <PenTool className="w-4 h-4 shrink-0" />;
    case 'symbols':
      return <Shapes className="w-4 h-4 shrink-0" />;
    case 'workspace':
      return <FolderTree className="w-4 h-4 shrink-0" />;
    case 'chat':
      return <MessageSquare className="w-4 h-4 shrink-0" />;
    case 'gpsServer':
      return <Radio className="w-4 h-4 shrink-0" />;
    case 'visibility':
      return <ScanEye className="w-4 h-4 shrink-0" />;
    case 'grid':
      return <Grid3X3 className="w-4 h-4 shrink-0" />;
    case 'los':
      return <Mountain className="w-4 h-4 shrink-0" />;
  }
}

interface MobileLeftRailProps {
  activeDrawerSide: MobileDrawerSide | null;
  activeDrawerPanel: MobileDrawerPanelId | null;
  layerManagerOpen: boolean;
  poiPanelOpen: boolean;
  drawingBarOpen: boolean;
  gridPanelOpen: boolean;
  losTrayOpen: boolean;
  optionsOpen: boolean;
  mapMenuOpen: boolean;
  showSlotIndices: boolean;
  hasSyncNotice?: boolean;
  onTriggerBrand: () => void;
  onTriggerSlot: (slot: MobileRailSlotDefinition) => void;
  onToggleSystemMenu: () => void;
  onOpenOptions: () => void;
  onToggleMapMenu: () => void;
  externalPlugins?: HorizonPlugin[];
  onToggleExternalPlugin?: (plugin: HorizonPlugin) => void;
}

export function MobileLeftRail({
  activeDrawerSide,
  activeDrawerPanel,
  layerManagerOpen,
  poiPanelOpen,
  drawingBarOpen,
  gridPanelOpen,
  losTrayOpen,
  optionsOpen,
  mapMenuOpen,
  showSlotIndices,
  hasSyncNotice = false,
  onTriggerBrand,
  onTriggerSlot,
  onToggleSystemMenu,
  onOpenOptions,
  onToggleMapMenu,
  externalPlugins = [],
  onToggleExternalPlugin,
}: MobileLeftRailProps) {
  const { locale, t } = useI18n();
  const disabledModules = useAppStore((s) => s.disabledModules);

  const visibleSlots = MOBILE_RAIL_SLOTS.filter((slot) =>
    isMobileSlotVisible(slot, disabledModules)
  );

  const isSlotActive = (slot: MobileRailSlotDefinition): boolean => {
    switch (slot.action.type) {
      case 'drawer':
        return (
          activeDrawerSide === slot.action.side &&
          activeDrawerPanel === slot.action.panelId
        );
      case 'toggle_layers':
        return layerManagerOpen;
      case 'toggle_poi':
        return poiPanelOpen;
      case 'toggle_drawing':
        return drawingBarOpen;
      case 'toggle_grid':
        return gridPanelOpen;
      case 'toggle_los':
        return losTrayOpen;
      default:
        return false;
    }
  };

  const systemMenuActive =
    activeDrawerSide === 'left' && activeDrawerPanel === 'systemActions';

  const btnBase =
    'relative min-w-[44px] min-h-[44px] w-11 h-11 rounded-[6px] border flex items-center justify-center transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]';

  const getBtnTone = (active: boolean) =>
    active
      ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
      : 'bg-transparent border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-subtle)]';

  return (
    <nav
      aria-label={t('rail.ariaLabel')}
      data-slot-id="mobile_left_rail"
      className="h-full w-[54px] pl-[env(safe-area-inset-left)] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shrink-0 border-r border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex flex-col items-center select-none z-30"
    >
      {/* Top Single-Letter Brand Mark "H" */}
      <div className="pt-1.5 pb-1.5 w-full flex flex-col items-center border-b border-[var(--border-subtle)] shrink-0">
        <button
          type="button"
          onClick={onTriggerBrand}
          title={t('app.name')}
          aria-label={t('app.name')}
          className="relative min-w-[44px] min-h-[44px] w-11 h-11 rounded-[6px] border border-transparent hover:border-[var(--border-subtle)] hover:bg-[var(--surface-hover)] flex items-center justify-center cursor-pointer transition-colors"
        >
          <span className="font-[family-name:var(--font-display)] text-[19px] font-semibold leading-none tracking-[-0.03em] text-[var(--text-primary)]">
            H
          </span>
        </button>
      </div>

      {/* Scrollable Working Slots S01..SNN */}
      <div className="flex-1 min-h-0 w-full overflow-y-auto py-1.5 flex flex-col items-center gap-1">
        {visibleSlots.map((slot) => {
          const active = isSlotActive(slot);
          const label = t(slot.titleKey);
          return (
            <button
              key={slot.id}
              type="button"
              onClick={() => onTriggerSlot(slot)}
              title={label}
              aria-label={label}
              aria-pressed={active}
              data-mobile-slot={slot.slotCode}
              className={`${btnBase} ${getBtnTone(active)}`}
            >
              {renderSlotIcon(slot.iconId)}
              {showSlotIndices && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-0.5 right-0.5 px-0.5 rounded-[3px] bg-[var(--surface-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)] font-mono text-[8px] leading-tight tabular-nums"
                >
                  {slot.slotCode}
                </span>
              )}
            </button>
          );
        })}

        {externalPlugins.length > 0 && onToggleExternalPlugin && (
          <>
            <div className="w-6 h-px bg-[var(--border-subtle)] my-1 shrink-0" aria-hidden="true" />
            {externalPlugins.map((plugin, idx) => {
              const targetSide: MobileDrawerSide =
                plugin.placement?.mobile === 'left_drawer' ? 'left' : 'right';
              const active =
                activeDrawerSide === targetSide && activeDrawerPanel === plugin.id;
              const label = resolvePluginTitle(plugin, locale, t);
              const slotCode = `E${String(idx + 1).padStart(2, '0')}`;
              return (
                <button
                  key={plugin.id}
                  type="button"
                  onClick={() => onToggleExternalPlugin(plugin)}
                  title={label}
                  aria-label={label}
                  aria-pressed={active}
                  data-mobile-slot={slotCode}
                  data-external-plugin-id={plugin.id}
                  className={`${btnBase} ${getBtnTone(active)}`}
                >
                  {renderPluginIcon(plugin.iconName, 'w-4 h-4 shrink-0')}
                  {showSlotIndices && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-0.5 right-0.5 px-0.5 rounded-[3px] bg-[var(--surface-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)] font-mono text-[8px] leading-tight tabular-nums"
                    >
                      {slotCode}
                    </span>
                  )}
                </button>
              );
            })}
          </>
        )}
      </div>

      {/* Bottom Fixed Group: Map Menu, System Menu and Options Gear */}
      <div className="mt-auto pt-1.5 pb-1.5 w-full border-t border-[var(--border-subtle)] flex flex-col items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={onToggleMapMenu}
          title={t('mobileShell.mapMenuTitle')}
          aria-label={t('mobileShell.mapMenuTitle')}
          aria-pressed={mapMenuOpen}
          data-mobile-slot={MOBILE_MAP_MENU_SLOT_CODE}
          className={`${btnBase} ${getBtnTone(mapMenuOpen)}`}
        >
          <MapIcon className="w-4 h-4 shrink-0" />
          {showSlotIndices && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0.5 right-0.5 px-0.5 rounded-[3px] bg-[var(--surface-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)] font-mono text-[8px] leading-tight"
            >
              {MOBILE_MAP_MENU_SLOT_CODE}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleSystemMenu}
          title={t('mobileShell.systemMenuTitle')}
          aria-label={t('mobileShell.systemMenuTitle')}
          aria-pressed={systemMenuActive}
          data-mobile-slot={MOBILE_SYSTEM_MENU_SLOT_CODE}
          className={`${btnBase} ${getBtnTone(systemMenuActive)}`}
        >
          <Menu className="w-4 h-4 shrink-0" />
          {hasSyncNotice && !systemMenuActive && (
            <span
              aria-hidden="true"
              className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[var(--status-clear)]"
            />
          )}
          {showSlotIndices && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0.5 right-0.5 px-0.5 rounded-[3px] bg-[var(--surface-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)] font-mono text-[8px] leading-tight"
            >
              {MOBILE_SYSTEM_MENU_SLOT_CODE}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenOptions}
          title={t('rail.openOptions')}
          aria-label={t('rail.openOptions')}
          aria-pressed={optionsOpen}
          data-mobile-slot={MOBILE_OPTIONS_SLOT_CODE}
          className={`${btnBase} ${getBtnTone(optionsOpen)}`}
        >
          <Settings className="w-4 h-4 shrink-0" />
          {showSlotIndices && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0.5 right-0.5 px-0.5 rounded-[3px] bg-[var(--surface-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)] font-mono text-[8px] leading-tight"
            >
              {MOBILE_OPTIONS_SLOT_CODE}
            </span>
          )}
        </button>
      </div>
    </nav>
  );
}
