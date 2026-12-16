# Raport Uproszczeń, Odchudzenia Aplikacji i Wdrożenia PWA (`v0.44.0`)

Niniejszy dokument opisuje aktualny stan architektury aplikacji **Horyzont / Horizon** po wdrożeniu pakietu optymalizacji startowych oraz pełnej gotowości **PWA (Progressive Web App)** w wersji `0.44.0`.

---

## 1. Obecny stan architektury aplikacji

Po wdrożeniu zmian aplikacja dzieli się wyraźnie na lekki **rdzeń startowy** oraz **moduły ładowane na żądanie**:

1. **Rdzeń startowy (ładowany natychmiast przy otwarciu):**
   - `WorkspaceShell` wraz z górnym paskiem / lewą szyną narzędzi (`ActivityRail` na desktopie lub `MobileTopBar` / `MobileBottomBar` / `MobileRightEdgeTrigger` w trybie mobilnym).
   - `MapViewport` oparty na `maplibre-gl` oraz lokalnym workerze `public/maplibre-gl-worker.mjs`.
   - Lekkie magazyny stanu w `Zustand` (`useAppStore`, `useDrawingStore`, `useLayersStore`, `useGridStore`, `usePoiStore`, `usePmtilesStore`, `useTraccarStore`) oraz trwała pamięć w `IndexedDB` / `localStorage`.
   - Warstwa offline PWA (`app/manifest.ts`, `public/sw.js`, `ServiceWorkerRegister`) przechwytująca zasoby szkieletu bez ingerencji w ruch `/api/*`.

2. **Warstwa dynamiczna (ładowana leniwie i odmontowywana po zamknięciu):**
   - Panele boczne, nakładki mapowe i okna dialogowe nie są dołączane do paczki startowej. Ich kod JS pobierany jest dopiero przy pierwszym otwarciu lub aktywacji, a po zamknięciu warstwa UI ulega odmontowaniu z drzewa Reacta (przy zachowaniu stanu operacyjnego w `Zustand` / `IndexedDB`).

---

## 2. Zestawienie wprowadzonych uproszczeń

### 2.1. Usunięte zależności (`package.json`)

Audyt odwołań w całym kodzie źródłowym wykazał pakiety nieużywane przez aplikację lub zastąpione prostszymi rozwiązaniami:

| Pakiet | Decyzja | Powód / stan po zmianie |
| --- | --- | --- |
| `firebase-tools` | Usunięty | Ciężkie narzędzie CLI zbędne w aplikacji webowej (duże zużycie miejsca i czasu `npm install`) |
| `@google/genai` | Usunięty | SDK AI nieużywane w kodzie aplikacji |
| `@hookform/resolvers` | Usunięty | Brak formularzy opartych o `react-hook-form` |
| `class-variance-authority` | Usunięty | Style komponentów oparte bezpośrednio o Tailwind CSS i tokeny w `app/globals.css` |
| `react-markdown` | Usunięty | Brak renderowania Markdown w komponentach UI |
| `@fontsource/chakra-petch` | Usunięty | Drugoplanowy krój HUD; ujednolicono typografię do `Plus Jakarta Sans` + `JetBrains Mono` |
| `jszip` + `@types/jszip` | **Zachowany** | Już ładowany leniwie przez `await import('jszip')` wyłącznie podczas eksportu/importu archiwum ZIP |

### 2.2. Przycięcie fontów do podzbiorów PL i EN (`app/layout.tsx`)

- Załadowano wyłącznie warianty `latin` i `latin-ext` (grubości `400`, `500`, `600`) dla:
  - `@fontsource/plus-jakarta-sans` (interfejs i nagłówki),
  - `@fontsource/jetbrains-mono` (współrzędne, siatka, dane telemetryczne `tabular-nums`).
- Wyeliminowano zbędne arkusze i pliki WOFF2 dla zestawów znaków cyrylicy, greki, wietnamskiego oraz zbędnych wag fontów — zmniejsza to rozmiar statycznych zasobów buforowanych offline przez PWA.

### 2.3. Oddzielenie historii zmian od wersji bieżącej

- `lib/version.ts` zawiera teraz wyłącznie lekkie stałe `APP_VERSION` (`'0.44.0'`), `APP_RELEASE_DATE` (`'2026-12-16'`) i typ `VersionEntry` (~0,2 KB).
- Pełna tablica `VERSION_HISTORY` (~93 KB tekstu) została przeniesiona do `lib/versionHistory.ts` i ładuje się wyłącznie razem z leniwym komponentem `ChangelogModal` po otwarciu okna historii zmian. `AppColophonFooter` korzysta bezpośrednio z `APP_RELEASE_DATE`.

### 2.4. Leniwe ładowanie paneli, okien i nakładek (`next/dynamic`, `ssr: false`)

Następujące moduły ładują swój kod JS dopiero w momencie użycia:

- **Panele i narzędzia w `components/WorkspaceShell.tsx`:**
  - `ObservationToolsPanel` (narzędzia LoS / Viewshed),
  - `WorkspaceTreePanel` (drzewo warstw i outliner),
  - `SymbolLibraryPanel` (biblioteka symboli i edytor),
  - `LayerManagerModule`, `TargetLayerPickerModal`, `PoiFloatingPanel`,
  - `MobileRadialContextMenu`, `MobileSystemActionsPanel`.
- **Okna modalne (dodatkowo montowane warunkowo dopiero przy `open === true`):**
  - `OperationManifestModal`, `OperationModeModal`, `OperatorIdentityModal`,
  - `ChangelogModal`, `SyncConfigModal`, `OptionsModal`.
  - Zamknięcie modala usuwa jego komponenty z DOM i pamięci Reacta, podczas gdy ustawienia pozostają w `Zustand` / `localStorage` / `IndexedDB`.
- **Rejestr wtyczek (`modules/*/index.ts`):**
  - `ChatPanel` (`modules/chat/index.ts`),
  - `GpsServerPanel` (`modules/gpsServer/index.ts`),
  - `LosProfileTray` (`modules/los/index.ts`),
  - `PmtilesModule` (`modules/pmtiles/index.ts`),
  - `DevToolsModule` (`modules/devTools/index.ts`),
  - `WeatherModule` (`modules/weather/index.ts`).

### 2.5. Redukcja obciążenia GPU/RAM na urządzeniach mobilnych

- Usunięto kosztowny filtr `backdrop-blur-md` z:
  - tła mobilnego menu kołowego (`components/mobile/MobileRadialContextMenu.tsx` oraz lookbooka `public/horyzont-lookbook.html`),
  - prawego uchwytu wysuwania szuflady (`components/mobile/MobileRightEdgeTrigger.tsx`),
  - mobilnego paska współrzędnych nad mapą (`components/MapViewport.tsx`), zastępując go czytelnym, jednolitym tłem `var(--surface-elevated)`.

---

## 3. Architektura PWA i tryb offline

### 3.1. Manifest aplikacji i metadane

- **`app/manifest.ts`** generuje natywnie `/manifest.webmanifest` z:
  - `id: '/'`, `start_url: '/'`, `scope: '/'`, `display: 'standalone'`,
  - `short_name: 'Horyzont'`, `theme_color: '#171717'`, `background_color: '#fafafa'`,
  - rozdzielonymi ikonami `any` (`192×192`, `512×512`, `icon.svg`) oraz `maskable` (`512×512` z pełnym tłem `#0A0A0A` i bezpiecznym marginesem >15% wokół centralnego monogramu).
- **`public/apple-touch-icon.png`** (`180×180`) oraz eksport `viewport` (`viewportFit: 'cover'`, `themeColor` dla jasnego/ciemnego motywu) i `metadata.appleWebApp` w `app/layout.tsx` zapewniają poprawne zachowanie na iOS Safari.

### 3.2. Lekki ręczny Service Worker (`public/sw.js`)

Zamiast ciężkich pluginów budujących (`@serwist/next` / `next-pwa`) zastosowano prosty, kontrolowany skrypt `public/sw.js` z nazwą pamięci powiązaną z wersją wydania (`horyzont-shell-v0.44.0`):

- **Wstępne buforowanie (`install`):** `/`, `/manifest.webmanifest`, `/icon.svg`, `/pwa-192x192.png`, `/maplibre-gl-worker.mjs`.
- **Nawigacja dokumentu (`navigate`):** strategia *Network-First* z awaryjnym uruchomieniem zapisanego szkieletu `/` przy braku sieci.
- **Zasoby statyczne (`/_next/static/*`, ikony, fonty WOFF2, CSS, JS):** strategia *Cache-First* z uzupełnianiem pamięci w tle.
- **Ścisła izolacja ruchu dynamicznego (*Network-Only*):**
  - wszystkie żądania do `/api/*` (webhook Traccar, proxy kafelków, operacje dyskowe serwera),
  - wszystkie żądania zewnętrzne (zewnętrzne źródła kafelków, geocoding, pogoda) i metody inne niż `GET` omijają pamięć podręczną Service Workera. Mapami offline zarządza niezależnie moduł PMTiles w `IndexedDB`.
- **Czyszczenie przy aktualizacji (`activate`):** starsze pamięć `horyzont-*` o innej wersji są automatycznie usuwane.

### 3.3. Przyciski instalacji PWA w aplikacji

- Hook `hooks/usePWAInstall.ts` przechwytuje globalnie zdarzenie `beforeinstallprompt`, monitoruje tryb `display-mode: standalone` / `navigator.standalone` oraz wykrywa iOS/iPadOS.
- Komponent `components/pwa/PWAInstallButton.tsx` (z tłumaczeniami `pwa.*` w `lib/i18n/pl.json` i `lib/i18n/en.json`) jest osadzony w dwóch miejscach:
  1. **Opcje → Interfejs** (`components/OptionsModal.tsx`),
  2. **Mobilne Menu Systemowe `SYS`** (`components/mobile/MobileSystemActionsPanel.tsx`).
- Po uruchomieniu aplikacji jako zainstalowana (`standalone`) przycisk automatycznie się ukrywa. Na iOS Safari (oraz w środowiskach bez natywnego monitu, np. w ramce podglądu) otwiera zwięzłe okno instrukcji krok po kroku.

---

## 4. Lista kontrolna weryfikacji PWA

1. **Android (Chrome / Edge / Brave):**
   - Otwórz aplikację po HTTPS (lub `localhost`), potwierdź obecność przycisku instalacji w **Menu `SYS`** lub **Opcje → Interfejs** oraz ikony instalacji w menu przeglądarki.
   - Po instalacji uruchom ikonę z ekranu głównego — aplikacja powinna otworzyć się bez paska adresu (`standalone`), a przycisk instalacji wewnątrz UI powinien zniknąć.
   - Włącz tryb samolotowy i odśwież aplikację — szkielet interfejsu oraz lokalne paczki PMTiles powinny uruchomić się natychmiast.
2. **iOS / iPadOS (Safari):**
   - Sprawdź w **Opcje → Interfejs** lub **Menu `SYS`** działanie przycisku *Dodaj do ekranu (iOS)* i wyświetlanie instrukcji *Udostępnij → Do ekranu początkowego*.
   - Po dodaniu do ekranu głównego uruchom aplikację i sprawdź dopasowanie do notcha / paska stanu (`viewportFit: 'cover'`).
3. **Desktop (Chrome / Edge):**
   - Sprawdź w DevTools (`Application → Manifest` oraz `Service Workers`) poprawność ikon `192×192`, `512×512`, `maskable` oraz aktywny worker `/sw.js` bez błędów w `/api/*`.
