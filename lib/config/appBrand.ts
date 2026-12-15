import type { Locale } from '@/lib/types/domain';

export interface BrandLocaleVariant {
  short: string;
  full: string;
  tagline: string;
}

export const APP_BRAND = {
  /** Technical identifier used strictly where an app-level namespace is required (storage, cache, filenames). */
  technicalId: 'horizon',
  author: 'Wojciech Skrzypek',
  names: {
    en: {
      short: 'Horizon',
      full: 'Horizon Situational Awareness Management System',
      tagline:
        'Modular 2D spatial information exchange system with Line-of-Sight/Viewshed analysis, offline queueing, and extensible hub/radio ports.',
    },
    pl: {
      short: 'Horyzont',
      full: 'Horyzont — System Świadomości Sytuacyjnej',
      tagline:
        'Modułowy system wymiany informacji i danych przestrzennych 2D z analizą widoczności LoS/Viewshed, pracą offgrid oraz portami pod lokalny hub i łączność.',
    },
  } satisfies Record<Locale, BrandLocaleVariant>,
} as const;

export function getBrandShortName(locale: Locale): string {
  return APP_BRAND.names[locale].short;
}

export function getBrandFullName(locale: Locale): string {
  return APP_BRAND.names[locale].full;
}
