import { create } from 'zustand';
import type { DrawingToolId } from '@/lib/drawing/drawingTypes';
import { useAppStore } from '@/lib/store/appStore';
import type { SymbolDefinition } from '@/lib/symbols/symbolRegistry';
import type { HorizonScaleMode } from '@/lib/types/domain';

export type TargetLayerPendingAction =
  | {
      type: 'drop_symbol';
      symbol: SymbolDefinition;
      lat: number;
      lon: number;
      elevM: number;
      color: string;
      scaleMode: HorizonScaleMode;
    }
  | {
      type: 'activate_tool';
      tool: DrawingToolId;
    };

export interface LayersStoreState {
  pendingUnlockAction: TargetLayerPendingAction | null;
  setPendingUnlockAction: (action: TargetLayerPendingAction | null) => void;
  clearPendingUnlockAction: () => void;
}

export const useLayersStore = create<LayersStoreState>((set) => ({
  pendingUnlockAction: null,
  setPendingUnlockAction: (pendingUnlockAction) => set({ pendingUnlockAction }),
  clearPendingUnlockAction: () => set({ pendingUnlockAction: null }),
}));

export function useLayersModule() {
  const layers = useAppStore((s) => s.layers);
  const activeLayerId = useAppStore((s) => s.activeLayerId);
  const editingLayerId = useAppStore((s) => s.editingLayerId);
  const objects = useAppStore((s) => s.objects);
  const selectedObjectId = useAppStore((s) => s.selectedObjectId);
  const hiddenFeatureIds = useAppStore((s) => s.hiddenFeatureIds);
  const customSymbolPacks = useAppStore((s) => s.customSymbolPacks);
  const canUndo = useAppStore((s) => s.canUndo);
  const canRedo = useAppStore((s) => s.canRedo);
  const workspaceMode = useAppStore((s) => s.workspaceMode);
  const operatorIdentity = useAppStore((s) => s.operatorIdentity);
  const operationManifest = useAppStore((s) => s.operationManifest);
  const workspaceCommands = useAppStore((s) => s.workspaceCommands);
  const toggleFeatureVisibility = useAppStore((s) => s.toggleFeatureVisibility);
  const setMultipleFeaturesVisibility = useAppStore(
    (s) => s.setMultipleFeaturesVisibility
  );

  return {
    layers,
    activeLayerId,
    editingLayerId,
    objects,
    selectedObjectId,
    hiddenFeatureIds,
    customSymbolPacks,
    canUndo,
    canRedo,
    workspaceMode,
    operatorIdentity,
    operationManifest,
    workspaceCommands,
    toggleFeatureVisibility,
    setMultipleFeaturesVisibility,
  };
}
