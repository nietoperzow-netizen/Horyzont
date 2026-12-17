'use client';

import React from 'react';
import {
  Eye,
  FolderTree,
  Grid3X3,
  LocateFixed,
  MapPinned,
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
import type { PanelRegistryEntry, SidebarPanelId } from './panels/panelRegistry';

const PANEL_ICONS: Record<SidebarPanelId, React.ComponentType<{ className?: string }>> = {
  visibility: ScanEye,
  symbols: Shapes,
  workspace: FolderTree,
  chat: MessageSquare,
  gpsServer: Radio,
};

const RAIL_PANEL_ORDER: Array<{ id: SidebarPanelId; dividerBefore?: boolean }> = [
  { id: 'symbols' },
  { id: 'workspace', dividerBefore: true },
  { id: 'chat', dividerBefore: true },
  { id: 'gpsServer', dividerBefore: true },
];

interface ActivityRailProps {
  panels: PanelRegistryEntry[];
  activePanel: SidebarPanelId;
  drawerOpen: boolean;
  layerManagerOpen: boolean;
  onToggleLayerManager: () => void;
  poiPanelOpen: boolean;
  onTogglePoiPanel: () => void;
  drawingBarOpen: boolean;
  onToggleDrawingBar: () => void;
  onSelectPanel: (panelId: SidebarPanelId) => void;
  onCenterArea: () => void;
  losTrayOpen: boolean;
  onToggleLosTray: () => void;
  gridPanelOpen: boolean;
  onToggleGridPanel: () => void;
  optionsOpen: boolean;
  onOpenOptions: () => void;
  externalPlugins?: HorizonPlugin[];
  activeExternalLeftId?: string | null;
  openExternalFloatingIds?: string[];
  activeExternalBottomId?: string | null;
  onToggleExternalPlugin?: (plugin: HorizonPlugin) => void;
}

export function ActivityRail({
  panels,
  activePanel,
  drawerOpen,
  layerManagerOpen,
  onToggleLayerManager,
  poiPanelOpen,
  onTogglePoiPanel,
  drawingBarOpen,
  onToggleDrawingBar,
  onSelectPanel,
  onCenterArea,
  losTrayOpen,
  onToggleLosTray,
  gridPanelOpen,
  onToggleGridPanel,
  optionsOpen,
  onOpenOptions,
  externalPlugins = [],
  activeExternalLeftId = null,
  openExternalFloatingIds = [],
  activeExternalBottomId = null,
  onToggleExternalPlugin,
}: ActivityRailProps) {
  const { locale, t } = useI18n();
  const disabledModules = useAppStore((s) => s.disabledModules);
  const visibilityToolsEnabled =
    !disabledModules.includes('visibility') || !disabledModules.includes('los');
  const losEnabled = !disabledModules.includes('los');
  const poiEnabled = !disabledModules.includes('poi');

  const iconBtnBase =
    'min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-9 md:h-9 rounded-[6px] border flex items-center justify-center transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]';

  const getBtnTone = (active: boolean) =>
    active
      ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
      : 'bg-transparent border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-subtle)]';

  const renderPanelTrigger = (panelId: SidebarPanelId, dividerBefore = false) => {
    if (panelId === 'chat' && disabledModules.includes('chat')) return null;
    if (panelId === 'gpsServer' && disabledModules.includes('gpsServer')) return null;
    if (panelId === 'visibility' && !visibilityToolsEnabled) return null;
    const entry = panels.find((p) => p.id === panelId);
    if (!entry) return null;
    const Icon = PANEL_ICONS[panelId];
    if (!Icon) return null;
    const isActive = drawerOpen && activePanel === panelId;
    const label = t(entry.titleI18nKey);

    return (
      <React.Fragment key={panelId}>
        {dividerBefore && (
          <div className="w-6 h-px bg-[var(--border-subtle)] my-1" aria-hidden="true" />
        )}
        <button
          type="button"
          onClick={() => onSelectPanel(panelId)}
          title={label}
          aria-label={label}
          aria-pressed={isActive}
          className={`${iconBtnBase} ${getBtnTone(isActive)}`}
        >
          <Icon className="w-4 h-4" />
        </button>
      </React.Fragment>
    );
  };

  return (
    <nav
      aria-label={t('rail.ariaLabel')}
      data-slot-id="activity_rail"
      className="w-14 md:w-12 shrink-0 border-r border-[var(--border-subtle)] bg-[var(--canvas-bg)] py-2 flex flex-col items-center gap-2 select-none overflow-y-auto"
    >
      {/* Top Group: Floating Layer Manager (Eye) + Workspace Drawer Panels + Map Tools */}
      <div className="flex flex-col items-center gap-1.5 w-full px-1">
        {/* Independent Floating Layer Manager Trigger (Eye) at very top */}
        <button
          type="button"
          onClick={onToggleLayerManager}
          title={t('rail.toggleLayerManager')}
          aria-label={t('rail.toggleLayerManager')}
          aria-pressed={layerManagerOpen}
          className={`${iconBtnBase} ${getBtnTone(layerManagerOpen)}`}
        >
          <Eye className="w-4 h-4" />
        </button>

        {/* Independent Floating POI Catalog Toggle */}
        {poiEnabled && (
          <button
            type="button"
            onClick={onTogglePoiPanel}
            title={t('rail.togglePoiPanel')}
            aria-label={t('rail.togglePoiPanel')}
            aria-pressed={poiPanelOpen}
            className={`${iconBtnBase} ${getBtnTone(poiPanelOpen)}`}
          >
            <MapPinned className="w-4 h-4" />
          </button>
        )}

        {/* Independent Bottom Drawing Bar Toggle */}
        <button
          type="button"
          onClick={onToggleDrawingBar}
          title={t('rail.toggleDrawingBar')}
          aria-label={t('rail.toggleDrawingBar')}
          aria-pressed={drawingBarOpen}
          className={`${iconBtnBase} ${getBtnTone(drawingBarOpen)}`}
        >
          <PenTool className="w-4 h-4" />
        </button>

        <div className="w-6 h-px bg-[var(--border-subtle)] my-1" aria-hidden="true" />

        {/* Drawer Panel Switchers */}
        {RAIL_PANEL_ORDER.map(({ id, dividerBefore }) =>
          renderPanelTrigger(id, dividerBefore)
        )}

        <div className="w-6 h-px bg-[var(--border-subtle)] my-1" aria-hidden="true" />

        {/* Map & Observation Group (Visibility panel + Center + LoS Tray) */}
        {visibilityToolsEnabled && renderPanelTrigger('visibility')}

        <button
          type="button"
          onClick={onCenterArea}
          title={t('map.centerOnDefault')}
          aria-label={t('map.centerOnDefault')}
          className={`${iconBtnBase} ${getBtnTone(false)}`}
        >
          <LocateFixed className="w-4 h-4" />
        </button>

        {/* Built-in Permanent Coordinate Grid & Navigation Tools Trigger */}
        <button
          type="button"
          onClick={onToggleGridPanel}
          title={t('rail.toggleGridPanel')}
          aria-label={t('rail.toggleGridPanel')}
          aria-pressed={gridPanelOpen}
          className={`${iconBtnBase} ${getBtnTone(gridPanelOpen)}`}
        >
          <Grid3X3 className="w-4 h-4" />
        </button>

        {losEnabled && (
          <button
            type="button"
            onClick={onToggleLosTray}
            title={t('rail.toggleLosTray')}
            aria-label={t('rail.toggleLosTray')}
            aria-pressed={losTrayOpen}
            className={`${iconBtnBase} ${
              losTrayOpen
                ? 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-primary)]'
                : 'bg-transparent border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-subtle)]'
            }`}
          >
            <Mountain className="w-4 h-4" />
          </button>
        )}

        {/* Runtime External Plugins Section */}
        {externalPlugins.length > 0 && onToggleExternalPlugin && (
          <>
            <div className="w-6 h-px bg-[var(--border-subtle)] my-1" aria-hidden="true" />
            {externalPlugins.map((plugin) => {
              const placement = plugin.placement?.desktop ?? 'left_drawer';
              const isActive =
                placement === 'floating'
                  ? openExternalFloatingIds.includes(plugin.id)
                  : placement === 'bottom_tray'
                    ? activeExternalBottomId === plugin.id
                    : activeExternalLeftId === plugin.id;
              const label = resolvePluginTitle(plugin, locale, t);
              return (
                <button
                  key={plugin.id}
                  type="button"
                  onClick={() => onToggleExternalPlugin(plugin)}
                  title={label}
                  aria-label={label}
                  aria-pressed={isActive}
                  data-external-plugin-id={plugin.id}
                  className={`${iconBtnBase} ${getBtnTone(isActive)}`}
                >
                  {renderPluginIcon(plugin.iconName, 'w-4 h-4')}
                </button>
              );
            })}
          </>
        )}
      </div>

      {/* Bottom Group: Standalone Application Options Trigger */}
      <div className="mt-auto pt-2 flex flex-col items-center gap-1.5 w-full px-1 shrink-0">
        <div className="w-6 h-px bg-[var(--border-subtle)] my-0.5" aria-hidden="true" />
        <button
          type="button"
          onClick={onOpenOptions}
          title={t('rail.openOptions')}
          aria-label={t('rail.openOptions')}
          aria-pressed={optionsOpen}
          className={`${iconBtnBase} ${getBtnTone(optionsOpen)}`}
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </nav>
  );
}
