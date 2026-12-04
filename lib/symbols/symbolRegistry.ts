import { APP_BRAND } from '@/lib/config/appBrand';
import type { Locale, MapObjectKind } from '@/lib/types/domain';

export type SymbolCategory = 'tactical' | 'sar' | 'terrain' | 'custom';

export interface SymbolDefinition {
  id: string;
  packId: string;
  category: SymbolCategory;
  labelPl: string;
  labelEn: string;
  defaultColorLight: string;
  defaultColorDark: string;
  defaultMapKind: MapObjectKind;
  viewBox: string;
  svgBody: string;
}

export interface SymbolPack {
  id: string;
  name: string;
  namePl?: string;
  nameEn?: string;
  version: string;
  builtin: boolean;
  symbols: SymbolDefinition[];
}

export const BUILTIN_CORE_PACK_ID = 'builtin-core';
const CUSTOM_PACKS_STORAGE_KEY = `${APP_BRAND.technicalId}_custom_symbol_packs_v1`;

/**
 * 10 embedded field/SAR/tactical SVG symbols rendered with currentColor for crisp
 * monochrome & tactical colorization offline without external dependencies.
 */
export const BUILTIN_CORE_SYMBOLS: SymbolDefinition[] = [
  {
    id: 'base.observation_post',
    packId: BUILTIN_CORE_PACK_ID,
    category: 'tactical',
    labelPl: 'Punkt obserwacyjny (OP)',
    labelEn: 'Observation Post (OP)',
    defaultColorLight: '#171717',
    defaultColorDark: '#ededed',
    defaultMapKind: 'observation_post',
    viewBox: '0 0 24 24',
    svgBody:
      '<path d="M2.5 12s3.8-6 9.5-6 9.5 6 9.5 6-3.8 6-9.5 6-9.5-6-9.5-6Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/>',
  },
  {
    id: 'base.relay_mast',
    packId: BUILTIN_CORE_PACK_ID,
    category: 'tactical',
    labelPl: 'Węzeł łączności / Przekaźnik',
    labelEn: 'Radio Relay / Mast',
    defaultColorLight: '#0e7490',
    defaultColorDark: '#67b8cc',
    defaultMapKind: 'relay',
    viewBox: '0 0 24 24',
    svgBody:
      '<path d="M12 10v11M8.5 21h7M9 17.5h6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="8.5" r="1.7" fill="currentColor"/><path d="M7.5 12a6.2 6.2 0 0 1 0-7M16.5 5a6.2 6.2 0 0 1 0 7M4.8 14.5a9.6 9.6 0 0 1 0-12M19.2 2.5a9.6 9.6 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  },
  {
    id: 'base.hazard',
    packId: BUILTIN_CORE_PACK_ID,
    category: 'tactical',
    labelPl: 'Zagrożenie / Przeszkoda',
    labelEn: 'Hazard / Obstruction',
    defaultColorLight: '#dc2626',
    defaultColorDark: '#f87171',
    defaultMapKind: 'hazard',
    viewBox: '0 0 24 24',
    svgBody:
      '<path d="M12 3.2 21 19.5H3L12 3.2Z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M12 9.5v4.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="16.8" r="1.1" fill="currentColor"/>',
  },
  {
    id: 'base.base_hq',
    packId: BUILTIN_CORE_PACK_ID,
    category: 'tactical',
    labelPl: 'Baza / Sztab polowy',
    labelEn: 'Base Camp / Field HQ',
    defaultColorLight: '#171717',
    defaultColorDark: '#ededed',
    defaultMapKind: 'observation_post',
    viewBox: '0 0 24 24',
    svgBody:
      '<path d="M4 20h16M5.5 20 12 7.5 18.5 20M12 7.5V3.5l5 2-5 2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 20l2-4.5 2 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  },
  {
    id: 'base.medical_triage',
    packId: BUILTIN_CORE_PACK_ID,
    category: 'sar',
    labelPl: 'Punkt medyczny / Triada',
    labelEn: 'Medical / Triage Point',
    defaultColorLight: '#dc2626',
    defaultColorDark: '#f87171',
    defaultMapKind: 'landmark',
    viewBox: '0 0 24 24',
    svgBody:
      '<rect x="3.5" y="3.5" width="17" height="17" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 7.5v9M7.5 12h9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  },
  {
    id: 'base.water_source',
    packId: BUILTIN_CORE_PACK_ID,
    category: 'terrain',
    labelPl: 'Źródło wody',
    labelEn: 'Water Source',
    defaultColorLight: '#0e7490',
    defaultColorDark: '#67b8cc',
    defaultMapKind: 'landmark',
    viewBox: '0 0 24 24',
    svgBody:
      '<circle cx="12" cy="12" r="8.8" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 6.8c2.6 3.2 4 5.4 4 7.1a4 4 0 0 1-8 0c0-1.7 1.4-3.9 4-7.1Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  },
  {
    id: 'base.landing_zone',
    packId: BUILTIN_CORE_PACK_ID,
    category: 'sar',
    labelPl: 'Lądowisko / Strefa zrzutu (LZ)',
    labelEn: 'Landing / Drop Zone (LZ)',
    defaultColorLight: '#b45309',
    defaultColorDark: '#fbbf24',
    defaultMapKind: 'landmark',
    viewBox: '0 0 24 24',
    svgBody:
      '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="3.5 2"/><path d="M9 8.2v7.6h5.5M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  {
    id: 'base.rally_point',
    packId: BUILTIN_CORE_PACK_ID,
    category: 'sar',
    labelPl: 'Zespół / Punkt zbiórki',
    labelEn: 'Team / Rally Point',
    defaultColorLight: '#297a3a',
    defaultColorDark: '#3fb950',
    defaultMapKind: 'observation_post',
    viewBox: '0 0 24 24',
    svgBody:
      '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 6.5v11M6.5 12h11" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="12" cy="12" r="2.8" fill="currentColor"/>',
  },
  {
    id: 'base.peak_landmark',
    packId: BUILTIN_CORE_PACK_ID,
    category: 'terrain',
    labelPl: 'Szczyt / Punkt orientacyjny',
    labelEn: 'Peak / Triangulation Point',
    defaultColorLight: '#4d4d4d',
    defaultColorDark: '#b8b8b8',
    defaultMapKind: 'landmark',
    viewBox: '0 0 24 24',
    svgBody:
      '<path d="M3 19.5 12 4.5l9 15H3Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="14" r="1.5" fill="currentColor"/>',
  },
  {
    id: 'base.bridge_crossing',
    packId: BUILTIN_CORE_PACK_ID,
    category: 'terrain',
    labelPl: 'Przeprawa / Przejście / Most',
    labelEn: 'Bridge / River Crossing',
    defaultColorLight: '#171717',
    defaultColorDark: '#ededed',
    defaultMapKind: 'landmark',
    viewBox: '0 0 24 24',
    svgBody:
      '<path d="M4 7.5h16M4 16.5h16M7 7.5v9M17 7.5v9M2.5 5.5 4 7.5 2.5 9.5M21.5 5.5 20 7.5l1.5 2M2.5 14.5 4 16.5l-1.5 2M21.5 14.5 20 16.5l1.5 2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  {
    id: 'base.broadcast_tower',
    packId: BUILTIN_CORE_PACK_ID,
    category: 'tactical',
    labelPl: 'Wieża nadawcza',
    labelEn: 'Broadcast Tower',
    defaultColorLight: '#0e7490',
    defaultColorDark: '#67b8cc',
    defaultMapKind: 'relay',
    viewBox: '0 0 24 24',
    svgBody:
      '<path d="M7 21l3.5-16h3l3.5 16M8.5 15h7M9.5 10h5M12 5V2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M8.5 15l7-5M15.5 15l-7-5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M5.5 21h13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M6 3.5a9 9 0 0 1 12 0M8 5.5a6 6 0 0 1 8 0" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="12" cy="2" r="1.3" fill="currentColor"/>',
  },
  {
    id: 'base.surveillance_cam',
    packId: BUILTIN_CORE_PACK_ID,
    category: 'tactical',
    labelPl: 'Kamera obserwacyjna',
    labelEn: 'Surveillance Camera',
    defaultColorLight: '#171717',
    defaultColorDark: '#ededed',
    defaultMapKind: 'observation_post',
    viewBox: '0 0 24 24',
    svgBody:
      '<path d="M3 17V8M3 11h4l2-2h8l2 2v4l-2 2H9l-2-2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="14" cy="12" r="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="14" cy="12" r="1.1" fill="currentColor"/><path d="M18 10l3-2v6l-3-2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  },
  {
    id: 'base.quadcopter_drone',
    packId: BUILTIN_CORE_PACK_ID,
    category: 'tactical',
    labelPl: 'Dron (Quadro)',
    labelEn: 'Quadcopter Drone',
    defaultColorLight: '#171717',
    defaultColorDark: '#ededed',
    defaultMapKind: 'observation_post',
    viewBox: '0 0 24 24',
    svgBody:
      '<circle cx="6.5" cy="6.5" r="3.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="17.5" cy="6.5" r="3.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="6.5" cy="17.5" r="3.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="17.5" cy="17.5" r="3.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="6.5" cy="6.5" r="1.3" fill="currentColor"/><circle cx="17.5" cy="6.5" r="1.3" fill="currentColor"/><circle cx="6.5" cy="17.5" r="1.3" fill="currentColor"/><circle cx="17.5" cy="17.5" r="1.3" fill="currentColor"/><path d="M6.5 6.5 L9.5 8.5 L12 10 L14.5 8.5 L17.5 6.5 L15.5 9.5 L14 12 L15.5 14.5 L17.5 17.5 L14.5 15.5 L12 14 L9.5 15.5 L6.5 17.5 L8.5 14.5 L10 12 L8.5 9.5 Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  },
];

export const BUILTIN_CORE_PACK: SymbolPack = {
  id: BUILTIN_CORE_PACK_ID,
  name: 'Symbole podstawowe',
  namePl: 'Symbole podstawowe',
  nameEn: 'Core Symbols',
  version: '1.2.0',
  builtin: true,
  symbols: BUILTIN_CORE_SYMBOLS,
};

export function getSymbolPackName(pack: SymbolPack, locale: Locale): string {
  if (locale === 'pl') return pack.namePl ?? pack.name;
  return pack.nameEn ?? pack.name;
}

/**
 * Strips potentially unsafe script/event markup from imported SVG snippets and normalizes
 * hardcoded solid black fills/strokes to currentColor when appropriate.
 */
export function sanitizeSvgBody(rawSvgOrBody: string): {
  viewBox: string;
  svgBody: string;
} {
  const trimmed = rawSvgOrBody.trim();
  let viewBox = '0 0 24 24';
  let inner = trimmed;

  const svgOpenMatch = trimmed.match(/^<svg\b([^>]*)>([\s\S]*?)<\/svg>$/i);
  if (svgOpenMatch) {
    const attrs = svgOpenMatch[1];
    inner = svgOpenMatch[2];
    const vbMatch = attrs.match(/viewBox\s*=\s*["']([^"']+)["']/i);
    if (vbMatch && vbMatch[1].trim()) {
      viewBox = vbMatch[1].trim();
    }
  }

  const cleaned = inner
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/stroke\s*=\s*["'](?:#000|#000000|black)["']/gi, 'stroke="currentColor"')
    .replace(/fill\s*=\s*["'](?:#000|#000000|black)["']/gi, 'fill="currentColor"')
    .trim();

  if (!cleaned) {
    throw new Error('Empty or invalid SVG content');
  }

  return { viewBox, svgBody: cleaned };
}

export function loadCustomSymbolPacks(): SymbolPack[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_PACKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((p): p is SymbolPack => Boolean(p && typeof p === 'object' && Array.isArray((p as SymbolPack).symbols)))
      .map((p) => ({
        ...p,
        builtin: false,
      }));
  } catch {
    return [];
  }
}

export function saveCustomSymbolPacks(packs: SymbolPack[]): void {
  if (typeof window === 'undefined') return;
  try {
    const customOnly = packs.filter((p) => !p.builtin);
    window.localStorage.setItem(CUSTOM_PACKS_STORAGE_KEY, JSON.stringify(customOnly));
  } catch {
    // Ignore storage quota errors
  }
}

export function getAllSymbolPacks(customPacks: SymbolPack[]): SymbolPack[] {
  return [BUILTIN_CORE_PACK, ...customPacks];
}

export function findSymbolById(
  symbolId: string | undefined,
  customPacks: SymbolPack[]
): SymbolDefinition {
  if (symbolId) {
    for (const pack of getAllSymbolPacks(customPacks)) {
      const match = pack.symbols.find((s) => s.id === symbolId);
      if (match) return match;
    }
  }
  return BUILTIN_CORE_SYMBOLS[0];
}

export function getSymbolLabel(symbol: SymbolDefinition, locale: Locale): string {
  return locale === 'pl' ? symbol.labelPl : symbol.labelEn;
}

export function mapObjectKindToDefaultSymbolId(kind: MapObjectKind): string {
  switch (kind) {
    case 'observation_post':
      return 'base.observation_post';
    case 'relay':
      return 'base.relay_mast';
    case 'hazard':
      return 'base.hazard';
    case 'landmark':
      return 'base.peak_landmark';
  }
}

export function parseImportedSymbolPackFile(
  rawContent: string,
  fileName: string
): SymbolPack {
  const lower = fileName.toLowerCase();

  if (lower.endsWith('.svg') || rawContent.trim().startsWith('<svg')) {
    const { viewBox, svgBody } = sanitizeSvgBody(rawContent);
    const baseName = fileName.replace(/\.svg$/i, '').trim() || 'custom-symbol';
    const slug = baseName
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'custom';
    const packId = `custom.svg.${Date.now().toString(36)}`;
    return {
      id: packId,
      name: baseName,
      version: '1.0.0',
      builtin: false,
      symbols: [
        {
          id: `custom.${slug}.${Date.now().toString(36)}`,
          packId,
          category: 'custom',
          labelPl: baseName,
          labelEn: baseName,
          defaultColorLight: '#171717',
          defaultColorDark: '#ededed',
          defaultMapKind: 'landmark',
          viewBox,
          svgBody,
        },
      ],
    };
  }

  const parsed = JSON.parse(rawContent) as Record<string, unknown>;
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.symbols)) {
    throw new Error('Invalid JSON symbol pack');
  }

  const packId =
    typeof parsed.id === 'string' && parsed.id.trim()
      ? parsed.id.trim()
      : `custom.pack.${Date.now().toString(36)}`;
  const packName =
    typeof parsed.name === 'string' && parsed.name.trim()
      ? parsed.name.trim()
      : fileName.replace(/\.json$/i, '');
  const version =
    typeof parsed.version === 'string' && parsed.version.trim()
      ? parsed.version.trim()
      : '1.0.0';

  const symbols: SymbolDefinition[] = [];
  parsed.symbols.forEach((rawSym, idx) => {
    if (!rawSym || typeof rawSym !== 'object') return;
    const s = rawSym as Record<string, unknown>;
    const rawSvg =
      typeof s.svg === 'string'
        ? s.svg
        : typeof s.svgBody === 'string'
          ? s.svgBody
          : '';
    if (!rawSvg.trim()) return;
    const { viewBox, svgBody } = sanitizeSvgBody(rawSvg);
    const id =
      typeof s.id === 'string' && s.id.trim()
        ? s.id.trim()
        : `${packId}.sym-${idx + 1}`;
    const fallbackLabel =
      typeof s.label === 'string' && s.label.trim()
        ? s.label.trim()
        : `Symbol ${idx + 1}`;
    const labelPl =
      typeof s.labelPl === 'string' && s.labelPl.trim()
        ? s.labelPl.trim()
        : fallbackLabel;
    const labelEn =
      typeof s.labelEn === 'string' && s.labelEn.trim()
        ? s.labelEn.trim()
        : fallbackLabel;

    symbols.push({
      id,
      packId,
      category: 'custom',
      labelPl,
      labelEn,
      defaultColorLight:
        typeof s.defaultColorLight === 'string' ? s.defaultColorLight : '#171717',
      defaultColorDark:
        typeof s.defaultColorDark === 'string' ? s.defaultColorDark : '#ededed',
      defaultMapKind: 'landmark',
      viewBox:
        typeof s.viewBox === 'string' && s.viewBox.trim() ? s.viewBox.trim() : viewBox,
      svgBody,
    });
  });

  if (symbols.length === 0) {
    throw new Error('Symbol pack contains zero valid SVG symbols');
  }

  return {
    id: packId,
    name: packName,
    version,
    builtin: false,
    symbols,
  };
}

export function parseImportedSvgFilesAsPack(
  files: Array<{ name: string; raw: string }>,
  groupName?: string
): SymbolPack {
  if (files.length === 0) {
    throw new Error('No SVG files provided');
  }
  const stamp = Date.now().toString(36);
  const packId = `custom.svgpack.${stamp}`;
  const fallbackName =
    files.length === 1
      ? files[0].name.replace(/\.svg$/i, '').trim() || 'SVG'
      : `${files[0].name.replace(/\.svg$/i, '').trim() || 'SVG'} (+${files.length - 1})`;
  const resolvedName = groupName?.trim() ? groupName.trim() : fallbackName;

  const symbols: SymbolDefinition[] = [];
  files.forEach((file, idx) => {
    const { viewBox, svgBody } = sanitizeSvgBody(file.raw);
    const baseName = file.name.replace(/\.svg$/i, '').trim() || `Symbol ${idx + 1}`;
    const slug =
      baseName
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '') || `sym-${idx + 1}`;
    symbols.push({
      id: `custom.${slug}.${stamp}-${idx}`,
      packId,
      category: 'custom',
      labelPl: baseName,
      labelEn: baseName,
      defaultColorLight: '#171717',
      defaultColorDark: '#ededed',
      defaultMapKind: 'landmark',
      viewBox,
      svgBody,
    });
  });

  if (symbols.length === 0) {
    throw new Error('No valid SVG symbols found');
  }

  return {
    id: packId,
    name: resolvedName,
    version: '1.0.0',
    builtin: false,
    symbols,
  };
}
