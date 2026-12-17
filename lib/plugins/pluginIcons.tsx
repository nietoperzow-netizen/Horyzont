import React from 'react';
import {
  Activity,
  Anchor,
  Bell,
  Compass,
  Crosshair,
  Database,
  Eye,
  FileText,
  Flag,
  Folder,
  Gauge,
  Globe,
  Layers,
  MapPin,
  Navigation,
  Puzzle,
  Radar,
  Radio,
  Route,
  Satellite,
  Shield,
  Sliders,
  Terminal,
  Wrench,
} from 'lucide-react';

export type PluginIconName =
  | 'activity'
  | 'anchor'
  | 'bell'
  | 'compass'
  | 'crosshair'
  | 'database'
  | 'eye'
  | 'file-text'
  | 'flag'
  | 'folder'
  | 'gauge'
  | 'globe'
  | 'layers'
  | 'map-pin'
  | 'navigation'
  | 'puzzle'
  | 'radar'
  | 'radio'
  | 'route'
  | 'satellite'
  | 'shield'
  | 'sliders'
  | 'terminal'
  | 'wrench';

const PLUGIN_ICON_MAP: Record<PluginIconName, React.ComponentType<{ className?: string }>> = {
  activity: Activity,
  anchor: Anchor,
  bell: Bell,
  compass: Compass,
  crosshair: Crosshair,
  database: Database,
  eye: Eye,
  'file-text': FileText,
  flag: Flag,
  folder: Folder,
  gauge: Gauge,
  globe: Globe,
  layers: Layers,
  'map-pin': MapPin,
  navigation: Navigation,
  puzzle: Puzzle,
  radar: Radar,
  radio: Radio,
  route: Route,
  satellite: Satellite,
  shield: Shield,
  sliders: Sliders,
  terminal: Terminal,
  wrench: Wrench,
};

export function renderPluginIcon(
  iconName?: string,
  className = 'w-4 h-4 shrink-0'
): React.ReactNode {
  const key = (iconName ?? 'puzzle').toLowerCase() as PluginIconName;
  const Icon = PLUGIN_ICON_MAP[key] ?? Puzzle;
  return <Icon className={className} />;
}
