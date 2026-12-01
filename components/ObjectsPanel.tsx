'use client';

import React, { useState } from 'react';
import {
  Crosshair,
  Eye,
  LocateFixed,
  Lock,
  MapPinPlus,
  Pencil,
  Trash2,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type { MapObject, MapObjectKind, VectorLayer } from '@/lib/types/domain';
import { PanelFrame } from './panels/PanelFrame';

interface ObjectsPanelProps {
  objects: MapObject[];
  layers: VectorLayer[];
  activeLayerId: string;
  selectedObjectId: string | null;
  draftCoords: { lat: number; lon: number; groundElevationM: number } | null;
  onClearDraftCoords: () => void;
  onStartPickObjectOnMap: () => void;
  onSaveObject: (
    data: Omit<MapObject, 'id' | 'updatedAt' | 'syncStatus' | 'authorId' | 'layerId'>,
    existingId?: string
  ) => void;
  onDeleteObject: (id: string) => void;
  onUseAsObserver: (obj: MapObject) => void;
  onCheckLosToObject: (obj: MapObject) => void;
  onCenterOnObject: (obj: MapObject) => void;
}

const KIND_INDICATOR: Record<MapObjectKind, string> = {
  observation_post: 'text-[var(--text-primary)] font-medium',
  relay: 'text-[var(--accent-cyan)]',
  landmark: 'text-[var(--text-muted)]',
  hazard: 'text-[var(--status-blocked)]',
};

interface ObjectEditorFormProps {
  initialObject: MapObject | null;
  draftCoords: { lat: number; lon: number; groundElevationM: number } | null;
  onSubmit: (
    data: Omit<MapObject, 'id' | 'updatedAt' | 'syncStatus' | 'authorId' | 'layerId'>,
    existingId?: string
  ) => void;
  onCancel: () => void;
}

function ObjectEditorForm({
  initialObject,
  draftCoords,
  onSubmit,
  onCancel,
}: ObjectEditorFormProps) {
  const { t } = useI18n();

  const [name, setName] = useState(initialObject?.name ?? '');
  const [kind, setKind] = useState<MapObjectKind>(
    initialObject?.kind ?? 'observation_post'
  );
  const [lat, setLat] = useState(
    initialObject?.lat ??
      (draftCoords ? Number(draftCoords.lat.toFixed(5)) : 49.4235)
  );
  const [lon, setLon] = useState(
    initialObject?.lon ??
      (draftCoords ? Number(draftCoords.lon.toFixed(5)) : 20.9035)
  );
  const [groundElevationM] = useState(
    initialObject?.groundElevationM ?? draftCoords?.groundElevationM ?? 850
  );
  const [heightOffsetM, setHeightOffsetM] = useState(
    initialObject?.heightOffsetM ?? 0
  );
  const [notesMd, setNotesMd] = useState(initialObject?.notesMd ?? '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSubmit(
      {
        name: name.trim(),
        kind,
        lat: Number(lat),
        lon: Number(lon),
        groundElevationM: Number(groundElevationM),
        heightOffsetM: Number(heightOffsetM) || 0,
        notesMd,
      },
      initialObject?.id
    );
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="p-3.5 bg-[var(--canvas-bg)] border border-[var(--border-strong)] rounded-[6px] space-y-3"
    >
      <div className="font-mono text-[11px] font-medium uppercase tracking-[0.071em] text-[var(--text-primary)]">
        {initialObject ? t('objects.editObject') : t('objects.addNew')}
      </div>

      <label className="block space-y-1">
        <span className="text-xs text-[var(--text-muted)]">{t('objects.name')}</span>
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
        />
      </label>

      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1">
          <span className="text-xs text-[var(--text-muted)]">{t('objects.kind')}</span>
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as MapObjectKind)}
            className="w-full bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
          >
            <option value="observation_post">
              {t('objects.kinds.observation_post')}
            </option>
            <option value="relay">{t('objects.kinds.relay')}</option>
            <option value="landmark">{t('objects.kinds.landmark')}</option>
            <option value="hazard">{t('objects.kinds.hazard')}</option>
          </select>
        </label>

        <label className="space-y-1">
          <span className="text-xs text-[var(--text-muted)]">
            {t('objects.heightOffset')}
          </span>
          <input
            type="number"
            step="0.5"
            value={heightOffsetM}
            onChange={(e) => setHeightOffsetM(Number(e.target.value) || 0)}
            className="w-full bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
          />
        </label>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1">
          <span className="text-xs text-[var(--text-muted)]">{t('objects.lat')}</span>
          <input
            type="number"
            step="0.00001"
            value={lat}
            onChange={(e) => setLat(Number(e.target.value))}
            className="w-full bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
          />
        </label>
        <label className="space-y-1">
          <span className="text-xs text-[var(--text-muted)]">{t('objects.lon')}</span>
          <input
            type="number"
            step="0.00001"
            value={lon}
            onChange={(e) => setLon(Number(e.target.value))}
            className="w-full bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
          />
        </label>
      </div>

      <label className="block space-y-1">
        <span className="text-xs text-[var(--text-muted)]">{t('objects.notesMd')}</span>
        <textarea
          rows={3}
          value={notesMd}
          onChange={(e) => setNotesMd(e.target.value)}
          className="w-full bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
        />
      </label>

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer"
        >
          {t('objects.cancel')}
        </button>
        <button
          type="submit"
          className="px-3.5 py-1.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-xs font-normal cursor-pointer"
        >
          {t('objects.save')}
        </button>
      </div>
    </form>
  );
}

export function ObjectsPanel({
  objects,
  layers,
  activeLayerId,
  selectedObjectId,
  draftCoords,
  onClearDraftCoords,
  onStartPickObjectOnMap,
  onSaveObject,
  onDeleteObject,
  onUseAsObserver,
  onCheckLosToObject,
  onCenterOnObject,
}: ObjectsPanelProps) {
  const { t } = useI18n();
  const [editingObject, setEditingObject] = useState<MapObject | null>(null);

  const activeLayer =
    layers.find((l) => l.id === activeLayerId) ?? layers[0] ?? null;
  const activeLayerLocked = Boolean(activeLayer?.locked);

  const editingLayer = editingObject
    ? layers.find((l) => l.id === editingObject.layerId)
    : activeLayer;
  const editingLocked = Boolean(editingLayer?.locked);

  const formOpen = Boolean((draftCoords || editingObject) && !editingLocked);
  const formKey = draftCoords
    ? `draft-${draftCoords.lat}-${draftCoords.lon}`
    : editingObject
      ? `edit-${editingObject.id}`
      : 'closed';

  return (
    <PanelFrame
      panelId="objects"
      title={t('objects.sectionTitle')}
      headerRight={
        <button
          type="button"
          disabled={activeLayerLocked}
          onClick={() => {
            if (activeLayerLocked) return;
            setEditingObject(null);
            onStartPickObjectOnMap();
          }}
          className="min-h-[36px] md:min-h-0 flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-45 disabled:cursor-not-allowed text-[var(--accent-primary-fg)] text-[11px] font-normal transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <MapPinPlus className="w-3.5 h-3.5" />
          <span>{t('objects.addNew')}</span>
        </button>
      }
    >
      <div className="space-y-4">
        {activeLayer && (
          <div className="px-3 py-2 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] space-y-1">
            <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
              <span className="text-[var(--text-muted)] shrink-0">
                {t('layers.activeLayerLabel')}:
              </span>
              <span className="text-[var(--text-primary)] truncate flex items-center gap-1">
                {activeLayer.locked && (
                  <Lock className="w-3 h-3 text-[var(--status-warning)] shrink-0" />
                )}
                <span className="truncate">{activeLayer.name}</span>
                <span aria-hidden="true" className="text-[var(--text-subtle)]">
                  ·
                </span>
                <span className="text-[var(--text-muted)] truncate">
                  {activeLayer.fileName}
                </span>
              </span>
            </div>
            {activeLayerLocked && (
              <p className="text-[11px] text-[var(--status-warning)] leading-snug">
                {t('layers.lockedNotice')}
              </p>
            )}
          </div>
        )}

        {formOpen && (
          <ObjectEditorForm
            key={formKey}
            initialObject={draftCoords ? null : editingObject}
            draftCoords={draftCoords}
            onSubmit={(data, existingId) => {
              onSaveObject(data, existingId);
              setEditingObject(null);
              onClearDraftCoords();
            }}
            onCancel={() => {
              setEditingObject(null);
              onClearDraftCoords();
            }}
          />
        )}

        {objects.length === 0 ? (
          <div className="p-4 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] text-xs text-[var(--text-muted)] text-center">
            {t('objects.empty')}
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-[6px] bg-[var(--surface-primary)] overflow-hidden">
            {objects.map((obj) => {
              const isSelected = obj.id === selectedObjectId;
              const objLayer = layers.find((l) => l.id === obj.layerId);
              const isLayerLocked = Boolean(objLayer?.locked);

              return (
                <div
                  key={obj.id}
                  className={`p-3.5 space-y-2 transition-colors ${
                    isSelected
                      ? 'bg-[var(--canvas-bg)]'
                      : 'hover:bg-[var(--canvas-bg)]/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                        {obj.name}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span className={KIND_INDICATOR[obj.kind]}>
                          {t(`objects.kinds.${obj.kind}`)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {obj.groundElevationM} m
                          {obj.heightOffsetM !== 0
                            ? ` (${obj.heightOffsetM > 0 ? '+' : ''}${obj.heightOffsetM} m)`
                            : ''}
                        </span>
                        {objLayer && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono truncate max-w-[140px]">
                              {objLayer.fileName}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-[var(--status-clear)]">
                          {t(`status.${obj.syncStatus}`)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {isLayerLocked ? (
                        <span
                          title={t('layers.lockedShort')}
                          className="p-1.5 text-[var(--status-warning)]"
                        >
                          <Lock className="w-3.5 h-3.5" />
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              onClearDraftCoords();
                              setEditingObject(obj);
                            }}
                            title={t('objects.editObject')}
                            className="min-w-[36px] min-h-[36px] md:min-w-0 md:min-h-0 p-1.5 rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteObject(obj.id)}
                            title={t('objects.delete')}
                            className="min-w-[36px] min-h-[36px] md:min-w-0 md:min-h-0 p-1.5 rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--status-blocked)] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {obj.notesMd.trim() && (
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                      {obj.notesMd}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1 font-mono">
                    <button
                      type="button"
                      onClick={() => onUseAsObserver(obj)}
                      className="flex items-center gap-1 text-[11px] text-[var(--text-primary)] hover:underline cursor-pointer"
                    >
                      <Eye className="w-3 h-3" />
                      <span>{t('objects.useAsObserver')}</span>
                    </button>
                    <span className="text-[var(--border-subtle)]" aria-hidden="true">
                      ·
                    </span>
                    <button
                      type="button"
                      onClick={() => onCheckLosToObject(obj)}
                      className="flex items-center gap-1 text-[11px] text-[var(--accent-cyan)] hover:underline cursor-pointer"
                    >
                      <Crosshair className="w-3 h-3" />
                      <span>{t('objects.checkLosFromActive')}</span>
                    </button>
                    <span className="text-[var(--border-subtle)]" aria-hidden="true">
                      ·
                    </span>
                    <button
                      type="button"
                      onClick={() => onCenterOnObject(obj)}
                      className="flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <LocateFixed className="w-3 h-3" />
                      <span>{t('objects.centerMap')}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </PanelFrame>
  );
}
