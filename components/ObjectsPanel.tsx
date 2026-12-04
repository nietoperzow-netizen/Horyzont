'use client';

import React, { useState } from 'react';
import {
  Archive,
  Check,
  Crosshair,
  Eye,
  LocateFixed,
  Lock,
  MapPinPlus,
  Move,
  Pencil,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { getLayerEditPermission } from '@/lib/operation/operationManifest';
import type {
  MapObject,
  MapObjectKind,
  OperatorIdentity,
  VectorLayer,
  WorkspaceMode,
} from '@/lib/types/domain';
import { PanelFrame } from './panels/PanelFrame';

type ObjectFormPayload = Pick<
  MapObject,
  'name' | 'kind' | 'lat' | 'lon' | 'groundElevationM' | 'heightOffsetM' | 'notesMd'
>;

interface ObjectsPanelProps {
  objects: MapObject[];
  layers: VectorLayer[];
  activeLayerId: string;
  editingLayerId: string | null;
  movingObjectId: string | null;
  selectedObjectId: string | null;
  showInactive: boolean;
  workspaceMode: WorkspaceMode;
  operatorIdentity: OperatorIdentity;
  draftCoords: { lat: number; lon: number; groundElevationM: number } | null;
  onToggleShowInactive: () => void;
  onClearDraftCoords: () => void;
  onStartPickObjectOnMap: () => void;
  onQuickCreateOwnLayer: () => void;
  onStartEditLayer: (layerId: string) => void;
  onCommitEditLayer: () => void;
  onDiscardEditLayer: () => void;
  onStartMoveObjectOnMap: (obj: MapObject) => void;
  onSaveObject: (data: ObjectFormPayload, existingId?: string) => void;
  onToggleObjectStatus: (id: string) => void;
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
  onSubmit: (data: ObjectFormPayload, existingId?: string) => void;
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
          className="w-full min-h-[40px] md:min-h-0 bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
        />
      </label>

      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1">
          <span className="text-xs text-[var(--text-muted)]">{t('objects.kind')}</span>
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as MapObjectKind)}
            className="w-full min-h-[40px] md:min-h-0 bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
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
            className="w-full min-h-[40px] md:min-h-0 bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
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
            className="w-full min-h-[40px] md:min-h-0 bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
          />
        </label>
        <label className="space-y-1">
          <span className="text-xs text-[var(--text-muted)]">{t('objects.lon')}</span>
          <input
            type="number"
            step="0.00001"
            value={lon}
            onChange={(e) => setLon(Number(e.target.value))}
            className="w-full min-h-[40px] md:min-h-0 bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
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
          className="min-h-[40px] md:min-h-0 px-3 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer"
        >
          {t('objects.cancel')}
        </button>
        <button
          type="submit"
          className="min-h-[40px] md:min-h-0 px-3.5 py-1.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-xs font-normal cursor-pointer"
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
  editingLayerId,
  movingObjectId,
  selectedObjectId,
  showInactive,
  workspaceMode,
  operatorIdentity,
  draftCoords,
  onToggleShowInactive,
  onClearDraftCoords,
  onStartPickObjectOnMap,
  onQuickCreateOwnLayer,
  onStartEditLayer,
  onCommitEditLayer,
  onDiscardEditLayer,
  onStartMoveObjectOnMap,
  onSaveObject,
  onToggleObjectStatus,
  onDeleteObject,
  onUseAsObserver,
  onCheckLosToObject,
  onCenterOnObject,
}: ObjectsPanelProps) {
  const { t } = useI18n();
  const [editingObject, setEditingObject] = useState<MapObject | null>(null);

  const activeLayer =
    layers.find((l) => l.id === activeLayerId) ?? layers[0] ?? null;
  const activeLayerPermission = activeLayer
    ? getLayerEditPermission(activeLayer, operatorIdentity.uid, workspaceMode)
    : null;
  const activeLayerEditable = Boolean(activeLayerPermission?.editable);
  const activeLayerEditing = Boolean(
    activeLayer && activeLayerEditable && activeLayer.id === editingLayerId
  );
  const anotherLayerEditing = Boolean(
    editingLayerId && activeLayer && editingLayerId !== activeLayer.id
  );
  const editingSessionLayer = editingLayerId
    ? layers.find((l) => l.id === editingLayerId) ?? null
    : null;

  const targetObjectEditable = editingObject
    ? editingObject.layerId === editingLayerId
    : activeLayerEditing;

  const formOpen = Boolean((draftCoords || editingObject) && targetObjectEditable);
  const formKey = draftCoords
    ? `draft-${draftCoords.lat}-${draftCoords.lon}`
    : editingObject
      ? `edit-${editingObject.id}`
      : 'closed';

  const inactiveCount = objects.filter((o) => o.status === 'inactive').length;
  const displayedObjects = showInactive
    ? objects
    : objects.filter((o) => o.status !== 'inactive');

  return (
    <PanelFrame
      panelId="objects"
      title={t('objects.sectionTitle')}
      headerRight={
        <button
          type="button"
          disabled={!activeLayerEditing}
          onClick={() => {
            if (!activeLayerEditing) return;
            setEditingObject(null);
            onStartPickObjectOnMap();
          }}
          className="min-h-[38px] md:min-h-0 flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-45 disabled:cursor-not-allowed text-[var(--accent-primary-fg)] text-[11px] font-normal transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <MapPinPlus className="w-3.5 h-3.5" />
          <span>{t('objects.addNew')}</span>
        </button>
      }
    >
      <div className="space-y-4">
        {/* Active Layer & Draft Edit Session Banner */}
        {activeLayer && (
          <div
            className={`px-3 py-2.5 bg-[var(--canvas-bg)] border rounded-[6px] space-y-2 ${
              activeLayerEditing
                ? 'border-[var(--status-clear)]'
                : 'border-[var(--border-subtle)]'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
              <span className="text-[var(--text-muted)] shrink-0">
                {t('layers.activeLayerLabel')}:
              </span>
              <span className="text-[var(--text-primary)] truncate flex items-center gap-1">
                {!activeLayerEditing && (
                  <Lock className="w-3 h-3 text-[var(--status-warning)] shrink-0" />
                )}
                <span className="truncate font-medium">{activeLayer.name}</span>
                <span aria-hidden="true" className="text-[var(--text-subtle)]">
                  ·
                </span>
                <span className="text-[var(--text-muted)] truncate">
                  {activeLayer.author.displayName}
                </span>
                <span aria-hidden="true" className="text-[var(--text-subtle)]">
                  ·
                </span>
                <span className="tabular-nums text-[var(--text-muted)]">
                  {t('layers.revisionPrefix')}
                  {activeLayer.revision}
                </span>
              </span>
            </div>

            {activeLayerEditing ? (
              <div className="space-y-2">
                <div className="text-[11px] font-mono font-medium text-[var(--status-clear)]">
                  {t('layers.editSessionBanner')}
                </div>
                <p className="text-[11px] text-[var(--text-secondary)] leading-snug">
                  {t('layers.editSessionHint')}
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingObject(null);
                      onCommitEditLayer();
                    }}
                    className="flex-1 min-h-[40px] md:min-h-0 px-2.5 py-1.5 rounded-[6px] bg-[var(--status-clear)] text-[var(--accent-primary-fg)] text-[11px] font-mono font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{t('layers.commitEditBtn')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingObject(null);
                      onDiscardEditLayer();
                    }}
                    className="min-h-[40px] md:min-h-0 px-2.5 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-[11px] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{t('layers.discardEditBtn')}</span>
                  </button>
                </div>
              </div>
            ) : anotherLayerEditing && editingSessionLayer ? (
              <div className="space-y-1.5">
                <p className="text-[11px] text-[var(--status-warning)] leading-snug">
                  {t('layers.otherLayerEditingNotice')} ({editingSessionLayer.name})
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onCommitEditLayer}
                    className="flex-1 min-h-[38px] md:min-h-0 px-2.5 py-1 rounded-[6px] bg-[var(--status-clear)] text-[var(--accent-primary-fg)] text-[11px] font-mono flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3 h-3" />
                    <span>{t('layers.commitEditBtn')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onDiscardEditLayer}
                    className="min-h-[38px] md:min-h-0 px-2.5 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-[11px] font-mono text-[var(--text-secondary)] flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{t('layers.discardEditBtn')}</span>
                  </button>
                </div>
              </div>
            ) : !activeLayerEditable && activeLayerPermission ? (
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                  {activeLayerPermission.reason === 'immutable_hq'
                    ? t('layers.hqImmutableNotice')
                    : t('layers.foreignReadonlyNotice')}
                </p>
                <button
                  type="button"
                  onClick={onQuickCreateOwnLayer}
                  className="min-h-[40px] md:min-h-0 px-3 py-1.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-[11px] font-mono flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <MapPinPlus className="w-3 h-3" />
                  <span>{t('layers.createOwnLayerBtn')}</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                  {t('layers.lockedNotice')}
                </p>
                <button
                  type="button"
                  onClick={() => onStartEditLayer(activeLayer.id)}
                  className="min-h-[40px] md:min-h-0 px-3 py-1.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-[11px] font-mono flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                  <span>{t('layers.editLayerBtn')}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Show Inactive Toggle Bar */}
        <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[var(--text-muted)]">
          <span className="tabular-nums">
            {displayedObjects.length} / {objects.length} {t('layers.objectsCount')}
          </span>
          <label className="flex items-center gap-2 cursor-pointer select-none min-h-[36px] md:min-h-0">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={onToggleShowInactive}
              className="rounded-[4px] accent-[var(--accent-primary)] w-3.5 h-3.5"
            />
            <span>
              {t('objects.showInactive')}
              {inactiveCount > 0 ? ` (${inactiveCount})` : ''}
            </span>
          </label>
        </div>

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

        {displayedObjects.length === 0 ? (
          <div className="p-4 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] text-xs text-[var(--text-muted)] text-center">
            {t('objects.empty')}
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-[6px] bg-[var(--surface-primary)] overflow-hidden">
            {displayedObjects.map((obj) => {
              const isSelected = obj.id === selectedObjectId;
              const isMoving = obj.id === movingObjectId;
              const isInactive = obj.status === 'inactive';
              const objLayer = layers.find((l) => l.id === obj.layerId);
              const isEditable = obj.layerId === editingLayerId;

              return (
                <div
                  key={obj.id}
                  className={`p-3.5 space-y-2 transition-colors ${
                    isSelected
                      ? 'bg-[var(--canvas-bg)]'
                      : 'hover:bg-[var(--canvas-bg)]/60'
                  } ${isInactive ? 'opacity-65' : ''}`}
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
                        {isInactive && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-[var(--status-warning)]">
                              {t('objects.inactiveStatus')}
                            </span>
                          </>
                        )}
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
                      </div>
                      <div className="text-[10px] font-mono text-[var(--text-subtle)] flex flex-wrap items-center gap-1.5 mt-0.5 tabular-nums">
                        <span>{obj.authorName}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {t('objects.createdAtLabel')}{' '}
                          {obj.createdAt.slice(0, 16).replace('T', ' ')}
                        </span>
                        {obj.movedAt.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>
                              {t('objects.movedCountLabel')} {obj.movedAt.length}×
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {!isEditable ? (
                        <span
                          title={t('layers.lockedShort')}
                          className="p-1.5 text-[var(--text-subtle)]"
                        >
                          <Lock className="w-3.5 h-3.5" />
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => onStartMoveObjectOnMap(obj)}
                            title={t('objects.moveOnMap')}
                            aria-label={t('objects.moveOnMap')}
                            className={`min-w-[40px] min-h-[40px] md:min-w-0 md:min-h-0 p-1.5 rounded-[6px] flex items-center justify-center cursor-pointer transition-colors ${
                              isMoving
                                ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            <Move className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onClearDraftCoords();
                              setEditingObject(obj);
                            }}
                            title={t('objects.editObject')}
                            aria-label={t('objects.editObject')}
                            className="min-w-[40px] min-h-[40px] md:min-w-0 md:min-h-0 p-1.5 rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleObjectStatus(obj.id)}
                            title={
                              isInactive
                                ? t('objects.reactivate')
                                : t('objects.deactivate')
                            }
                            aria-label={
                              isInactive
                                ? t('objects.reactivate')
                                : t('objects.deactivate')
                            }
                            className="min-w-[40px] min-h-[40px] md:min-w-0 md:min-h-0 p-1.5 rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--status-warning)] cursor-pointer"
                          >
                            {isInactive ? (
                              <RotateCcw className="w-3.5 h-3.5" />
                            ) : (
                              <Archive className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteObject(obj.id)}
                            title={t('objects.delete')}
                            aria-label={t('objects.delete')}
                            className="min-w-[40px] min-h-[40px] md:min-w-0 md:min-h-0 p-1.5 rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--status-blocked)] cursor-pointer"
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
