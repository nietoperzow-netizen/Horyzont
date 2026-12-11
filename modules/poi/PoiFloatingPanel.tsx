'use client';

import React, { useEffect, useMemo } from 'react';
import {
  AlertTriangle,
  Crosshair,
  EyeOff,
  Link2,
  LocateFixed,
  Lock,
  MapPin,
  MapPinned,
  Pencil,
  Plus,
  Search,
  Shield,
  Star,
  Trash2,
  Unlink,
  Users,
} from 'lucide-react';
import { updateUiLayoutPreferences } from '@/lib/adapters/uiLayoutStorage';
import { useI18n } from '@/lib/i18n';
import { HQ_DEFAULT_OP_TEAM_ID } from '@/lib/operation/operationManifest';
import {
  canEditPoiScope,
  resolvePoiState,
  sanitizeTeamId,
  type ResolvedPoiState,
} from '@/lib/poi/poiCatalog';
import { useAppStore } from '@/lib/store/appStore';
import type {
  MapObject,
  PoiItem,
  PoiScope,
  VectorLayer,
} from '@/lib/types/domain';
import { PanelFrame } from '@/components/panels/PanelFrame';
import { IconCloseButton } from '@/ui/IconCloseButton';
import { usePoiStore, type PoiPanelTab } from './usePoiStore';

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}`;
}

interface PoiCatalogContentProps {
  onClose?: () => void;
}

export function PoiCatalogContent({ onClose }: PoiCatalogContentProps) {
  const { t } = useI18n();

  const operationId = useAppStore((s) => s.operationId);
  const workspaceMode = useAppStore((s) => s.workspaceMode);
  const operatorIdentity = useAppStore((s) => s.operatorIdentity);
  const operationManifest = useAppStore((s) => s.operationManifest);
  const poiCatalogs = useAppStore((s) => s.poiCatalogs);
  const objects = useAppStore((s) => s.objects);
  const layers = useAppStore((s) => s.layers);
  const workspaceCommands = useAppStore((s) => s.workspaceCommands);

  const activeTab = usePoiStore((s) => s.activeTab);
  const setActiveTab = usePoiStore((s) => s.setActiveTab);
  const searchQuery = usePoiStore((s) => s.searchQuery);
  const setSearchQuery = usePoiStore((s) => s.setSearchQuery);
  const selectedPoiKey = usePoiStore((s) => s.selectedPoiKey);
  const setSelectedPoiKey = usePoiStore((s) => s.setSelectedPoiKey);
  const editorDraft = usePoiStore((s) => s.editorDraft);
  const setEditorDraft = usePoiStore((s) => s.setEditorDraft);
  const updateEditorDraft = usePoiStore((s) => s.updateEditorDraft);
  const favorites = usePoiStore((s) => s.favorites);
  const loadedOperationId = usePoiStore((s) => s.loadedOperationId);
  const syncOperationFavorites = usePoiStore((s) => s.syncOperationFavorites);
  const toggleFavoritePoi = usePoiStore((s) => s.toggleFavoritePoi);
  const removeFavorite = usePoiStore((s) => s.removeFavorite);
  const openNewCoordinateDraft = usePoiStore((s) => s.openNewCoordinateDraft);
  const openEditPoiDraft = usePoiStore((s) => s.openEditPoiDraft);

  // Sync per-operation personal favorites on mount/operation change
  useEffect(() => {
    if (operationId && loadedOperationId !== operationId) {
      syncOperationFavorites(operationId);
    }
  }, [loadedOperationId, operationId, syncOperationFavorites]);

  // Listen for map coordinate selection (`pick_poi`)
  useEffect(() => {
    const handlePickCoords = (ev: Event) => {
      const detail = (
        ev as CustomEvent<{ lat?: number; lon?: number; elevM?: number }>
      ).detail;
      if (
        detail &&
        typeof detail.lat === 'number' &&
        typeof detail.lon === 'number'
      ) {
        updateEditorDraft({ lat: detail.lat, lon: detail.lon });
      }
    };
    window.addEventListener('horizon:pick-poi-coords', handlePickCoords);
    return () =>
      window.removeEventListener('horizon:pick-poi-coords', handlePickCoords);
  }, [updateEditorDraft]);

  const objectsById = useMemo(() => {
    const map = new Map<string, MapObject>();
    for (const o of objects) {
      map.set(o.id, o);
    }
    return map;
  }, [objects]);

  const layersById = useMemo(() => {
    const map = new Map<string, VectorLayer>();
    for (const l of layers) {
      map.set(l.id, l);
    }
    return map;
  }, [layers]);

  const teamOptions = useMemo(
    () =>
      operationManifest.opTeams.filter(
        (team) =>
          team.id !== HQ_DEFAULT_OP_TEAM_ID &&
          team.uploadPolicy !== 'immutable'
      ),
    [operationManifest.opTeams]
  );

  const userTeamId = useMemo(() => {
    if (
      operatorIdentity.opTeamId &&
      operatorIdentity.opTeamId !== HQ_DEFAULT_OP_TEAM_ID
    ) {
      return sanitizeTeamId(operatorIdentity.opTeamId);
    }
    return sanitizeTeamId(teamOptions[0]?.id ?? 'zwiad');
  }, [operatorIdentity.opTeamId, teamOptions]);

  const resolvedHqPois = useMemo(
    () =>
      poiCatalogs.hq.map((item) =>
        resolvePoiState(item, objectsById, layersById)
      ),
    [layersById, objectsById, poiCatalogs.hq]
  );

  const allTeamPois = useMemo(() => {
    const list: PoiItem[] = [];
    for (const arr of Object.values(poiCatalogs.teams)) {
      list.push(...arr);
    }
    return list;
  }, [poiCatalogs.teams]);

  const resolvedTeamPois = useMemo(() => {
    const sourceItems =
      workspaceMode === 'hq_create'
        ? allTeamPois
        : poiCatalogs.teams[userTeamId] ?? [];
    return sourceItems.map((item) =>
      resolvePoiState(item, objectsById, layersById)
    );
  }, [allTeamPois, layersById, objectsById, poiCatalogs.teams, userTeamId, workspaceMode]);

  const poiById = useMemo(() => {
    const map = new Map<string, ResolvedPoiState>();
    for (const r of resolvedHqPois) map.set(r.item.id, r);
    for (const r of allTeamPois) {
      map.set(r.id, resolvePoiState(r, objectsById, layersById));
    }
    return map;
  }, [allTeamPois, layersById, objectsById, resolvedHqPois]);

  const favoritedPoiIds = useMemo(() => {
    const set = new Set<string>();
    for (const f of favorites) {
      if (f.targetType === 'poi') set.add(f.targetId);
    }
    return set;
  }, [favorites]);

  const resolvedFavorites = useMemo(() => {
    return favorites.map((fav) => {
      if (fav.targetType === 'object') {
        const obj = objectsById.get(fav.targetId) ?? null;
        if (!obj || obj.status === 'inactive') {
          return {
            fav,
            title: fav.cachedTitle,
            lat: fav.cachedLat,
            lon: fav.cachedLon,
            status: 'missing' as const,
            linkedObject: null as MapObject | null,
            linkedPoi: null as ResolvedPoiState | null,
          };
        }
        const layer = layersById.get(obj.layerId) ?? null;
        const hidden = layer ? !layer.visible : false;
        return {
          fav,
          title: (obj.horizonStyle?.textContent ?? obj.name).trim() || fav.cachedTitle,
          lat: obj.lat,
          lon: obj.lon,
          status: hidden ? ('layer_hidden' as const) : ('live' as const),
          linkedObject: obj,
          linkedPoi: null as ResolvedPoiState | null,
        };
      }
      const poiState = poiById.get(fav.targetId) ?? null;
      if (!poiState) {
        return {
          fav,
          title: fav.cachedTitle,
          lat: fav.cachedLat,
          lon: fav.cachedLon,
          status: 'missing' as const,
          linkedObject: null as MapObject | null,
          linkedPoi: null as ResolvedPoiState | null,
        };
      }
      return {
        fav,
        title: poiState.displayTitle,
        lat: poiState.lat,
        lon: poiState.lon,
        status:
          poiState.sourceStatus === 'layer_hidden'
            ? ('layer_hidden' as const)
            : poiState.sourceStatus === 'object_missing'
              ? ('missing' as const)
              : ('live' as const),
        linkedObject: poiState.linkedObject,
        linkedPoi: poiState,
      };
    });
  }, [favorites, layersById, objectsById, poiById]);

  const filteredPois = useMemo(() => {
    const list = activeTab === 'hq' ? resolvedHqPois : resolvedTeamPois;
    const q = searchQuery.trim().toLowerCase();
    return list
      .filter((entry) => {
        if (!q) return true;
        return (
          entry.displayTitle.toLowerCase().includes(q) ||
          entry.item.role.toLowerCase().includes(q) ||
          (entry.item.notesMd ?? '').toLowerCase().includes(q) ||
          entry.item.opTeamId.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const weight = { high: 0, normal: 1, low: 2 };
        const diff = weight[a.item.priority] - weight[b.item.priority];
        if (diff !== 0) return diff;
        return b.item.updatedAt.localeCompare(a.item.updatedAt);
      });
  }, [activeTab, resolvedHqPois, resolvedTeamPois, searchQuery]);

  const filteredFavorites = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return resolvedFavorites.filter((entry) => {
      if (!q) return true;
      return (
        entry.title.toLowerCase().includes(q) ||
        (entry.fav.note ?? '').toLowerCase().includes(q)
      );
    });
  }, [resolvedFavorites, searchQuery]);

  const canEditHqScope = canEditPoiScope({
    scope: 'hq',
    operatorOpTeamId: operatorIdentity.opTeamId,
    workspaceMode,
  });

  const canCreateInActiveTab =
    activeTab === 'hq'
      ? canEditHqScope
      : activeTab === 'team'
        ? canEditPoiScope({
            scope: 'team',
            targetOpTeamId: userTeamId,
            operatorOpTeamId: operatorIdentity.opTeamId,
            workspaceMode,
          })
        : false;

  const handleSubmitDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editorDraft) return;
    const cleanTitle = editorDraft.title.trim();
    if (!cleanTitle) return;
    if (!Number.isFinite(editorDraft.lat) || !Number.isFinite(editorDraft.lon)) {
      return;
    }

    const canWrite = canEditPoiScope({
      scope: editorDraft.scope,
      targetOpTeamId: editorDraft.opTeamId,
      operatorOpTeamId: operatorIdentity.opTeamId,
      workspaceMode,
    });
    if (!canWrite) return;

    const now = new Date().toISOString();
    const existingItem = editorDraft.id
      ? poiById.get(editorDraft.id)?.item ?? null
      : null;

    const nextItem: PoiItem = {
      id: editorDraft.id ?? makeId('poi'),
      scope: editorDraft.scope,
      opTeamId:
        editorDraft.scope === 'hq'
          ? HQ_DEFAULT_OP_TEAM_ID
          : sanitizeTeamId(editorDraft.opTeamId),
      title: cleanTitle,
      role: editorDraft.role.trim(),
      priority: editorDraft.priority,
      ...(editorDraft.notesMd.trim()
        ? { notesMd: editorDraft.notesMd.trim() }
        : {}),
      linkMode: editorDraft.linkMode,
      ...(editorDraft.linkMode === 'object' && editorDraft.linkedObjectId
        ? {
            linkedObjectId: editorDraft.linkedObjectId,
            linkedLayerId: editorDraft.linkedLayerId,
            fallbackName: editorDraft.fallbackName ?? cleanTitle,
          }
        : {}),
      lat: editorDraft.lat,
      lon: editorDraft.lon,
      createdAt: existingItem?.createdAt ?? now,
      updatedAt: now,
      authorUid: operatorIdentity.uid,
      authorName: operatorIdentity.displayName || operatorIdentity.uid,
    };

    workspaceCommands.upsertPoiItem(nextItem);
    if (
      !editorDraft.id &&
      editorDraft.isFavorite &&
      !favoritedPoiIds.has(nextItem.id)
    ) {
      toggleFavoritePoi(nextItem, nextItem.lat, nextItem.lon, operationId);
    }
    setActiveTab(nextItem.scope);
    setSelectedPoiKey(`poi:${nextItem.id}`);
    setEditorDraft(null);
    window.dispatchEvent(
      new CustomEvent('horizon:request-pick-mode', {
        detail: { mode: 'idle', onlyIfMode: 'pick_poi' },
      })
    );
    workspaceCommands.flyToCoords(nextItem.lat, nextItem.lon);
  };

  const isDraftFavorite = editorDraft
    ? editorDraft.id
      ? favoritedPoiIds.has(editorDraft.id)
      : Boolean(editorDraft.isFavorite)
    : false;
  const isDraftHighPriority = editorDraft?.priority === 'high';

  const tabItems: Array<{
    id: PoiPanelTab;
    label: string;
    count: number;
    icon: React.ReactNode;
  }> = [
    {
      id: 'hq',
      label: t('poi.tabHq'),
      count: resolvedHqPois.length,
      icon: <Shield className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: 'team',
      label: t('poi.tabTeam'),
      count: resolvedTeamPois.length,
      icon: <Users className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: 'favorites',
      label: t('poi.tabFavorites'),
      count: resolvedFavorites.length,
      icon: <Star className="w-3.5 h-3.5 shrink-0" />,
    },
  ];

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Optional Header when mounted outside PanelFrame */}
      {onClose && (
        <header className="shrink-0 px-3.5 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="font-[family-name:var(--font-display)] text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--text-primary)] truncate">
              {t('poi.title')}
            </div>
            <div className="text-[10px] font-mono text-[var(--text-muted)] truncate">
              {t('poi.subtitle')}
            </div>
          </div>
          <IconCloseButton onClick={onClose} label={t('app.closeLabel')} size="sm" />
        </header>
      )}

      {/* Scoped Collection Tabs: HQ · Team · Favorites */}
      <div
        role="tablist"
        aria-label={t('poi.tabsAriaLabel')}
        className="shrink-0 grid grid-cols-3 border-b border-[var(--border-subtle)] bg-[var(--canvas-bg)]"
      >
        {tabItems.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[44px] md:min-h-[38px] px-2 py-1.5 flex items-center justify-center gap-1.5 text-[11px] font-mono border-b-2 transition-colors cursor-pointer ${
                isActive
                  ? 'border-[var(--accent-primary)] bg-[var(--surface-primary)] text-[var(--text-primary)] font-medium'
                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
              }`}
            >
              {tab.icon}
              <span className="truncate">{tab.label}</span>
              <span className="tabular-nums text-[10px] text-[var(--text-subtle)]">
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search + Priority Filter + Add Button */}
      <div className="shrink-0 p-2.5 border-b border-[var(--border-subtle)] bg-[var(--surface-primary)] space-y-2">
        <div className="flex items-center gap-1.5">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('poi.searchPlaceholder')}
              aria-label={t('poi.searchPlaceholder')}
              className="w-full min-h-[44px] md:min-h-[34px] pl-8 pr-2.5 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>

          {canCreateInActiveTab && !editorDraft && (
            <button
              type="button"
              onClick={() =>
                openNewCoordinateDraft(
                  undefined,
                  activeTab === 'hq' ? 'hq' : 'team'
                )
              }
              className="min-h-[44px] md:min-h-[34px] px-2.5 py-1.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('poi.addBtn')}</span>
            </button>
          )}
        </div>

        {activeTab === 'hq' && !canEditHqScope && (
          <div className="text-[10px] font-mono text-[var(--text-muted)] flex items-center gap-1.5">
            <Lock className="w-3 h-3 shrink-0" />
            <span>{t('poi.hqReadonlyNotice')}</span>
          </div>
        )}
        {activeTab === 'favorites' && (
          <div className="text-[10px] font-mono text-[var(--text-muted)] flex items-center gap-1.5">
            <Star className="w-3 h-3 shrink-0" />
            <span>{t('poi.favoritesLocalNotice')}</span>
          </div>
        )}
      </div>

      {/* Inline Create / Edit Form for HQ & Team POIs */}
      {editorDraft && (
        <form
          onSubmit={handleSubmitDraft}
          className="shrink-0 p-3 border-b border-[var(--border-strong)] bg-[var(--canvas-bg)] space-y-2.5 max-h-[60%] overflow-y-auto"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-primary)] font-medium">
              {editorDraft.id ? t('poi.editFormTitle') : t('poi.createFormTitle')}
            </div>
            <IconCloseButton
              onClick={() => {
                setEditorDraft(null);
                window.dispatchEvent(
                  new CustomEvent('horizon:request-pick-mode', {
                    detail: { mode: 'idle', onlyIfMode: 'pick_poi' },
                  })
                );
              }}
              label={t('app.closeLabel')}
              size="sm"
            />
          </div>

          {/* Scope & Team Selector */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] font-mono text-[var(--text-muted)] mb-1">
                {t('poi.scopeLabel')}
              </label>
              <select
                value={editorDraft.scope}
                disabled={Boolean(editorDraft.id) || !canEditHqScope}
                onChange={(e) => {
                  const nextScope = e.target.value as PoiScope;
                  updateEditorDraft({
                    scope: nextScope,
                    opTeamId:
                      nextScope === 'hq' ? HQ_DEFAULT_OP_TEAM_ID : userTeamId,
                  });
                }}
                className="w-full min-h-[40px] md:min-h-[32px] px-2 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-xs text-[var(--text-primary)] disabled:opacity-60"
              >
                {canEditHqScope && (
                  <option value="hq">{t('poi.scopeHqOption')}</option>
                )}
                <option value="team">{t('poi.scopeTeamOption')}</option>
              </select>
            </div>

            {editorDraft.scope === 'team' && (
              <div>
                <label className="block text-[10px] font-mono text-[var(--text-muted)] mb-1">
                  {t('poi.teamLabel')}
                </label>
                <select
                  value={editorDraft.opTeamId}
                  disabled={Boolean(editorDraft.id) || !canEditHqScope}
                  onChange={(e) =>
                    updateEditorDraft({ opTeamId: e.target.value })
                  }
                  className="w-full min-h-[40px] md:min-h-[32px] px-2 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-xs text-[var(--text-primary)] disabled:opacity-60"
                >
                  {teamOptions.map((tm) => (
                    <option key={tm.id} value={tm.id}>
                      {tm.name}
                    </option>
                  ))}
                  {!teamOptions.some((tm) => tm.id === editorDraft.opTeamId) && (
                    <option value={editorDraft.opTeamId}>
                      {editorDraft.opTeamId}
                    </option>
                  )}
                </select>
              </div>
            )}
          </div>

          {/* Link mode banner */}
          <div className="px-2.5 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] flex items-center justify-between gap-2 text-[11px] font-mono text-[var(--text-muted)]">
            <span className="flex items-center gap-1.5 min-w-0 truncate">
              {editorDraft.linkMode === 'object' ? (
                <>
                  <Link2 className="w-3.5 h-3.5 text-[var(--accent-cyan)] shrink-0" />
                  <span className="truncate">
                    {t('poi.linkedToObject')} ·{' '}
                    {editorDraft.fallbackName ?? editorDraft.linkedObjectId}
                  </span>
                </>
              ) : (
                <>
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('poi.standaloneCoordsMode')}</span>
                </>
              )}
            </span>
            {editorDraft.linkMode === 'object' ? (
              <button
                type="button"
                onClick={() =>
                  updateEditorDraft({
                    linkMode: 'coordinates',
                    linkedObjectId: undefined,
                    linkedLayerId: undefined,
                  })
                }
                className="min-h-[44px] md:min-h-0 px-1.5 text-[10px] text-[var(--text-primary)] hover:underline shrink-0 cursor-pointer flex items-center gap-1"
              >
                <Unlink className="w-3 h-3" />
                <span>{t('poi.detachBtn')}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  window.dispatchEvent(
                    new CustomEvent('horizon:request-pick-mode', {
                      detail: { mode: 'pick_poi' },
                    })
                  );
                }}
                className="min-h-[44px] md:min-h-0 px-1.5 text-[10px] text-[var(--accent-cyan)] hover:underline shrink-0 cursor-pointer flex items-center gap-1"
              >
                <Crosshair className="w-3 h-3" />
                <span>{t('poi.pickOnMapBtn')}</span>
              </button>
            )}
          </div>

          {/* Title */}
          <div>
            <label className="block text-[10px] font-mono text-[var(--text-muted)] mb-1">
              {t('poi.fieldTitle')}
            </label>
            <input
              type="text"
              required
              value={editorDraft.title}
              onChange={(e) => updateEditorDraft({ title: e.target.value })}
              placeholder={t('poi.fieldTitlePlaceholder')}
              className="w-full min-h-[44px] md:min-h-[32px] px-2.5 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>

          {/* Role */}
          <div>
            <label className="block text-[10px] font-mono text-[var(--text-muted)] mb-1">
              {t('poi.fieldRole')}
            </label>
            <input
              type="text"
              value={editorDraft.role}
              onChange={(e) => updateEditorDraft({ role: e.target.value })}
              placeholder={t('poi.fieldRolePlaceholder')}
              className="w-full min-h-[44px] md:min-h-[32px] px-2.5 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
          </div>

          {/* Coordinates (editable & draggable on map for standalone points) */}
          {editorDraft.linkMode === 'coordinates' && (
            <div className="space-y-1.5">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-mono text-[var(--text-muted)] mb-1">
                    {t('poi.latLabel')}
                  </label>
                  <input
                    type="number"
                    step="0.00001"
                    value={Number.isFinite(editorDraft.lat) ? editorDraft.lat : 0}
                    onChange={(e) =>
                      updateEditorDraft({ lat: parseFloat(e.target.value) })
                    }
                    className="w-full min-h-[44px] md:min-h-[30px] px-2 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] font-mono tabular-nums text-xs text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono text-[var(--text-muted)] mb-1">
                    {t('poi.lonLabel')}
                  </label>
                  <input
                    type="number"
                    step="0.00001"
                    value={Number.isFinite(editorDraft.lon) ? editorDraft.lon : 0}
                    onChange={(e) =>
                      updateEditorDraft({ lon: parseFloat(e.target.value) })
                    }
                    className="w-full min-h-[44px] md:min-h-[30px] px-2 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] font-mono tabular-nums text-xs text-[var(--text-primary)]"
                  />
                </div>
              </div>
              <p className="text-[10px] font-mono text-[var(--text-muted)] leading-snug">
                {t('poi.dragDraftHint')}
              </p>
            </div>
          )}

          {/* Notes */}
          <div>
            <label className="block text-[10px] font-mono text-[var(--text-muted)] mb-1">
              {t('poi.fieldNotes')}
            </label>
            <textarea
              rows={2}
              value={editorDraft.notesMd}
              onChange={(e) => updateEditorDraft({ notesMd: e.target.value })}
              placeholder={t('poi.fieldNotesPlaceholder')}
              className="w-full px-2.5 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)] resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => {
                if (editorDraft.id) {
                  const existing = poiById.get(editorDraft.id)?.item;
                  if (existing) {
                    toggleFavoritePoi(
                      existing,
                      editorDraft.lat,
                      editorDraft.lon,
                      operationId
                    );
                  }
                } else {
                  updateEditorDraft({ isFavorite: !editorDraft.isFavorite });
                }
              }}
              title={
                isDraftFavorite
                  ? t('poi.removeFavoriteBtn')
                  : t('poi.addFavoriteBtn')
              }
              aria-label={
                isDraftFavorite
                  ? t('poi.removeFavoriteBtn')
                  : t('poi.addFavoriteBtn')
              }
              aria-pressed={isDraftFavorite}
              className={`min-w-[44px] min-h-[44px] md:min-w-[32px] md:min-h-[32px] rounded-[6px] border flex items-center justify-center cursor-pointer transition-colors shrink-0 ${
                isDraftFavorite
                  ? 'border-[var(--status-warning)] bg-[var(--status-warning)]/10 text-[var(--status-warning)]'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-primary)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)]'
              }`}
            >
              <Star
                className={`w-4 h-4 shrink-0 ${isDraftFavorite ? 'fill-current' : ''}`}
              />
            </button>

            <button
              type="button"
              onClick={() =>
                updateEditorDraft({
                  priority: isDraftHighPriority ? 'normal' : 'high',
                })
              }
              title={t('poi.toggleHighPriorityBtn')}
              aria-label={t('poi.toggleHighPriorityBtn')}
              aria-pressed={isDraftHighPriority}
              className={`min-w-[44px] min-h-[44px] md:min-w-[32px] md:min-h-[32px] rounded-[6px] border flex items-center justify-center cursor-pointer transition-colors shrink-0 ${
                isDraftHighPriority
                  ? 'border-[var(--status-blocked)] bg-[var(--status-blocked)]/10 text-[var(--status-blocked)]'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-primary)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)]'
              }`}
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                setEditorDraft(null);
                window.dispatchEvent(
                  new CustomEvent('horizon:request-pick-mode', {
                    detail: { mode: 'idle', onlyIfMode: 'pick_poi' },
                  })
                );
              }}
              className="min-h-[44px] md:min-h-[32px] px-3 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer whitespace-nowrap shrink-0"
            >
              {t('poi.cancelBtn')}
            </button>
            <button
              type="submit"
              className="min-h-[44px] md:min-h-[32px] px-3 py-1 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
            >
              {t('poi.saveBtn')}
            </button>
          </div>
        </form>
      )}

      {/* List Area */}
      <div className="flex-1 min-h-0 overflow-y-auto bg-[var(--surface-primary)] divide-y divide-[var(--border-subtle)]">
        {activeTab === 'favorites' ? (
          filteredFavorites.length === 0 ? (
            <div className="p-5 text-center space-y-2">
              <Star className="w-6 h-6 text-[var(--text-subtle)] mx-auto" />
              <div className="text-xs font-medium text-[var(--text-primary)]">
                {t('poi.emptyFavoritesTitle')}
              </div>
              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                {t('poi.emptyFavoritesBody')}
              </p>
            </div>
          ) : (
            filteredFavorites.map((entry) => {
              const key = `fav:${entry.fav.id}`;
              const poiKey = entry.linkedPoi
                ? `poi:${entry.linkedPoi.item.id}`
                : null;
              const isSelected =
                selectedPoiKey === key ||
                (poiKey !== null && selectedPoiKey === poiKey);
              return (
                <div
                  key={entry.fav.id}
                  className={`p-3 transition-colors ${
                    isSelected
                      ? 'bg-[var(--canvas-bg)]'
                      : 'hover:bg-[var(--surface-hover)]/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (entry.fav.targetType === 'poi' && entry.linkedPoi) {
                          setSelectedPoiKey(`poi:${entry.linkedPoi.item.id}`);
                          workspaceCommands.flyToCoords(entry.lat, entry.lon);
                        } else if (entry.linkedObject) {
                          setSelectedPoiKey(key);
                          workspaceCommands.focusObject(entry.linkedObject, {
                            flyTo: true,
                          });
                        } else {
                          setSelectedPoiKey(key);
                          useAppStore.getState().releaseInspector('poi');
                          workspaceCommands.flyToCoords(entry.lat, entry.lon);
                        }
                      }}
                      className="min-w-0 flex-1 text-left cursor-pointer space-y-1"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Star className="w-3.5 h-3.5 text-[var(--status-warning)] fill-current shrink-0" />
                        <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                          {entry.title}
                        </span>
                      </div>
                      <div className="text-[10px] font-mono tabular-nums text-[var(--text-muted)] flex flex-wrap items-center gap-1">
                        <span>
                          {entry.fav.targetType === 'object'
                            ? t('poi.sourceTypeObject')
                            : entry.fav.poiScope === 'hq'
                              ? t('poi.sourceTypeHqPoi')
                              : t('poi.sourceTypeTeamPoi')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {entry.lat.toFixed(4)}, {entry.lon.toFixed(4)}
                        </span>
                        {entry.status === 'layer_hidden' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-0.5 text-[var(--status-warning)]">
                              <EyeOff className="w-3 h-3" />
                              {t('poi.statusLayerHidden')}
                            </span>
                          </>
                        )}
                        {entry.status === 'missing' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-0.5 text-[var(--status-blocked)]">
                              <AlertTriangle className="w-3 h-3" />
                              {t('poi.statusSourceMissing')}
                            </span>
                          </>
                        )}
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (entry.fav.targetType === 'poi' && entry.linkedPoi) {
                            setSelectedPoiKey(`poi:${entry.linkedPoi.item.id}`);
                          } else {
                            setSelectedPoiKey(key);
                          }
                          workspaceCommands.flyToCoords(entry.lat, entry.lon);
                        }}
                        title={t('poi.centerBtn')}
                        aria-label={t('poi.centerBtn')}
                        className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-7 md:h-7 rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer"
                      >
                        <LocateFixed className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFavorite(entry.fav.id, operationId)}
                        title={t('poi.removeFavoriteBtn')}
                        aria-label={t('poi.removeFavoriteBtn')}
                        className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-7 md:h-7 rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--status-blocked)] hover:bg-[var(--surface-hover)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )
        ) : filteredPois.length === 0 ? (
          <div className="p-5 text-center space-y-2">
            <MapPinned className="w-6 h-6 text-[var(--text-subtle)] mx-auto" />
            <div className="text-xs font-medium text-[var(--text-primary)]">
              {activeTab === 'hq'
                ? t('poi.emptyHqTitle')
                : t('poi.emptyTeamTitle')}
            </div>
            <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
              {activeTab === 'hq'
                ? t('poi.emptyHqBody')
                : t('poi.emptyTeamBody')}
            </p>
            {canCreateInActiveTab && !editorDraft && (
              <button
                type="button"
                onClick={() =>
                  openNewCoordinateDraft(
                    undefined,
                    activeTab === 'hq' ? 'hq' : 'team'
                  )
                }
                className="min-h-[44px] md:min-h-[34px] mx-auto px-3 py-1.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('poi.addFirstBtn')}</span>
              </button>
            )}
          </div>
        ) : (
          filteredPois.map((resolved) => {
            const { item } = resolved;
            const key = `poi:${item.id}`;
            const isSelected = selectedPoiKey === key;
            const isFav = favoritedPoiIds.has(item.id);
            const editable = canEditPoiScope({
              scope: item.scope,
              targetOpTeamId: item.opTeamId,
              operatorOpTeamId: operatorIdentity.opTeamId,
              workspaceMode,
            });

            return (
              <div
                key={item.id}
                className={`p-3 transition-colors space-y-1.5 ${
                  isSelected
                    ? 'bg-[var(--canvas-bg)]'
                    : 'hover:bg-[var(--surface-hover)]/60'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPoiKey(key);
                      workspaceCommands.flyToCoords(resolved.lat, resolved.lon);
                    }}
                    className="min-w-0 flex-1 text-left cursor-pointer space-y-1"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      {item.linkMode === 'object' ? (
                        <Link2 className="w-3.5 h-3.5 text-[var(--accent-cyan)] shrink-0" />
                      ) : (
                        <MapPin className="w-3.5 h-3.5 text-[var(--text-primary)] shrink-0" />
                      )}
                      <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                        {resolved.displayTitle}
                      </span>
                      {item.priority === 'high' && (
                        <AlertTriangle
                          className="w-3.5 h-3.5 text-[var(--status-blocked)] shrink-0"
                          aria-label={t('poi.priorityHigh')}
                        />
                      )}
                    </div>

                    <div className="text-[10px] font-mono tabular-nums text-[var(--text-muted)] flex flex-wrap items-center gap-1">
                      {item.role && (
                        <>
                          <span className="text-[var(--text-secondary)]">
                            {item.role}
                          </span>
                          <span aria-hidden="true">·</span>
                        </>
                      )}
                      {item.scope === 'team' && (
                        <>
                          <span>{item.opTeamId}</span>
                          <span aria-hidden="true">·</span>
                        </>
                      )}
                      <span>
                        {resolved.lat.toFixed(4)}, {resolved.lon.toFixed(4)}
                      </span>
                    </div>

                    {resolved.sourceStatus === 'layer_hidden' && (
                      <div className="text-[10px] font-mono text-[var(--status-warning)] flex items-center gap-1">
                        <EyeOff className="w-3 h-3 shrink-0" />
                        <span>{t('poi.statusLayerHidden')}</span>
                      </div>
                    )}
                    {resolved.sourceStatus === 'object_missing' && (
                      <div className="text-[10px] font-mono text-[var(--status-blocked)] flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        <span>{t('poi.statusSourceMissing')}</span>
                      </div>
                    )}
                    {item.notesMd && (
                      <p className="text-[11px] text-[var(--text-secondary)] line-clamp-2">
                        {item.notesMd}
                      </p>
                    )}
                  </button>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        toggleFavoritePoi(
                          item,
                          resolved.lat,
                          resolved.lon,
                          operationId
                        )
                      }
                      title={
                        isFav
                          ? t('poi.removeFavoriteBtn')
                          : t('poi.addFavoriteBtn')
                      }
                      aria-label={
                        isFav
                          ? t('poi.removeFavoriteBtn')
                          : t('poi.addFavoriteBtn')
                      }
                      aria-pressed={isFav}
                      className={`min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-7 md:h-7 rounded-[6px] flex items-center justify-center cursor-pointer transition-colors ${
                        isFav
                          ? 'text-[var(--status-warning)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                      }`}
                    >
                      <Star
                        className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`}
                      />
                    </button>

                    {editable ? (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditPoiDraft(item)}
                          title={t('poi.editBtn')}
                          aria-label={t('poi.editBtn')}
                          className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-7 md:h-7 rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            workspaceCommands.deletePoiItem(
                              item.scope,
                              item.opTeamId,
                              item.id
                            );
                            if (selectedPoiKey === key) {
                              setSelectedPoiKey(null);
                            }
                          }}
                          title={t('poi.deleteBtn')}
                          aria-label={t('poi.deleteBtn')}
                          className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-7 md:h-7 rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--status-blocked)] hover:bg-[var(--surface-hover)] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    ) : item.scope === 'hq' ? (
                      <span
                        title={t('poi.hqReadonlyNotice')}
                        aria-label={t('poi.hqLockedLabel')}
                        className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-7 md:h-7 rounded-[6px] flex items-center justify-center text-[var(--text-subtle)]"
                      >
                        <Lock className="w-3.5 h-3.5" />
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

interface PoiFloatingPanelProps {
  drawerOpen: boolean;
  layerManagerOpen: boolean;
}

/**
 * Floating POI Catalog container anchored inside `main_stage` (matching Outliner warstw).
 * Because the inner view (`PoiCatalogContent`) is decoupled, moving POI to a side drawer
 * only requires rendering `<PoiCatalogContent />` inside `left_rail`.
 */
export function PoiFloatingPanel({
  drawerOpen,
  layerManagerOpen,
}: PoiFloatingPanelProps) {
  const { t } = useI18n();
  const offsetClass =
    layerManagerOpen && !drawerOpen ? 'left-3 xl:left-[408px]' : 'left-3';

  return (
    <PanelFrame
      panelId="floating_poi_panel"
      variant="floating"
      title={t('poi.title')}
      subtitle={t('poi.subtitle')}
      onClose={() => updateUiLayoutPreferences({ poiPanelOpen: false })}
      closeLabel={t('app.closeLabel')}
      scrollable={false}
      bodyClassName="flex-1 min-h-0 flex flex-col"
      className={`absolute top-3 ${offsetClass} z-[22] w-[392px] max-w-[calc(100%-24px)] max-h-[calc(100%-24px)]`}
    >
      <PoiCatalogContent />
    </PanelFrame>
  );
}
