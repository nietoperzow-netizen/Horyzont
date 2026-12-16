import type { Metadata, Viewport } from 'next';
import '@fontsource/plus-jakarta-sans/latin-400.css';
import '@fontsource/plus-jakarta-sans/latin-500.css';
import '@fontsource/plus-jakarta-sans/latin-600.css';
import '@fontsource/plus-jakarta-sans/latin-ext-400.css';
import '@fontsource/plus-jakarta-sans/latin-ext-500.css';
import '@fontsource/plus-jakarta-sans/latin-ext-600.css';
import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/latin-500.css';
import '@fontsource/jetbrains-mono/latin-600.css';
import '@fontsource/jetbrains-mono/latin-ext-400.css';
import '@fontsource/jetbrains-mono/latin-ext-500.css';
import '@fontsource/jetbrains-mono/latin-ext-600.css';
import { ServiceWorkerRegister } from '@/components/pwa/ServiceWorkerRegister';
import { APP_BRAND } from '@/lib/config/appBrand';
import { DEFAULT_FONT_PRESET } from '@/lib/config/typography';
import './globals.css';

const defaultBrand = APP_BRAND.names.pl;

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fafafa' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0a' },
  ],
};

export const metadata: Metadata = {
  title: defaultBrand.full,
  description: defaultBrand.tagline,
  applicationName: defaultBrand.short,
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: defaultBrand.short,
  },
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
  openGraph: {
    title: defaultBrand.full,
    description: defaultBrand.tagline,
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: defaultBrand.full,
    description: defaultBrand.tagline,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="pl"
      data-font-preset={DEFAULT_FONT_PRESET}
      suppressHydrationWarning
    >
      <body
        suppressHydrationWarning
        className="font-sans bg-[var(--canvas-bg)] text-[var(--text-primary)] antialiased selection:bg-[var(--accent-primary)]/15 selection:text-[var(--text-primary)]"
      >
        <ServiceWorkerRegister />
        {children}
      </body>
    </html>
  );
}
