import { create } from 'zustand';
import {
  DEFAULT_DRAWING_STYLE,
  type DrawingDraftStyle,
  type DrawingToolId,
} from '@/lib/drawing/drawingTypes';
import { sharedElevationProvider } from '@/lib/elevation/elevationProvider';
import { getLayerEditPermission } from '@/lib/operation/operationManifest';
import { useAppStore } from '@/lib/store/appStore';
import {
  loadCustomSymbolPacks,
  saveCustomSymbolPacks,
  type SymbolDefinition,
  type SymbolPack,
} from '@/lib/symbols/symbolRegistry';
import type { HorizonScaleMode } from '@/lib/types/domain';

export interface TextAnchorTarget {
  lat: number;
  lon: number;
  elevM: number;
  screenX: number;
  screenY: number;
  containerWidth: number;
  containerHeight: number;
}

export type SymbolPickerTarget = TextAnchorTarget;

export type MapUnprojectFn = (
  screenX: number,
  screenY: number
) => { lat: number; lon: number } | null;

export interface DrawingStoreState {
  activeTool: DrawingToolId;
  drawingBarOpen: boolean;
  draftStyle: DrawingDraftStyle;
  customSymbolPacks: SymbolPack[];
  textAnchorTarget: TextAnchorTarget | null;
  symbolPickerTarget: SymbolPickerTarget | null;
  mapUnproject: MapUnprojectFn | null;

  setActiveTool: (tool: DrawingToolId) => void;
  setDrawingBarOpen: (open: boolean) => void;
  toggleDrawingBar: () => void;
  updateDraftStyle: (patch: Partial<DrawingDraftStyle>) => void;
  hydrateCustomSymbolPacks: () => void;
  importSymbolPack: (pack: SymbolPack) => void;
  removeSymbolPack: (packId: string) => void;
  setTextAnchorTarget: (target: TextAnchorTarget | null) => void;
  setSymbolPickerTarget: (target: SymbolPickerTarget | null) => void;
  setMapUnproject: (fn: MapUnprojectFn | null) => void;
  resetTransientSession: () => void;
  requestDrawingTool: (nextTool: DrawingToolId) => void;
  dropSymbolAtScreenPos: (
    symbol: SymbolDefinition,
    screenX: number,
    screenY: number,
    theme: 'light' | 'dark',
    locale: 'pl' | 'en'
  ) => Promise<void>;
}

export const useDrawingStore = create<DrawingStoreState>((set, get) => ({
  activeTool: 'select',
  drawingBarOpen: false,
  draftStyle: DEFAULT_DRAWING_STYLE,
  customSymbolPacks: [],
  textAnchorTarget: null,
  symbolPickerTarget: null,
  mapUnproject: null,

  setActiveTool: (activeTool) => {
    set({ activeTool });
    if (activeTool === 'select') {
      useAppStore.getState().releaseInspector('drawing_tool');
    } else {
      useAppStore.getState().claimInspector('drawing_tool');
    }
  },
  setDrawingBarOpen: (drawingBarOpen) => set({ drawingBarOpen }),
  toggleDrawingBar: () =>
    set((state) => ({ drawingBarOpen: !state.drawingBarOpen })),
  updateDraftStyle: (patch) =>
    set((state) => ({
      draftStyle: { ...state.draftStyle, ...patch },
    })),

  hydrateCustomSymbolPacks: () => {
    const loaded = loadCustomSymbolPacks();
    set({ customSymbolPacks: loaded });
    useAppStore.getState().setCustomSymbolPacks(loaded);
  },

  importSymbolPack: (pack) => {
    const next = [
      ...get().customSymbolPacks.filter((p) => p.id !== pack.id),
      pack,
    ];
    saveCustomSymbolPacks(next);
    useAppStore.getState().setCustomSymbolPacks(next);
    set((state) => ({
      customSymbolPacks: next,
      draftStyle: pack.symbols[0]
        ? { ...state.draftStyle, activeSymbolId: pack.symbols[0].id }
        : state.draftStyle,
    }));
  },

  removeSymbolPack: (packId) => {
    const next = get().customSymbolPacks.filter((p) => p.id !== packId);
    saveCustomSymbolPacks(next);
    useAppStore.getState().setCustomSymbolPacks(next);
    set({ customSymbolPacks: next });
  },

  setTextAnchorTarget: (textAnchorTarget) => set({ textAnchorTarget }),
  setSymbolPickerTarget: (symbolPickerTarget) => set({ symbolPickerTarget }),
  setMapUnproject: (mapUnproject) => set({ mapUnproject }),

  resetTransientSession: () =>
    set({
      activeTool: 'select',
      textAnchorTarget: null,
      symbolPickerTarget: null,
    }),

  requestDrawingTool: (nextTool) => {
    if (nextTool === 'select') {
      set({ activeTool: 'select' });
      useAppStore.getState().releaseInspector('drawing_tool');
      return;
    }

    const { editingLayerId, layers, operatorIdentity, workspaceMode } =
      useAppStore.getState();
    const editingLayer = editingLayerId
      ? layers.find((l) => l.id === editingLayerId)
      : undefined;

    if (
      editingLayer &&
      getLayerEditPermission(editingLayer, operatorIdentity.uid, workspaceMode)
        .editable
    ) {
      set({ drawingBarOpen: true, activeTool: nextTool });
      useAppStore.getState().claimInspector('drawing_tool');
      return;
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('horizon:open-target-layer-picker', {
          detail: { type: 'activate_tool', tool: nextTool },
        })
      );
    }
  },

  dropSymbolAtScreenPos: async (symbol, screenX, screenY, theme, locale) => {
    const unproject = get().mapUnproject;
    const coords = unproject?.(screenX, screenY);
    if (!coords) return;

    const elevSample = await sharedElevationProvider.getElevation(
      coords.lat,
      coords.lon
    );
    const { draftStyle } = get();
    const color =
      draftStyle.color ||
      (theme === 'dark' ? symbol.defaultColorDark : symbol.defaultColorLight);
    const scaleMode: HorizonScaleMode = draftStyle.symbolScaleMode;

    const {
      editingLayerId,
      layers,
      operatorIdentity,
      workspaceMode,
      workspaceCommands,
    } = useAppStore.getState();

    if (editingLayerId) {
      const editingLayer = layers.find((l) => l.id === editingLayerId);
      if (
        editingLayer &&
        getLayerEditPermission(editingLayer, operatorIdentity.uid, workspaceMode)
          .editable
      ) {
        workspaceCommands.createDrawingFeature({
          name: locale === 'en' ? symbol.labelEn : symbol.labelPl,
          kind: symbol.defaultMapKind,
          lat: coords.lat,
          lon: coords.lon,
          groundElevationM: elevSample.elevationM,
          horizonFeatureType: 'point_symbol',
          geometryType: 'Point',
          horizonStyle: {
            symbolId: symbol.id,
            packId: symbol.packId,
            color,
            scaleMode,
            sizePx: 28,
          },
        });
        set((state) => ({
          draftStyle: {
            ...state.draftStyle,
            activeSymbolId: symbol.id,
            color,
            symbolScaleMode: scaleMode,
          },
          drawingBarOpen: true,
          activeTool: 'select',
        }));
        return;
      }
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('horizon:open-target-layer-picker', {
          detail: {
            type: 'drop_symbol',
            symbol,
            lat: coords.lat,
            lon: coords.lon,
            elevM: elevSample.elevationM,
            color,
            scaleMode,
          },
        })
      );
    }
  },
}));
