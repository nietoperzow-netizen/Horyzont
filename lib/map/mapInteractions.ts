import { useEffect, useRef } from 'react';
import type { MapObject } from '@/lib/types/domain';

/**
 * Single central registry of map mouse, touch, and keyboard interaction rules.
 * Adjusting behavior here updates Escape handling, empty-map clicks, locked-layer
 * read-only inspection, and multi-tracker GPS selection across the entire app.
 */
export const MAP_INTERACTION_RULES = {
  /** Priority ladder for Escape key (highest priority executes first; one action per press). */
  escapePriority: {
    modal: 100,
    contextMenu: 80,
    drawingPopoverOrDraft: 60,
    transientMapMode: 40,
    activeDrawingTool: 20,
    mapSelection: 10,
    gpsTrackerCards: 5,
  },
  /** When true, a final Escape press (with nothing else active) also clears GPS tracker cards. */
  escapeClearsGpsTrackers: true,
  /** Left-click on empty map clears symbol/POI selection unless actively editing an unlocked object on the draft layer. */
  keepEditableDraftSelectionOnEmptyClick: true,
  /** Left-click on objects inside locked or non-edited layers opens their read-only inspector card. */
  allowReadonlyInspectionOnLockedLayers: true,
  /** Left-click on empty map leaves GPS tracker telemetry cards visible. */
  emptyClickClearsGpsTrackers: false,
  /** Ctrl/Cmd + LPM on GPS trackers appends/removes cards in a vertical stack; plain LPM selects a single tracker. */
  gpsMultiSelectRequiresModifier: true,
} as const;

interface EscapeEntry {
  id: string;
  priority: number;
  order: number;
  allowInInput: boolean;
  handler: () => void;
}

const escapeEntries = new Map<string, EscapeEntry>();
let escapeOrderCounter = 0;
let escapeListenerAttached = false;

function isTextInputTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

function handleGlobalEscapeKeydown(ev: KeyboardEvent): void {
  if (ev.key !== 'Escape') return;
  if (escapeEntries.size === 0) return;

  const inInput = isTextInputTarget(ev.target);
  const candidates = Array.from(escapeEntries.values())
    .filter((entry) => !inInput || entry.allowInInput)
    .sort((a, b) => b.priority - a.priority || b.order - a.order);

  const topmost = candidates[0];
  if (!topmost) return;

  ev.preventDefault();
  ev.stopPropagation();
  topmost.handler();
}

function syncGlobalEscapeListener(): void {
  if (typeof window === 'undefined') return;
  if (escapeEntries.size > 0 && !escapeListenerAttached) {
    window.addEventListener('keydown', handleGlobalEscapeKeydown, true);
    escapeListenerAttached = true;
  } else if (escapeEntries.size === 0 && escapeListenerAttached) {
    window.removeEventListener('keydown', handleGlobalEscapeKeydown, true);
    escapeListenerAttached = false;
  }
}

/**
 * Registers an Escape-key layer with the central priority stack.
 * Only the single highest-priority (and most recently activated) handler fires per Escape press.
 */
export function useEscapeAction(
  id: string,
  active: boolean,
  priority: number,
  onEscape: () => void,
  options?: { allowInInput?: boolean }
): void {
  const handlerRef = useRef(onEscape);
  const allowInInput = Boolean(options?.allowInInput);

  useEffect(() => {
    handlerRef.current = onEscape;
  }, [onEscape]);

  useEffect(() => {
    if (!active) {
      escapeEntries.delete(id);
      syncGlobalEscapeListener();
      return;
    }

    escapeOrderCounter += 1;
    escapeEntries.set(id, {
      id,
      priority,
      order: escapeOrderCounter,
      allowInInput,
      handler: () => handlerRef.current(),
    });
    syncGlobalEscapeListener();

    return () => {
      escapeEntries.delete(id);
      syncGlobalEscapeListener();
    };
  }, [active, allowInInput, id, priority]);
}

/**
 * Rule 2: Empty-map LPM deselects the current symbol/POI unless an unlocked object
 * on the active draft layer is currently selected for editing.
 */
export function shouldKeepSelectionOnEmptyMapClick(params: {
  editingLayerId: string | null;
  selectedObject: MapObject | null | undefined;
}): boolean {
  if (!MAP_INTERACTION_RULES.keepEditableDraftSelectionOnEmptyClick) {
    return false;
  }
  const { editingLayerId, selectedObject } = params;
  if (!editingLayerId || !selectedObject) return false;
  return selectedObject.layerId === editingLayerId && !selectedObject.locked;
}

/**
 * Rule 3: Any visible map object (even on locked or non-edited layers) can be clicked to inspect,
 * while dragging/geometry editing remains restricted to unlocked objects on the edited draft layer.
 */
export function canInspectMapObject(obj: MapObject | null | undefined): boolean {
  if (!obj) return false;
  return MAP_INTERACTION_RULES.allowReadonlyInspectionOnLockedLayers || !obj.locked;
}

export function canEditOrDragMapObject(params: {
  obj: MapObject | null | undefined;
  editingLayerId: string | null;
}): boolean {
  const { obj, editingLayerId } = params;
  return Boolean(obj && editingLayerId && obj.layerId === editingLayerId && !obj.locked);
}

/**
 * Rule 4: Multi-select modifier check (Ctrl or Cmd/Meta) and GPS tracker stack selection reducer.
 */
export function isMultiSelectModifier(
  ev?: { ctrlKey?: boolean; metaKey?: boolean } | null
): boolean {
  return Boolean(ev?.ctrlKey || ev?.metaKey);
}

export function nextGpsTrackerSelection(
  currentIds: string[],
  clickedId: string,
  multi: boolean
): string[] {
  if (multi && MAP_INTERACTION_RULES.gpsMultiSelectRequiresModifier) {
    return currentIds.includes(clickedId)
      ? currentIds.filter((id) => id !== clickedId)
      : [...currentIds, clickedId];
  }
  if (currentIds.length === 1 && currentIds[0] === clickedId) {
    return [];
  }
  return [clickedId];
}
