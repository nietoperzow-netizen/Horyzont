import type { Metadata } from 'next';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/600.css';
import '@fontsource/chakra-petch/500.css';
import '@fontsource/chakra-petch/600.css';
import '@fontsource/chakra-petch/700.css';
import { APP_BRAND } from '@/lib/config/appBrand';
import { DEFAULT_FONT_PRESET } from '@/lib/config/typography';
import './globals.css';

const defaultBrand = APP_BRAND.names.pl;

export const metadata: Metadata = {
  title: defaultBrand.full,
  description: defaultBrand.tagline,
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
        {children}
      </body>
    </html>
  );
}
