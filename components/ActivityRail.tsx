'use client';

import React from 'react';
import {
  Crosshair,
  Eye,
  FolderTree,
  LocateFixed,
  Map as MapIcon,
  MapPinned,
  MessageSquare,
  Mountain,
  PanelLeftClose,
  PanelLeftOpen,
  PenTool,
  Radar,
  Radio,
  ScanEye,
  Shapes,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { pluginRegistry } from '@/lib/plugins/pluginRegistry';
import type { MapPickMode } from './MapViewport';
import type { PanelRegistryEntry, SidebarPanelId } from './panels/panelRegistry';

const PANEL_ICONS: Record<SidebarPanelId | 'chat' | 'gpsServer', React.ComponentType<{ className?: string }>> = {
  visibility: ScanEye,
  symbols: Shapes,
  workspace: FolderTree,
  chat: MessageSquare,
  gpsServer: Radio,
};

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
  onToggleDrawer: () => void;
  pickMode: MapPickMode;
  onChangePickMode: (mode: MapPickMode) => void;
  basemapMode: 'osm' | 'dark';
  onToggleBasemap: () => void;
  onCenterArea: () => void;
  losTrayOpen: boolean;
  onToggleLosTray: () => void;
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
  onToggleDrawer,
  pickMode,
  onChangePickMode,
  basemapMode,
  onToggleBasemap,
  onCenterArea,
  losTrayOpen,
  onToggleLosTray,
}: ActivityRailProps) {
  const { t } = useI18n();

  const iconBtnBase =
    'min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-9 md:h-9 rounded-[6px] border flex items-center justify-center transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]';

  return (
    <nav
      aria-label={t('rail.ariaLabel')}
      data-slot-id="activity_rail"
      className="w-14 md:w-12 shrink-0 border-r border-[var(--border-subtle)] bg-[var(--canvas-bg)] py-2 flex flex-col items-center justify-between gap-2 select-none overflow-y-auto"
    >
      {/* Top Group: Floating Layer Manager (Eye) + Workspace Drawer Panels + Map Tools */}
      {/* Top Group: Layer Manager (Eye) + Drawing Tool + Symbols Panel + Workspace + Chat + Map Tools & Visibility Group */}
      <div className="flex flex-col items-center gap-1.5 w-full px-1">
        {/* Independent Floating Layer Manager Trigger (Eye) at very top */}
        <button
          type="button"
          onClick={onToggleLayerManager}
          title={t('rail.toggleLayerManager')}
          aria-label={t('rail.toggleLayerManager')}
          aria-pressed={layerManagerOpen}
          className={`${iconBtnBase} ${
            layerManagerOpen
              ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
              : 'bg-transparent border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-subtle)]'
          }`}
        >
          <Eye className="w-4 h-4" />
        </button>

        {/* Independent Floating POI Catalog Toggle */}
        <button
          type="button"
          onClick={onTogglePoiPanel}
          title={t('rail.togglePoiPanel')}
          aria-label={t('rail.togglePoiPanel')}
          aria-pressed={poiPanelOpen}
          className={`${iconBtnBase} ${
            poiPanelOpen
              ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
              : 'bg-transparent border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-subtle)]'
          }`}
        >
          <MapPinned className="w-4 h-4" />
        </button>

        {/* Independent Bottom Drawing Bar Toggle */}
        <button
          type="button"
          onClick={onToggleDrawingBar}
          title={t('rail.toggleDrawingBar')}
          aria-label={t('rail.toggleDrawingBar')}
          aria-pressed={drawingBarOpen}
          className={`${iconBtnBase} ${
            drawingBarOpen
              ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
              : 'bg-transparent border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-subtle)]'
          }`}
        >
          <PenTool className="w-4 h-4" />
        </button>

        <div
          className="w-6 h-px bg-[var(--border-subtle)] my-1"
          aria-hidden="true"
        />

        {/* Standard Panel Switcher (Symbols) */}
        {panels
          .filter((p) => p.id === 'symbols')
          .map((entry) => {
            const panelId = entry.id;
            const Icon = PANEL_ICONS[panelId as SidebarPanelId | 'chat'];
            if (!Icon) return null;
            const isActive = drawerOpen && activePanel === panelId;
            const label = t(entry.titleI18nKey);

            return (
              <button
                key={panelId}
                type="button"
                onClick={() => onSelectPanel(panelId as SidebarPanelId)}
                title={label}
                aria-label={label}
                aria-pressed={isActive}
                className={`${iconBtnBase} ${
                  isActive
                    ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                    : 'bg-transparent border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-subtle)]'
                }`}
              >
                <Icon className="w-4 h-4" />
              </button>
            );
          })}

        {/* Dedicated Group: Workspace (FolderTree) */}
        {panels
          .filter((p) => p.id === 'workspace')
          .map((entry) => {
            const panelId = entry.id;
            const Icon = PANEL_ICONS[panelId as SidebarPanelId | 'chat'];
            if (!Icon) return null;
            const isActive = drawerOpen && activePanel === panelId;
            const label = t(entry.titleI18nKey);

            return (
              <React.Fragment key={panelId}>
                <div
                  className="w-6 h-px bg-[var(--border-subtle)] my-1"
                  aria-hidden="true"
                />
                <button
                  type="button"
                  onClick={() => onSelectPanel(panelId as SidebarPanelId)}
                  title={label}
                  aria-label={label}
                  aria-pressed={isActive}
                  className={`${iconBtnBase} ${
                    isActive
                      ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                      : 'bg-transparent border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-subtle)]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              </React.Fragment>
            );
          })}

        {/* Dedicated Group: Chat */}
        {panels
          .filter((p) => p.id === 'chat')
          .map((entry) => {
            const panelId = entry.id;
            const Icon = PANEL_ICONS[panelId as SidebarPanelId | 'chat' | 'gpsServer'];
            if (!Icon) return null;
            const isActive = drawerOpen && activePanel === panelId;
            const label = t(entry.titleI18nKey);

            return (
              <React.Fragment key={panelId}>
                <div
                  className="w-6 h-px bg-[var(--border-subtle)] my-1"
                  aria-hidden="true"
                />
                <button
                  type="button"
                  onClick={() => onSelectPanel(panelId as SidebarPanelId)}
                  title={label}
                  aria-label={label}
                  aria-pressed={isActive}
                  className={`${iconBtnBase} ${
                    isActive
                      ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                      : 'bg-transparent border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-subtle)]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              </React.Fragment>
            );
          })}

        {/* Dedicated Group: GPS Server */}
        {panels
          .filter((p) => p.id === 'gpsServer')
          .map((entry) => {
            const panelId = entry.id;
            const Icon = PANEL_ICONS[panelId as SidebarPanelId | 'chat' | 'gpsServer'];
            if (!Icon) return null;
            const isActive = drawerOpen && activePanel === panelId;
            const label = t(entry.titleI18nKey);

            return (
              <React.Fragment key={panelId}>
                <div
                  className="w-6 h-px bg-[var(--border-subtle)] my-1"
                  aria-hidden="true"
                />
                <button
                  type="button"
                  onClick={() => onSelectPanel(panelId as SidebarPanelId)}
                  title={label}
                  aria-label={label}
                  aria-pressed={isActive}
                  className={`${iconBtnBase} ${
                    isActive
                      ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                      : 'bg-transparent border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-subtle)]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              </React.Fragment>
            );
          })}

        <div
          className="w-6 h-px bg-[var(--border-subtle)] my-1"
          aria-hidden="true"
        />

        {/* Map & Observation Group (Visibility panel + Observer pick + Target pick + Basemap + Center + Los Tray) */}
        {panels
          .filter((p) => p.id === 'visibility')
          .map((entry) => {
            const panelId = entry.id;
            const Icon = PANEL_ICONS[panelId as SidebarPanelId | 'chat'];
            if (!Icon) return null;
            const isActive = drawerOpen && activePanel === panelId;
            const label = t(entry.titleI18nKey);

            return (
              <button
                key={panelId}
                type="button"
                onClick={() => onSelectPanel(panelId as SidebarPanelId)}
                title={label}
                aria-label={label}
                aria-pressed={isActive}
                className={`${iconBtnBase} ${
                  isActive
                    ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                    : 'bg-transparent border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-subtle)]'
                }`}
              >
                <Icon className="w-4 h-4" />
              </button>
            );
          })}

        <button
          type="button"
          onClick={() =>
            onChangePickMode(pickMode === 'pick_observer' ? 'idle' : 'pick_observer')
          }
          title={t('map.pickObserverBtn')}
          aria-label={t('map.pickObserverBtn')}
          aria-pressed={pickMode === 'pick_observer'}
          className={`${iconBtnBase} ${
            pickMode === 'pick_observer'
              ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
              : 'bg-transparent border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-subtle)]'
          }`}
        >
          <Radar className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() =>
            onChangePickMode(pickMode === 'pick_target' ? 'idle' : 'pick_target')
          }
          title={t('map.pickTargetBtn')}
          aria-label={t('map.pickTargetBtn')}
          aria-pressed={pickMode === 'pick_target'}
          className={`${iconBtnBase} ${
            pickMode === 'pick_target'
              ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
              : 'bg-transparent border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-subtle)]'
          }`}
        >
          <Crosshair className="w-4 h-4" />
        </button>

        <div
          className="w-6 h-px bg-[var(--border-subtle)] my-1"
          aria-hidden="true"
        />

        <button
          type="button"
          onClick={onToggleBasemap}
          title={t('rail.toggleBasemap')}
          aria-label={t('rail.toggleBasemap')}
          aria-pressed={basemapMode === 'dark'}
          className={`${iconBtnBase} ${
            basemapMode === 'dark'
              ? 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-primary)]'
              : 'bg-transparent border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-subtle)]'
          }`}
        >
          <MapIcon className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onCenterArea}
          title={t('map.centerOnDefault')}
          aria-label={t('map.centerOnDefault')}
          className={`${iconBtnBase} bg-transparent border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-subtle)]`}
        >
          <LocateFixed className="w-4 h-4" />
        </button>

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
      </div>

      {/* Bottom Group: Collapse / Expand Side Panel */}
      <div className="flex flex-col items-center w-full px-1 pt-2 border-t border-[var(--border-subtle)]">
        <button
          type="button"
          onClick={onToggleDrawer}
          title={drawerOpen ? t('rail.toggleDrawerClose') : t('rail.toggleDrawerOpen')}
          aria-label={
            drawerOpen ? t('rail.toggleDrawerClose') : t('rail.toggleDrawerOpen')
          }
          aria-expanded={drawerOpen}
          className={`${iconBtnBase} bg-transparent border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-subtle)]`}
        >
          {drawerOpen ? (
            <PanelLeftClose className="w-4 h-4" />
          ) : (
            <PanelLeftOpen className="w-4 h-4" />
          )}
        </button>
      </div>
    </nav>
  );
}
