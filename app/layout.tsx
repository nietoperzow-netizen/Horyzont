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

const THEME_BOOTSTRAP_SCRIPT = `(function(){try{var k='${APP_BRAND.technicalId}_theme';var t=localStorage.getItem(k)==='dark'?'dark':'light';var c=t==='dark'?'#0a0a0a':'#fafafa';var r=document.documentElement;r.classList.toggle('dark',t==='dark');r.style.colorScheme=t;var m=document.querySelector('meta[name="theme-color"]');if(m){m.removeAttribute('media');m.setAttribute('content',c);}var cs=document.querySelector('meta[name="color-scheme"]');if(cs){cs.setAttribute('content',t);}}catch(e){}try{if('serviceWorker'in navigator){navigator.serviceWorker.getRegistrations().then(function(regs){regs.forEach(function(reg){reg.update().catch(function(){});});}).catch(function(){});}var rk='horizon_chunk_recover';var recover=function(msg){if(!msg||(!/ChunkLoadError|Loading chunk/i.test(String(msg))))return;try{if(sessionStorage.getItem(rk)==='1')return;sessionStorage.setItem(rk,'1');}catch(e){}var tasks=[];if('caches'in window){tasks.push(caches.keys().then(function(keys){return Promise.all(keys.filter(function(x){return x.indexOf('horyzont-')===0;}).map(function(x){return caches.delete(x);}));}).catch(function(){}));}if('serviceWorker'in navigator){tasks.push(navigator.serviceWorker.getRegistrations().then(function(regs){return Promise.all(regs.map(function(reg){return reg.update();}));}).catch(function(){}));}Promise.all(tasks).finally(function(){location.reload();});};window.addEventListener('error',function(ev){recover(ev&&(ev.message||(ev.error&&ev.error.message)));});window.addEventListener('unhandledrejection',function(ev){var reason=ev&&ev.reason;recover(reason&&(reason.message||reason));});}catch(e){}})();`;

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#fafafa',
};

export const metadata: Metadata = {
  title: defaultBrand.full,
  description: defaultBrand.tagline,
  applicationName: defaultBrand.short,
  other: {
    'color-scheme': 'light',
  },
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
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP_SCRIPT }} />
      </head>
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
