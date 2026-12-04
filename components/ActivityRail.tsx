'use client';

import React from 'react';
import {
  Crosshair,
  Database,
  Eye,
  FolderTree,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  MapPinPlus,
  MessageSquare,
  Mountain,
  PanelLeftClose,
  PanelLeftOpen,
  PenTool,
  Radar,
  ScanEye,
  Shapes,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type { MapPickMode } from './MapViewport';
import type { PanelRegistryEntry, SidebarPanelId } from './panels/panelRegistry';

const PANEL_ICONS: Record<SidebarPanelId, React.ComponentType<{ className?: string }>> = {
  visibility: ScanEye,
  symbols: Shapes,
  objects: MapPin,
  reports: MessageSquare,
  sync: Database,
  workspace: FolderTree,
};

interface ActivityRailProps {
  panels: PanelRegistryEntry[];
  activePanel: SidebarPanelId;
  drawerOpen: boolean;
  layerManagerOpen: boolean;
  onToggleLayerManager: () => void;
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
      <div className="flex flex-col items-center gap-1.5 w-full px-1">
        {/* Independent Floating Layer Manager Trigger */}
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

        {/* Independent Bottom Drawing Bar Toggle (no sidebar drawer) */}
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

        {/* Workspace Panel Switchers */}
        {panels.map((entry) => {
          const panelId = entry.id as SidebarPanelId;
          const Icon = PANEL_ICONS[panelId];
          const isActive = drawerOpen && activePanel === panelId;
          const label = t(entry.titleI18nKey);

          return (
            <button
              key={panelId}
              type="button"
              onClick={() => onSelectPanel(panelId)}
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

        <div
          className="w-6 h-px bg-[var(--border-subtle)] my-1"
          aria-hidden="true"
        />

        {/* Map Interactive Functions */}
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

        <button
          type="button"
          onClick={() =>
            onChangePickMode(pickMode === 'pick_object' ? 'idle' : 'pick_object')
          }
          title={t('map.addObjectOnMapBtn')}
          aria-label={t('map.addObjectOnMapBtn')}
          aria-pressed={pickMode === 'pick_object'}
          className={`${iconBtnBase} ${
            pickMode === 'pick_object'
              ? 'bg-[var(--status-clear)] border-[var(--status-clear)] text-[var(--accent-primary-fg)]'
              : 'bg-transparent border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-subtle)]'
          }`}
        >
          <MapPinPlus className="w-4 h-4" />
        </button>

        <div
          className="w-6 h-px bg-[var(--border-subtle)] my-1"
          aria-hidden="true"
        />

        {/* Map View Toggles */}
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
