import type { MetadataRoute } from 'next';
import { APP_BRAND } from '@/lib/config/appBrand';

export default function manifest(): MetadataRoute.Manifest {
  const defaultBrand = APP_BRAND.names.pl;

  return {
    id: '/',
    name: defaultBrand.full,
    short_name: defaultBrand.short,
    description: defaultBrand.tagline,
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#fafafa',
    theme_color: '#171717',
    categories: ['navigation', 'utilities', 'productivity'],
    icons: [
      {
        src: '/pwa-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa-maskable-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any',
      },
    ],
  };
}
