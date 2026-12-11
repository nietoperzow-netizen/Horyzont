import type { MapObject } from '@/lib/types/domain';

export type MapContextActionIcon =
  | 'observer'
  | 'los'
  | 'add_object'
  | 'symbol'
  | 'text'
  | 'draw_sketch'
  | 'draw_frame'
  | 'media'
  | 'delete'
  | 'edit'
  | 'move'
  | 'copy'
  | 'weather_draw'
  | 'weather_modify'
  | 'weather_rename'
  | 'weather_refresh'
  | 'weather_delete'
  | 'poi_add'
  | 'poi_star';

export interface MapContextMenuAction {
  id: string;
  label: string;
  icon?: MapContextActionIcon;
  tone?: 'default' | 'accent' | 'danger';
  onSelect: () => void;
}

export interface MapContextMenuSection {
  id: string;
  title: string;
  subtitle?: string;
  actions: MapContextMenuAction[];
}

export interface MapContextMenuTarget {
  lat: number;
  lon: number;
  elevM: number;
  screenX: number;
  screenY: number;
  containerWidth: number;
  containerHeight: number;
  hitObject: MapObject | null;
  inspectObject?: MapObject | null;
}

export type MapContextOverlayProvider = (
  target: MapContextMenuTarget
) => MapContextMenuSection[];

