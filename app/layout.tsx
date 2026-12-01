import type { Metadata } from 'next';
import { Chakra_Petch, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import { APP_BRAND } from '@/lib/config/appBrand';
import { DEFAULT_FONT_PRESET } from '@/lib/config/typography';
import './globals.css';

const chakraPetch = Chakra_Petch({
  subsets: ['latin', 'latin-ext'],
  weight: ['500', '600', '700'],
  variable: '--font-display-hud',
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600'],
  variable: '--font-sans',
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
});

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
      className={`${chakraPetch.variable} ${plusJakarta.variable} ${jetBrainsMono.variable}`}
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
