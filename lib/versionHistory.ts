import type { VersionEntry } from "./version";

export const VERSION_HISTORY: VersionEntry[] = [
  {
    version: '0.47.0',
    date: '2026-12-16',
    summaryPl:
      'Wdrożono pełny system zewnętrznych wtyczek runtime (Runtime Plugin SDK v1.0.0) bez konieczności rekompilacji Horyzontu: reaktywny rejestr wtyczek, mostek hosta window.__HORYZONT_SDK__ ze współdzielonym Reactem, loader public/plugins/plugins.json z izolacją błędów, obsługę stref rozmieszczenia Desktop (lewy panel / okno pływające / dolna szuflada) i Mobile (lewa / prawa szuflada), przykładową wtyczkę runtime ext-field-telemetry.js oraz w pełni niezależną paczkę startową /sdk/ z emulatorem podglądu emulator.html.',
    summaryEn:
      'Implemented the full Runtime Plugin SDK v1.0.0 for zero-recompile external plugins: reactive plugin registry, window.__HORYZONT_SDK__ host bridge with shared React, public/plugins/plugins.json async loader with error isolation, Desktop (left drawer / floating window / bottom tray) and Mobile (left / right drawer) placement support, live demo plugin ext-field-telemetry.js, and a 100% standalone /sdk/ starter kit with browser emulator.html.',
  },
  {
    version: '0.46.5',
    date: '2026-12-16',
    summaryPl:
      'Przygotowano faktyczny, gotowy pakiet szablonu SDK w folderze /sdk/ zawierający package.json, tsconfig.json, bazowy kontrakt HorizonPlugin oraz szablon komponentu panelu w src/TemplatePanel.tsx, gotowy do wrzucenia do nowej sesji AI Studio.',
    summaryEn:
      'Created the actual ready-to-use SDK boilerplate package in /sdk/ containing package.json, tsconfig.json, the base HorizonPlugin contract, and a template panel component in src/TemplatePanel.tsx, ready to be dropped into a new AI Studio session.',
  },
  {
    version: '0.46.4',
    date: '2026-12-16',
    summaryPl:
      'Dodano kompletny przewodnik i dokumentację SDK wtyczek (docs/sdk-wtyczek-horyzont.md) wraz ze specyfikacją kontraktu HorizonPlugin, zasadami stylowania monidanych/tokenów oraz gotowym wzorcem promptu dla agentów programistycznych (AI coding agents).',
    summaryEn:
      'Added comprehensive Horyzont Plugin SDK documentation and guide (docs/sdk-wtyczek-horyzont.md) including the HorizonPlugin contract specification, design token guidelines, and ready-to-use coding agent prompt templates.',
  },
  {
    version: '0.46.3',
    date: '2026-12-16',
    summaryPl:
      'Całkowicie wyłączono rejestrację Service Workera w trybie deweloperskim (ServiceWorkerRegister) oraz dodano automatyczne usuwanie starych rejestracji, co całkowicie zapobiega błędom ChunkLoadError związanym z buforowaniem paczek Next.js podczas prac w środowisku deweloperskim.',
    summaryEn:
      'Completely disabled Service Worker registration in development mode and added automatic unregistration of stale registrations, preventing ChunkLoadError issues caused by Next.js chunk caching during development.',
  },
  {
    version: '0.46.2',
    date: '2026-12-16',
    summaryPl:
      'Dodano automatyczne odświeżanie strony (window.location.reload) w komponencie ErrorBoundary przy wystąpieniu błędu ChunkLoadError lub niedostępności fragmentu kodu (np. po aktualizacji aplikacji), co natychmiast przywraca działanie aplikacji.',
    summaryEn:
      'Added automatic page reload in ErrorBoundary upon encountering a ChunkLoadError or missing bundle chunk (e.g. after app updates), instantly restoring application execution.',
  },
  {
    version: '0.46.1',
    date: '2026-12-16',
    summaryPl:
      'Skompresowano przestrzeń w mobilnej szufladzie opcji (MobileOptionsDrawer / OptionsCategoryContent): usunięto zbędne ramki kart i wewnętrzne tła w prawej kolumnie, pozostawiając czystą, zwartą listę wierszy z przełącznikami oszczędzającą pionową przestrzeń na ekranie smartfona.',
    summaryEn:
      'Compressed vertical space in the mobile options drawer (MobileOptionsDrawer / OptionsCategoryContent): removed bulky outer card borders and background wrappers in the right column, leaving a clean, compact flat list of switch rows optimized for mobile screen height.',
  },
  {
    version: '0.46.0',
    date: '2026-12-16',
    summaryPl:
      'Zastąpiono modal opcji w Powłoce Mobilnej dedykowaną, wysuwaną z lewej strony dwukolumnową szufladą opcji (MobileOptionsDrawer) bez obciążającego GPU rozmycia backdrop-blur: lewa kolumna prezentuje pionowe kategorie (Wtyczki, Mapa, Interfejs) z polami aktywacji o wysokości min. 44 px i ikonami przed nazwą, a prawa wyświetla właściwe przełączniki i ustawienia. Desktopowy modal OptionsModal pozostał bez zmian.',
    summaryEn:
      'Replaced the Options modal in Mobile Shell with a dedicated left-sliding 2-column drawer (MobileOptionsDrawer) without backdrop-blur overhead: the left column displays vertical categories (Plugins, Map, Interface) with 44px touch targets and icons before labels, while the right column displays the corresponding switches and controls. Desktop OptionsModal remains unchanged.',
  },
  {
    version: '0.45.7',
    date: '2026-12-16',
    summaryPl:
      'Uzupełniono dokumentację Powłoki Mobilnej (docs/mobilny-interfejs-i-slownik-ui.md) o zestawienie aktywnych trybów powłoki i progów rozdzielczości (telefon / mały tablet / desktop) oraz gwarancję nienaruszalności funkcji bazowej wersji desktopowej.',
    summaryEn:
      'Updated the Mobile Shell documentation (docs/mobilny-interfejs-i-slownik-ui.md) with the active shell modes and viewport thresholds (phone / compact tablet / desktop) and the desktop-baseline isolation guarantee.',
  },
  {
    version: '0.45.6',
    date: '2026-12-16',
    summaryPl:
      'Dodano dokumentację Powłoki Mobilnej i ujednolicony słownik nazewnictwa UI (docs/mobilny-interfejs-i-slownik-ui.md), opisujący izolację trybu mobilnego względem desktopu oraz trzy poziomy niezależnej modyfikacji sposobu wyświetlania paneli na urządzeniach mobilnych.',
    summaryEn:
      'Added Mobile Shell documentation and a unified UI terminology glossary (docs/mobilny-interfejs-i-slownik-ui.md) detailing mobile-vs-desktop isolation and the three levels for customizing panel presentation exclusively in mobile mode.',
  },
  {
    version: '0.45.5',
    date: '2026-12-16',
    summaryPl:
      'Usunięto wszystkie linie wiodące oraz przerywane okręgi pomocnicze z trybu wycinków koła (sector) w mobilnym menu pierścieniowym (MobileRadialContextMenu), pozostawiając czyste wycinki obu warstw wokół centralnego przycisku.',
    summaryEn:
      'Removed leading spoke lines and dashed concentric guide rings from sector mode in MobileRadialContextMenu, leaving clean arc wedges across both rings around the central button.',
  },
  {
    version: '0.45.4',
    date: '2026-12-16',
    summaryPl:
      'Naprawiono uruchamianie aplikacji po wcześniejszym błędzie ChunkLoadError: przełączono Service Worker (public/sw.js) w tryb pełnego pass-through bez buforowania w środowisku deweloperskim (env=dev / ais-dev-*), dodano wczesną aktualizację rejestracji Service Workera oraz jednorazowe samonaprawianie pamięci podręcznej w <head> przed hydratacją Reacta, zachowując pełną obsługę offline dla wersji produkcyjnej.',
    summaryEn:
      'Fixed app startup recovery after ChunkLoadError: switched the Service Worker (public/sw.js) to non-caching pass-through in development mode (env=dev / ais-dev-*) and added pre-hydration Service Worker updates plus guarded one-shot cache recovery in <head>, while preserving full offline shell caching for production builds.',
  },
  {
    version: '0.45.3',
    date: '2026-12-16',
    summaryPl:
      'Naprawiono błąd ChunkLoadError (app-pages-internals): zablokowano przechwytywanie i buforowanie niehashowanych paczek deweloperskich /_next/static/ przez Service Worker (public/sw.js), podniesiono wersję pamięci podręcznej w celu oczyszczenia starych wpisów oraz zrestartowano serwer aplikacji.',
    summaryEn:
      'Fixed ChunkLoadError (app-pages-internals): prevented the Service Worker (public/sw.js) from intercepting or caching unhashed Next.js development chunks under /_next/static/, bumped the cache namespace to purge stale entries, and restarted the dev server cleanly.',
  },
  {
    version: '0.45.2',
    date: '2026-12-16',
    summaryPl:
      'Poprawiono kształt i podświetlanie mobilnego menu pierścieniowego (MobileRadialContextMenu): w trybie wycinków koła (sector) usunięto kwadratowe cienie i ramki z przycisków oraz okrągłe halo w Ring 2, zastępując je dwuwarstwowym podświetleniem SVG dokładnie w kształcie wycinka łuku oraz centralnego kółka z dociętymi promieniami; naprawiono też obcinanie ramek i cieni w wariancie heksagonów poprzez zastąpienie CSS clip-path pełnymi wielokątami SVG.',
    summaryEn:
      'Fixed highlighting and geometry in the mobile radial context menu (MobileRadialContextMenu): in sector mode, removed square button box-shadows, borders, and circular Ring 2 halo artifacts in favor of true SVG arc-wedge highlights with trimmed spokes and central core glow; fixed hexagon border/shadow clipping by rendering crisp SVG polygons instead of CSS clip-path.',
  },
  {
    version: '0.45.1',
    date: '2026-12-16',
    summaryPl:
      'Zsynchronizowano kolor paska stanu urządzenia i tryb kolorów przeglądarki (meta theme-color oraz color-scheme) bezpośrednio z przełącznikiem motywu jasnego/ciemnego aplikacji PWA, usuwając blokujące reguły prefers-color-scheme oraz dodając wczesny skrypt inicjujący motyw przed hydratacją.',
    summaryEn:
      'Synchronized the device PWA status bar color and browser color scheme (meta theme-color and color-scheme) directly with the in-app light/dark theme toggle, removing static prefers-color-scheme overrides and adding a pre-hydration theme bootstrap script.',
  },
  {
    version: '0.45.0',
    date: '2026-12-16',
    summaryPl:
      'Dodano samodzielny moduł lokalizacji urządzenia (modules/deviceLocation/) z przyciskiem statusowym GPS na górnym pasku i w mobilnym menu systemowym SYS (zielony przy dokładnym sygnale, pomarańczowy przy słabym i czerwony przy błędzie), stałym przypisaniem rzeczywistego kursora Obserwatora do pozycji GPS urządzenia oraz niezależnym trybem Wirtualnego Obserwatora dla symulacji Viewshed i Line of Sight w innym punkcie mapy, wraz z opisem w dokumentacji.',
    summaryEn:
      'Added a self-contained device GPS location plugin (modules/deviceLocation/) with a status-colored GPS toggle in the desktop TopHeader and mobile SYS menu (green for good fix, amber for weak signal, red on error), continuous synchronization of the real Observer cursor to device GPS when active, and an independent Virtual Observer mode for Viewshed and Line of Sight simulations away from the operator position, plus dedicated module documentation.',
  },
  {
    version: '0.44.0',
    date: '2026-12-16',
    summaryPl:
      'Odchudzono aplikację i wdrożono pełną gotowość PWA: zastosowano leniwe ładowanie okien modalnych, paneli bocznych i nakładek mapowych (next/dynamic z zachowaniem stanu w Zustand/IndexedDB), wydzielono historię wersji z głównej paczki, ograniczono fonty do podzbiorów latin/latin-ext (PL/EN), usunięto nieużywane pakiety z package.json, ograniczono zbędny backdrop-blur na urządzeniach mobilnych oraz dodano manifest PWA, ikony PNG/SVG, lekki ręczny Service Worker (public/sw.js), przycisk instalacji aplikacji w Opcjach i mobilnym menu SYS wraz z raportem uproszczeń w docs/.',
    summaryEn:
      'Slimmed down the application and implemented full PWA installability: added lazy loading via next/dynamic for modals, secondary panels, and map overlays (preserving state in Zustand/IndexedDB), split changelog history out of the initial bundle, restricted fonts to latin/latin-ext subsets (PL/EN), removed unused packages from package.json, trimmed mobile backdrop-blur overhead, and added the PWA manifest, PNG/SVG icons, lightweight manual Service Worker (public/sw.js), in-app install controls in Options and Mobile SYS menu, plus a technical report in docs/.',
  },
  {
    version: '0.43.3',
    date: '2026-12-16',
    summaryPl:
      'Naprawiono rysowanie wszystkich ścieżek pomiędzy poziomami mobilnego menu kołowego (usunięto filtr SVG feGaussianBlur oparty na objectBoundingBox, który ukrywał linie pionowe i poziome, zastępując go warstwowymi liniami SVG) oraz usunięto rozmycie mapy (backdrop-blur) pod otwartym menu w celu odciążenia CPU i pamięci RAM.',
    summaryEn:
      'Fixed missing vertical and horizontal radial menu ray paths in MobileRadialContextMenu (replaced the objectBoundingBox feGaussianBlur SVG filter with crisp layered SVG strokes) and removed backdrop blur behind the radial menu overlay to keep the map sharp and lower CPU/RAM overhead.',
  },
  {
    version: '0.43.2',
    date: '2026-12-15',
    summaryPl:
      'Dodano samodzielny, jednoplikowy lookbook interfejsu w formacie HTML (public/horyzont-lookbook.html) prezentujący tokeny kolorów Light/Dark, promienie narożników, typografię, kanoniczne ikony lucide-react, klikalne okna modalne oraz interaktywny symulator powłoki Desktop, Mobile Landscape i dwupierścieniowego menu kołowego.',
    summaryEn:
      'Added a standalone, single-file interactive HTML UI Lookbook (public/horyzont-lookbook.html) showcasing Light/Dark tokens, corner radii, typography presets, canonical lucide-react icons, clickable modal windows, and an interactive Desktop, Mobile Landscape, and 2-ring radial context menu simulator.',
  },
  {
    version: '0.43.1',
    date: '2026-12-15',
    summaryPl:
      'Usunięto synchroniczne wywołania setState wewnątrz useEffect w komponentach WorkspaceShell oraz MobileRadialContextMenu (pochodny stan efektów i kluczowana podstruktura menu pierścieniowego), usuwając błędy ESLint (react-hooks/set-state-in-effect) i przywracając poprawne działanie serwera deweloperskiego.',
    summaryEn:
      'Removed synchronous setState-in-effect calls in WorkspaceShell and MobileRadialContextMenu (derived state and keyed radial menu inner subtree), resolving ESLint react-hooks/set-state-in-effect errors and restoring clean dev server startup.',
  },
  {
    version: '0.43.0',
    date: '2026-12-15',
    summaryPl:
      'Wdrożono izolowaną, poziomą powłokę mobilną UI/UX (components/mobile/) z automatyczną detekcją smartfonów w pionie i poziomie (Moto G24/G54, Tab A9 w trybie PWA/fullscreen) oraz ręcznym przełącznikiem Auto / Desktop / Mobile w Opcjach → Interfejs. Usunięto górny pasek w trybie mobilnym na rzecz lewego paska z literą „H”, konfigurowalnych slotów S01..S10, przycisku Menu Systemowego nad zębatką, wolnej prawej krawędzi z szewronem i gestem wysuwania jednej szuflady naraz (zamykanej wyłącznie świadomym przesunięciem), priorytetowego centrowania i przycisków +/- w prawym rogu oraz animowanego, dwupierścieniowego mockupu cyrkularnego menu kontekstowego (koła/heksagon/wycinki, kodowanie kolorami, poświata ścieżki, podpowiedź u góry mapy oraz indeksy deweloperskie W1/W2).',
    summaryEn:
      'Implemented an isolated, landscape-first Mobile UI/UX Shell (components/mobile/) with automatic portrait and landscape smartphone detection (Moto G24/G54, Tab A9 under PWA/fullscreen) alongside a manual Auto / Desktop / Mobile switcher under Options → Interface. Removed TopHeader in Mobile mode in favor of a left navigation rail anchored by "H", configurable S01..S10 slots, a consolidated System Menu button directly above Options, an unobstructed right map edge with chevron/swipe right-drawer trigger under a strict single-drawer swipe-to-close policy, glove-friendly priority Center and +/- corner controls, and an animated 2-ring radial context menu mockup (circles/hexagon/sectors, color-coded categories, progressive path glow, top-of-map hint bar, and Developer Mode W1/W2 indices).',
  },
  {
    version: '0.42.11',
    date: '2026-12-15',
    summaryPl:
      'Zablokowano przypadkowe zamykanie okna wyboru trybu pracy i formularzy zakładania lub dołączania do operacji po kliknięciu poza obszarem okna (components/OperationModeModal.tsx — disableBackdropClose).',
    summaryEn:
      'Prevented accidental dismissal of the Operation Mode modal and its create/join forms when clicking outside the dialog on the backdrop (components/OperationModeModal.tsx — disableBackdropClose).',
  },
  {
    version: '0.42.10',
    date: '2026-12-15',
    summaryPl:
      'Uproszczono stopkę autorską do czystego zapisu „© Wojciech Skrzypek” bez przedrostka „Dane autorskie” oraz wyodrębniono wspólny komponent stopki (components/AppColophonFooter.tsx), umieszczając ją zarówno w oknie Opcje, jak i w początkowym oknie wyboru trybu pracy (components/OperationModeModal.tsx).',
    summaryEn:
      'Simplified the author footer to a clean "© Wojciech Skrzypek" line without the "Credits" prefix and extracted a shared footer component (components/AppColophonFooter.tsx) rendered in both the Options modal and the startup Operation Mode modal (components/OperationModeModal.tsx).',
  },
  {
    version: '0.42.9',
    date: '2026-12-15',
    summaryPl:
      'Dodano w dolnej części okna Opcje (components/OptionsModal.tsx, lib/config/appBrand.ts) zwięzłą stopkę z danymi autorskimi (Wojciech Skrzypek), nazwą aplikacji, aktualną wersją oraz rokiem i miesiącem wydania.',
    summaryEn:
      'Added a compact footer in the Options modal (components/OptionsModal.tsx, lib/config/appBrand.ts) showing author credits (Wojciech Skrzypek), application name, current version, and release month/year.',
  },
  {
    version: '0.42.8',
    date: '2026-12-15',
    summaryPl:
      'Przeniesiono odczyt pozycji obserwatora z mapy bezpośrednio na górny pasek nawigacyjny (components/TopHeader.tsx) jako czystą, wyśrodkowaną nakładkę tekstową o dwukrotnie większym rozmiarze czcionki (bez ramki i bez zasłaniania mapy).',
    summaryEn:
      'Moved the observer position readout off the map and directly onto the top navigation bar (components/TopHeader.tsx) as a clean centered typographic overlay at double font size (borderless, keeping the map clear).',
  },
  {
    version: '0.42.7',
    date: '2026-12-15',
    summaryPl:
      'Dodano przełącznik „Pozycja obserwatora” bezpośrednio nad wyborem układu siatki w panelu Siatka współrzędnych (modules/grid/gridStore.ts, GridFloatingPanel.tsx, GridMapLayer.tsx). Po jego włączeniu aktualna pozycja obserwatora wyświetla się na środku górnego paska nad mapą w formacie aktywnego układu siatki (MGRS, UTM lub WGS84 DMS).',
    summaryEn:
      'Added an "Observer position" toggle directly above the Grid system selector in the Coordinate Grid panel (modules/grid/gridStore.ts, GridFloatingPanel.tsx, GridMapLayer.tsx). When enabled, the observer coordinates appear centered at the top of the map formatted in the active grid system (MGRS, UTM, or WGS84 DMS).',
  },
  {
    version: '0.42.6',
    date: '2026-12-15',
    summaryPl:
      'Dodano w zakładce Opcje → Mapa przełącznik „Informacja o źródłach mapy” pozwalający ukryć panelik atrybucji w prawym dolnym rogu mapy. Dodatkowo dok przyrządów nawigacyjnych (Kompas i Kątomierz) automatycznie omija informację o mapie, gdy jest włączona, a po jej wyłączeniu opada dokładnie na wysokość lewego paska współrzędnych.',
    summaryEn:
      'Added a "Map source attribution notice" switch under Options → Map to hide the bottom-right MapLibre attribution badge. Additionally, the navigation instruments dock (Compass and Protractor) automatically clears the attribution box when visible and sits flush on the bottom-left coordinate readout baseline when hidden.',
  },
  {
    version: '0.42.5',
    date: '2026-12-15',
    summaryPl:
      'Przeniesiono dok przyrządów nawigacyjnych (Kompas i Kątomierz w GridInstrumentsDock) do prawego dolnego rogu mapy (bottom-3 right-3 z-20), jeden obok drugiego dokładnie na wysokości lewego paska odczytu współrzędnych.',
    summaryEn:
      'Moved the on-map navigation instruments dock (Compass and Protractor in GridInstrumentsDock) to the bottom-right corner of the map (bottom-3 right-3 z-20), side by side aligned with the bottom-left coordinate readout bar.',
  },
  {
    version: '0.42.4',
    date: '2026-12-15',
    summaryPl:
      'Uproszczono wybór koloru podświetlenia w palecie Siatki współrzędnych do jednego rzędu czterech przycisków z kolorowymi kwadracikami (bez opisów tekstowych), zachowując adaptacyjną paletę i przełącznik „Automatyczny kontrast”.',
    summaryEn:
      'Simplified the Coordinate Grid highlight picker into a single row of four icon-free color square buttons while keeping the adaptive palette and "Auto-contrast" switch.',
  },
  {
    version: '0.42.3',
    date: '2026-12-15',
    summaryPl:
      'Dodano modułowy przełącznik „Automatyczny kontrast” w palecie Siatki współrzędnych (lib/grid/gridColors.ts, gridStore.ts, GridFloatingPanel.tsx, GridMapLayer.tsx), który w zależności od jasnego lub ciemnego podkładu mapy automatycznie przyciemnia odcień podświetlenia (np. głęboka zieleń, ciemny teal, ciemny pomarańcz na jasnym OSM) oraz dostosowuje jasność linii i etykiet brzegowych.',
    summaryEn:
      'Added a modular "Auto-contrast" switch to the Coordinate Grid palette (lib/grid/gridColors.ts, gridStore.ts, GridFloatingPanel.tsx, GridMapLayer.tsx) that automatically deepens grid highlight shades (e.g., deep green, deep teal, burnt orange on light OSM basemaps) and adapts line/tick brightness to the active light or dark map style.',
  },
  {
    version: '0.42.2',
    date: '2026-12-15',
    summaryPl:
      'Utworzono dokumentację techniczną oraz podręcznik użytkownika dla modułu map offline i lokalnych danych DEM PMTiles (docs/mechanika-pmtiles-i-map-offline.md), opisującą źródła i magazyn danych, strukturę kodu, warstwy komunikacji oraz szczegółowy mechanizm fallbacku na mapy online.',
    summaryEn:
      'Added user guide and developer architecture documentation for the PMTiles offline basemap and local DEM module (docs/mechanika-pmtiles-i-map-offline.md), covering data sources, storage layout, code components, communication layers, and the online map/DEM fallback pipeline.',
  },
  {
    version: '0.42.1',
    date: '2026-12-15',
    summaryPl:
      'Naprawiono brak reakcji przycisku modułu map offline PMTiles pod ikoną pogody: dodano jawne pointer-events-auto dla przycisku oraz hosta portalu w prawym górnym rogu mapy, podniesiono warstwę kontrolek mapowych (z-[28]) ponad warstwy rysowania i wyboru obszaru oraz osadzono pływający panel PMTiles wewnątrz sceny mapy obok przycisków (a na telefonach jako dolny arkusz).',
    summaryEn:
      'Fixed unclickable PMTiles offline maps trigger button beneath the weather icon: added explicit pointer-events-auto on both the trigger button and the top-right portal host, elevated the top-right map controls stack (z-[28]) above drawing and ROI capture overlays, and anchored the PMTiles floating panel inside main_stage alongside the right controls on desktop (and as a bottom sheet on mobile).',
  },
  {
    version: '0.42.0',
    date: '2026-12-14',
    summaryPl:
      'Wdrożono w pełni niezależny, odmontowywalny moduł map offline i lokalnego terenu DEM w standardzie PMTiles (modules/pmtiles/ oraz lib/pmtiles/) zaprojektowany pod PWA, Capacitor i Kotlin. Zachowano dotychczasową mapę online (OSM + Terrarium DEM) jako stan domyślny oraz płynny fallback w trybie Hybryda (PMTiles -> Online API) i pełne odcięcie sieci w trybie Offline. Dodano własny kodek PMTiles v3 (krzywa Hilberta, odczyt z przesunięciem, pakowacz i ekstraktor wycinków), magazyn binarny OPFS z awaryjnym IndexedDB, pobieranie własnych fragmentów mapy i DEM na urządzenie, import/eksport plików .pmtiles oraz integrację DEM z LoS, Viewshed i odczytem wysokości.',
    summaryEn:
      'Implemented a standalone, unmount-safe PMTiles offline basemap and local DEM module (modules/pmtiles/ and lib/pmtiles/) structured for PWA, Capacitor, and future Kotlin migration. Preserved the existing online basemap (OSM + Terrarium DEM) as the default mode alongside seamless online fallback in Hybrid mode (PMTiles -> Online API) and zero-network Offline mode. Added a pure TypeScript PMTiles v3 codec (Hilbert addressing, range reader, fragment archive packager, and subset extractor), OPFS binary storage adapter with IndexedDB fallback, in-app regional/fragment downloading, .pmtiles file import/export, and local DEM wiring for LoS, Viewshed, and cursor elevation.',
  },
  {
    version: '0.41.1',
    date: '2026-12-14',
    summaryPl:
      'Usunięto etykietę techniczną źródła DEM („Model awaryjny (offline)”) z dolnego paska odczytu pozycji na mapie oraz dodano w oknie Opcji zakładkę „Mapa” z przełącznikami ukrywania całego paska współrzędnych oraz uproszczonego dziesiętnego zapisu WGS84 obok aktywnego układu siatki.',
    summaryEn:
      'Removed the technical DEM source label ("Fallback terrain (offline)") from the bottom-left map readout bar and added a "Map" tab in Options with toggles for the entire coordinates readout bar and the simplified decimal WGS84 readout alongside the active grid format.',
  },
  {
    version: '0.41.0',
    date: '2026-12-14',
    summaryPl:
      'Uruchomiono dwa kolejne silniki siatek współrzędnych offline — pełną siatkę metryczną UTM (lib/grid/utm.ts) oraz siatkę geograficzną WGS84 (lib/grid/wgs84.ts) — wspierane przez współdzielony moduł przycinania i etykiet brzegowych (lib/grid/gridGeometry.ts). W palecie dotykowej siatki odblokowano natychmiastowe przełączanie między MGRS, UTM i WGS84 ze wspólnym skalowaniem automatycznym aż do 1 m / 0.00001° przy dużym zbliżeniu, zsynchronizowano dolny odczyt kursora na mapie z wybranym układem (MGRS / UTM / DMS + WGS84) oraz dodano kopiowanie UTM w menu kontekstowym mapy.',
    summaryEn:
      'Implemented the remaining two offline coordinate grid scripts — full metric UTM (lib/grid/utm.ts) and geographic WGS84 graticule (lib/grid/wgs84.ts) — backed by shared geometry clipping and edge-tick helpers (lib/grid/gridGeometry.ts). Unlocked live switching between MGRS, UTM, and WGS84 in the touch grid palette with automatic zoom scaling down to 1 m / 0.00001°, synced the bottom-left MapViewport cursor readout with the active grid system (MGRS / UTM / DMS alongside decimal WGS84), and added Copy UTM to the map context menu.',
  },
  {
    version: '0.40.0',
    date: '2026-12-14',
    summaryPl:
      'Wdrożono wbudowany, stały (poza rejestrem wtyczek) moduł siatki współrzędnych i przyrządów nawigacyjnych (modules/grid/ oraz lib/grid/) oparty w 100% na lokalnych obliczeniach matematycznych offline bez pobierania zewnętrznych siatek przez API. Dodano pełną siatkę prostokątną MGRS (strefy GZD z wyjątkami 32V/Svalbard, kwadraty 100 km, automatyczne skalowanie rastra od 100 km aż do 1 m przy dużym przybliżeniu) z przycinanymi etykietami współrzędnych na czterech krawędziach mapy, dotykową pływającą paletę z lewego paska narzędziowego (wybór układu MGRS/UTM/WGS84, 4 tryby podświetlenia, jasność 25–100%, centralnie wyłączalne podpowiedzi oraz sloty pod kompas i kątomierz), odczyt MGRS w dolnym pasku kursora, kopiowanie współrzędnych MGRS/WGS84 w menu kontekstowym mapy oraz kontrakt zdarzeń (horizon:query-own-position) i pozycję urządzenia w appStore pod przyszły czat i GPS.',
    summaryEn:
      'Added a permanent, built-in Coordinate Grid & Navigation Instruments module (modules/grid/ and lib/grid/, outside pluginRegistry) powered 100% by deterministic offline math with zero external grid downloads. Implemented full MGRS rectangular grids (GZD zones with Norway 32V and Svalbard exceptions, 100 km squares, and automatic zoom scaling from 100 km down to 1 m at close zoom) with 4-edge marginalia coordinate ticks, a touch-first floating palette from the left ActivityRail (MGRS active + Stage 2 UTM/WGS84 slots, 4 highlight colors, 25–100% brightness, centrally toggleable tooltips, and permanent Compass/Protractor dock slots), live MGRS readout alongside WGS84 in MapViewport, MGRS/WGS84 coordinate copying in the map context menu, and a shared device position / own-position query contract in appStore for upcoming GPS and tactical chat features.',
  },
  {
    version: '0.39.1',
    date: '2026-12-14',
    summaryPl:
      'Zastąpiono rozbudowane tekstowe przełączniki motywu aplikacji (TopHeader) oraz trybu podkładu mapy (MapViewport) kompaktowymi, jednolicie zwymiarowanymi przyciskami ikonowymi (32×32 px desktop / 44×44 px mobile): dzielonym okręgiem kontrastu (Contrast) dla stylu całej aplikacji oraz ikoną mapy ze wskaźnikiem dnia/nocy (Map + Sun/Moon) wyłącznie dla podkładu mapy.',
    summaryEn:
      'Replaced the text-heavy app theme switcher (TopHeader) and basemap style switcher (MapViewport) with compact, uniformly sized icon toggle buttons (32×32px desktop / 44×44px mobile): a split contrast circle (Contrast) for the overall app theme and a map icon paired with a Sun/Moon indicator (Map + Sun/Moon) exclusively for the map basemap.',
  },
  {
    version: '0.39.0',
    date: '2026-12-14',
    summaryPl:
      'Dodano przycisk koła zębatego na dole lewego paska narzędziowego oraz samodzielny, wyśrodkowany modal Opcji (OptionsModal, poza rejestrem wtyczek) z pierwszą zakładką przełączników dla wszystkich 7 zarejestrowanych wtyczek. Wdrożono trwały zapis stanu wyłączonych wtyczek w pamięci przeglądarki (localStorage) z synchronizacją przez centralny hub stanu (useAppStore) oraz automatyczne ukrywanie ikon paska bocznego i zamykanie aktywnych paneli po wyłączeniu powiązanej wtyczki.',
    summaryEn:
      'Added a bottom gear button to the left ActivityRail and a standalone, centered OptionsModal (outside pluginRegistry) with an extensible tab bar starting with the Plugins toggle list for all 7 registered plugins. Implemented browser localStorage persistence for disabledModules synced through the central appStore hub, along with automatic hiding of sidebar triggers and closure of open panels when a plugin is disabled.',
  },
  {
    version: '0.38.1',
    date: '2026-12-14',
    summaryPl:
      'Przeniesiono pływającą paletę Opcji deweloperskich (DevToolsFloatingPanel) do głównej strefy roboczej mapy (main_stage) w tym samym miejscu i formacie co palety warstw — bezpośrednio przy lewej pionowej belce narzędziowej (top-3 left-3, z-[24]).',
    summaryEn:
      'Moved the Developer Options floating panel (DevToolsFloatingPanel) into the main map stage slot in the exact top-left position and sizing used by layer palettes, directly alongside the left vertical activity rail (top-3 left-3, z-[24]).',
  },
  {
    version: '0.38.0',
    date: '2026-12-14',
    summaryPl:
      'Wyodrębniono i odizolowano Opcje deweloperskie (devTools) jako samodzielną, odmontowywalną wtyczkę w pluginRegistry (obsługiwaną przez disabledModules), usuwając powiązania między gpsServer a devTools oraz ślady trybu dev z MapViewport i WorkspaceShell. Wydzielono współdzielony komponent TrackerTelemetryLayer oraz portal dolnego stosu kart na mapie. Wyłączenie modułu w palecie bezpiecznie ukrywa przycisk DEV, znaczniki symulatora GPS i otwarte karty, a tymczasowy skrót klawiszowy Ctrl+Shift+D pozwala ponownie włączyć i otworzyć moduł.',
    summaryEn:
      'Extracted and isolated Developer Options (devTools) into a standalone, unmount-safe plugin in pluginRegistry (gated by disabledModules), eliminating cross-coupling between gpsServer and devTools as well as dev-specific code in MapViewport and WorkspaceShell. Extracted a shared TrackerTelemetryLayer UI component and a bottom-left telemetry card portal stack. Disabling the module cleanly hides the DEV header trigger, mock GPS trackers, and open cards, while the temporary Ctrl+Shift+D shortcut toggles or re-enables the module.',
  },
  {
    version: '0.37.0',
    date: '2026-12-14',
    summaryPl:
      'Przekształcono analizę zasięgu widzenia (Viewshed) oraz profil terenu LoS w całkowicie niezależne, odwracalne wtyczki w pluginRegistry (obsługiwane przez disabledModules) bez jakiegokolwiek zapisu w GeoJSON, stanie projektu JSON, horizon.config.json czy operation.json. Przeniesiono własne źródła i warstwy MapLibre z rdzenia MapViewport do wnętrza modułów VisibilityMapLayer i LosMapLayer z czystym sprzątaniem przy odmontowaniu oraz uwolniono rdzeń mapy od powiązań z punktem obserwatora i legendą analizy.',
    summaryEn:
      'Refactored Viewshed (visibility) and Line-of-Sight (los) into fully standalone, toggleable plugins registered in pluginRegistry (gated by disabledModules) with zero persistence in GeoJSON, project state JSON, horizon.config.json, or operation.json. Moved MapLibre sources and layers out of core MapViewport into VisibilityMapLayer and LosMapLayer with clean unmount teardown, and decoupled map centering/picking from observer defaults.',
  },
  {
    version: '0.36.3',
    date: '2026-12-14',
    summaryPl:
      'Usunięto pływającą nakładkę statusu synchronizacji nad mapą (SyncStatusBadge) oraz podpięto sygnalizację połączenia z Google Drive bezpośrednio do przycisku chmurki synchronizacji na górnym pasku (świeci na zielono przy aktywnym połączeniu z Dyskiem Google i wyświetla bieżący status w podpowiedzi).',
    summaryEn:
      'Removed the floating map sync status overlay (SyncStatusBadge) and moved Google Drive connection status directly onto the TopHeader sync Cloud icon button (lights up green when Google Drive is connected and shows live status in its tooltip).',
  },
  {
    version: '0.36.2',
    date: '2026-12-14',
    summaryPl:
      'Wyśrodkowano okno profilu i zmiany nazwy użytkownika (OperatorIdentityModal) zgodnie z pozostałymi oknami modalnymi aplikacji.',
    summaryEn:
      'Centered the operator profile and username modal (OperatorIdentityModal) to match all other modals in the application.',
  },
  {
    version: '0.36.1',
    date: '2026-12-14',
    summaryPl:
      'Zastąpiono przycisk „Eksport JSON” w prawym górnym rogu paska TopHeader kompaktowym przyciskiem z ikoną dyskietki oraz podpowiedzią „Zapisz stan projektu” (PL/EN).',
    summaryEn:
      'Replaced the "Export JSON" button in the top-right TopHeader bar with a compact floppy-disk Save icon button and "Save project state" tooltip (PL/EN).',
  },
  {
    version: '0.36.0',
    date: '2026-12-14',
    summaryPl:
      'Całkowicie wyzerowano dane startowe aplikacji (brak domyślnych warstw, obiektów na mapie, meldunków, przykładowych operatorów oraz startowych wiadomości czatu; neutralna nazwa operacji startowej i brak automatycznie zaznaczonego punktu). Przeniesiono klucz pamięci przeglądarki na v2 z automatycznym czyszczeniem starszych migawek v1, dzięki czemu dawne warstwy i znaczniki demo nie powrócą po przeładowaniu. Zabezpieczono normalizację paczek JSON (jsonBundle.ts), usuwanie wszystkich warstw oraz pusty stan Menedżera Warstw (PL/EN) przy zerowej liczbie warstw.',
    summaryEn:
      'Completely cleared all initial seed data (zero default layers, map objects, reports, sample operators, or sample chat messages; neutral default operation name and no preselected object). Bumped browser storage snapshots to v2 with automatic cleanup of legacy v1 cache keys so old demo layers and markers cannot reappear on reload. Hardened JSON bundle normalization (jsonBundle.ts), deletion down to zero layers, and empty-state copy in LayerManagerModule (PL/EN) for zero-layer workspaces.',
  },
  {
    version: '0.35.0',
    date: '2026-12-14',
    summaryPl:
      'Przebudowano górny pasek narzędzi (TopHeader): usunięto mylący przycisk symulacji połączenia z Hubem („Połączony z Hubem”) oraz zastąpiono go rzeczywistą detekcją stanu sieci przeglądarki (useBrowserOnline), wydzielono okno profilu operatora (OperatorIdentityModal) z kodu nagłówka do samodzielnego komponentu na wzór OperationModeModal i SyncConfigModal oraz zamieniono przyciski wyboru operacji/HQ, magazynu Sync i profilu użytkownika na spójne, kompaktowe przyciski ikonowe z opisowymi podpowiedziami i celami dotykowymi >=44 px na urządzeniach mobilnych.',
    summaryEn:
      'Rebuilt the TopHeader bar: completely removed the misleading simulated Hub connection toggle ("Hub Connected") in favor of live browser connectivity detection (useBrowserOnline), extracted the operator profile dialog into a standalone OperatorIdentityModal component matching OperationModeModal and SyncConfigModal, and converted the HQ/operation mode, Storage/Sync, and user profile actions into clean compact icon buttons with descriptive tooltips and >=44px mobile touch targets.',
  },
  {
    version: '0.34.1',
    date: '2026-12-14',
    summaryPl:
      'Naprawiono brak reakcji przycisku warstw pogody (dodano jawne pointer-events-auto na portalu przycisków w prawym górnym rogu i podniesiono HUD MapViewport ponad warstwę rysowania z-[12]) oraz uwolniono paletę pogody i uchwyty obszarów z pułapki z-[5] przy zachowaniu renderowania rastra pogody pod symbolami. Przepięto WeatherModule do rejestru pluginRegistry jako w pełni niezależny moduł mapowy z czystym odmontowaniem zapytań, pętli animacji, menu PPM i blokady mapy oraz przełącznikiem włącz/wyłącz w Opcjach deweloperskich.',
    summaryEn:
      'Fixed unresponsive weather layer trigger buttons (added explicit pointer-events-auto to the top-right portal controls and raised MapViewport HUD controls above the z-[12] drawing layer) and freed the floating weather palette and edit handles from the z-[5] stacking trap while keeping weather rasters beneath symbols. Registered WeatherModule into pluginRegistry as a fully independent map plugin with clean unmount cleanup and a runtime ON/OFF toggle in Developer Options.',
  },
  {
    version: '0.34.0',
    date: '2026-12-14',
    summaryPl:
      'Wdrożono hybrydowy znacznik „Pineska-Pieczęć” (Wariant B) dla symboli kartograficznych przekształconych w punkty POI: okrągły medalion z krótkim dolnym grotem kotwiczącym na współrzędnych symbolu, przerywanym pierścieniem zewnętrznym, osadzonym oryginalnym glifem symbolu w jego kolorze warstwy, obsługą wysokiego priorytetu i gwiazdki ulubionych oraz bezpośrednim otwieraniem karty POI po kliknięciu na mapie.',
    summaryEn:
      'Implemented the Variant B "Pinned Crest" hybrid map marker for cartographic symbols promoted to POIs: a circular medallion with a sharp bottom coordinate pointer tip, dashed outer halo arc, embedded original SymbolGlyph in its layer color, high-priority & favorite indicators, and direct POI inspector opening on map click.',
  },
  {
    version: '0.33.6',
    date: '2026-12-09',
    summaryPl:
      'Usunięto etykiety „HQ” oraz oznaczenia grupy przy ikonach punktów POI na mapie i w karcie podglądu na mapie, dzięki czemu punkty nadane przez HQ nie są wizualnie wyróżniane na mapie. Jednocześnie zaostrzono blokadę edycji i tworzenia punktów HQ w panelu POI tak, aby punkty HQ były zablokowane (tylko do odczytu) dla wszystkich operatorów spoza grupy HQ.',
    summaryEn:
      'Removed "HQ" and team scope badges next to POI map pins and from the map inspector card subtitle so HQ-assigned POIs are no longer visually distinguished on the map. Tightened HQ POI permissions in the POI panel so HQ catalog items remain locked (read-only) for anyone outside the HQ group.',
  },
  {
    version: '0.33.5',
    date: '2026-12-09',
    summaryPl:
      'Usunięto zbędny dolny przełącznik rozwijania/zwijania panelu bocznego z paska ActivityRail (panel otwierany i zamykany jest bezpośrednio przez aktywne ikony paneli) oraz wyczyszczono powiązane propsy i klucze tłumaczeń.',
    summaryEn:
      'Removed the redundant bottom side-panel collapse/expand toggle button from ActivityRail (panels toggle directly via their rail icons) and cleaned up unused props and translation keys.',
  },
  {
    version: '0.33.4',
    date: '2026-12-09',
    summaryPl:
      'Dopasowano wysokość przełącznika stylu mapy (Mapa / Ciemna) w prawym górnym rogu do dokładnej wysokości przycisku przybliżania (+) poprzez dodanie wariantu rozmiaru xs (32 px na desktopie / 44 px na urządzeniach mobilnych) w SegmentedControl.',
    summaryEn:
      'Matched the top-right basemap style switcher (Map / Dark) height exactly to the zoom-in (+) button (32px desktop / 44px mobile) by adding an xs size variant to SegmentedControl.',
  },
  {
    version: '0.33.3',
    date: '2026-12-09',
    summaryPl:
      'Usunięto z paska bocznego ActivityRail zduplikowane przyciski wskazywania obserwatora, linii LoS oraz przełączania stylu mapy (dostępne w menu kontekstowym mapy), usunięto przyciski obserwatora i LoS z lewego górnego rogu mapy oraz przeniesiono przełącznik stylu mapy (Mapa / Ciemna) do prawego górnego rogu na wysokość i na lewo od przycisku przybliżania (+).',
    summaryEn:
      'Removed redundant observer pick, LoS target pick, and basemap style buttons from ActivityRail (already exposed via the map context menu), removed the top-left observer and LoS buttons from MapViewport, and moved the basemap style switcher (Map / Dark) to the top-right corner directly left of the zoom-in (+) button.',
  },
  {
    version: '0.33.2',
    date: '2026-12-09',
    summaryPl:
      'Ujednolicono nagłówek panelu drzewa przestrzeni roboczej (WorkspaceTreePanel) ze stylem pozostałych paneli bocznych poprzez usunięcie zbędnego przycisku zamykania oraz etykiety po prawej stronie nagłówka, pozostawiając belkę przycisków poniżej bez zmian.',
    summaryEn:
      'Aligned the Workspace Tree panel header (WorkspaceTreePanel) with all other sidebar panels by removing the extra close button and right-side header text while leaving the controls bar below unchanged.',
  },
  {
    version: '0.33.1',
    date: '2026-12-09',
    summaryPl:
      'Zmieniono znacznik samodzielnych punktów POI na mapie na standardową ikonę MapPin z biblioteki Lucide przeskalowaną do rozmiaru mapowego i zakotwiczoną ostrym grotem na dokładnych współrzędnych (z zachowaniem stanów zaznaczenia, edycji i wysokiego priorytetu). Usunięto wybór oraz filtr priorytetu z formularza POI i listy punktów, zastępując go dwoma przyciskami ikonowymi po lewej stronie przycisku Anuluj pod polem notatki operacyjnej: gwiazdką dodawania do ulubionych oraz przyciskiem z wykrzyknikiem w trójkącie przełączającym wysoki priorytet.',
    summaryEn:
      'Updated standalone POI map markers to use the standard Lucide MapPin icon scaled for map legibility and anchored by its bottom tip at exact coordinates (preserving selected, draft-drag, and high-priority visual states). Removed priority dropdown and filter controls from the POI form and list, replacing them with two quick icon toggle buttons immediately left of Cancel below the operational notes field: Favorite Star and High-Priority AlertTriangle (!).',
  },
  {
    version: '0.33.0',
    date: '2026-12-09',
    summaryPl:
      'Naprawiono przesunięcie znaczników GPS oraz POI względem klikniętej pozycji na mapie oraz ich wychodzenie ponad górną belkę aplikacji (zachowano klasę pozycjonującą maplibregl-marker przy aktualizacjach DOM, przeniesiono etykiety i plakietki poza przepływ centrowania znacznika oraz dodano izolację warstw z-index i overflow-hidden na kontenerze mapy i belce TopHeader). Rozbudowano Paletę Opcji Deweloperskich o obsługę do 4 jednoczesnych punktów testowych GPS MOCKUP (dodawanie, przełączanie aktywnego slotu #1–#4, wskazywanie pozycji na mapie, centrowanie, obrót kursu i usuwanie) w celu wygodnego testowania stosu kart telemetrii z Ctrl+LPM.',
    summaryEn:
      'Fixed GPS tracker and POI marker coordinate offset relative to the clicked cursor position and prevented markers from painting above the top application header (preserved MapLibre marker positioning classes during DOM updates, moved badges/labels out of marker centering flow, and added stacking isolation and overflow clipping on the map stage and TopHeader). Expanded Developer Options to support up to 4 simultaneous GPS MOCKUP tracker points (#1–#4 slot switching, add/remove, map coordinate picking, focus, and heading rotation) for testing multi-tracker Ctrl+Click card stacks.',
  },
  {
    version: '0.32.0',
    date: '2026-12-09',
    summaryPl:
      'Dodano podgląd na żywo tworzonego samodzielnego punktu POI bezpośrednio na mapie jeszcze przed zapisaniem oraz możliwość płynnego przesuwania nowego i edytowanego samodzielnego POI kursorem i LPM (oraz dotykiem) z natychmiastową aktualizacją współrzędnych. Naprawiono też pięć błędów interakcji mapowych: utratę zaznaczenia symboli/napisów/ramek mediów przez propagację zdarzenia click, wygaszanie wybranej karty GPS MOCKUP TRACKER przy wyłączeniu odbioru Traccara, przechwytywanie kliknięć przez piny POI i trackerów podczas trybów wskazywania punktu na mapie, kolejność Escape, czyszczenie pickMode i odświeżenie referencji w DevTools oraz brak podglądu obiektów zablokowanych w menu kontekstowym PPM.',
    summaryEn:
      'Added live map pin preview for standalone POI drafts prior to saving along with direct cursor+LPM (and touch) drag-to-move for both new and existing standalone POIs with real-time coordinate sync. Also fixed five map interaction bugs: immediate click deselection on point symbols/text annotations/media frames, clearing selected mock GPS cards when disabling the Traccar receiver, POI/tracker markers intercepting coordinate-pick mode clicks, DevTools Escape priority/pick-mode cleanup/stale focus reference and mobile positioning, and missing read-only inspection action in the right-click context menu for locked objects.',
  },
  {
    version: '0.31.0',
    date: '2026-12-09',
    summaryPl:
      'Dodano odizolowany moduł Palety Opcji Deweloperskich (modules/devTools/) uruchamiany pływającym oknem z dyskretnego przycisku DEV przy numerze wersji w nagłówku (lub skrótem Ctrl+Shift+D) bez modyfikowania istniejących paneli bocznych. W palecie udostępniono suwak włączający lokalny testowy tracker „GPS MOCKUP TRACKER” wyłącznie w pamięci przeglądarki (bez zapisu do webhooka Traccara ani Redisa) z możliwością wskazania jego pozycji kliknięciem na mapie, przeniesienia na środek mapy, centrowania widoku i obrotu kursu — obsługujący wszystkie docelowe interakcje kart telemetrii.',
    summaryEn:
      'Added an isolated Developer Options floating palette module (modules/devTools/) triggered from a discreet DEV button next to the version badge in TopHeader (or Ctrl+Shift+D) without cluttering existing side panels. Included a client-only "GPS MOCKUP TRACKER" visibility switch with map coordinate picking, snap-to-map-center, focus, and heading step controls — rendered without writing to the Traccar webhook or Redis while supporting full telemetry inspector interactions.',
  },
  {
    version: '0.30.1',
    date: '2026-12-09',
    summaryPl:
      'Naprawiono błędy reguł React Hooks / React Compiler (aktualizacja referencji w useEffect w mapInteractions.ts, kolejność deklaracji polygonSessionActiveRef przed useEscapeAction w MapDrawingModule.tsx oraz detekcja montowania po stronie klienta przez useSyncExternalStore w ModalDialog.tsx), przywracając poprawne budowanie produkcyjne i start serwera.',
    summaryEn:
      'Fixed React Hooks / React Compiler lint errors (moved handlerRef assignment into useEffect in mapInteractions.ts, declared polygonSessionActiveRef before useEscapeAction in MapDrawingModule.tsx, and replaced effect setState with useSyncExternalStore in ModalDialog.tsx), restoring clean builds and dev server startup.',
  },
  {
    version: '0.30.0',
    date: '2026-12-09',
    summaryPl:
      'Wdrożono centralny rejestr reguł interakcji mapowych (lib/map/mapInteractions.ts): priorytetową obsługę klawisza Escape, regułę odznaczania kliknięciem w pustą mapę z ochroną aktywnej sesji edycji, podgląd obiektów na zablokowanych warstwach bez otwierania paska rysowania oraz pionowy stos kart trackerów GPS (Ctrl+LPM dla wielu trackerów jednocześnie z zachowaniem pełnej telemetrii). Ujednolicono okna modalne (ModalDialog), pływające i boczne panele (PanelFrame), karty informacyjne mapy (MapInspectorCard) oraz mikro-kontrolki UI, usunięto kolizję wskaźnika synchronizacji z przyciskami mapy, poprawiono cele dotykowe (>=44 px na urządzeniach mobilnych) i zsynchronizowano słowniki i18n PL/EN.',
    summaryEn:
      'Implemented centralized map interaction rules (lib/map/mapInteractions.ts): prioritized Escape handler stack, empty-map left-click deselection preserving active draft layer edits, read-only inspection of locked/non-edited layer features without opening the drawing bar, and multi-tracker GPS vertical card stack (Ctrl+Click toggles multiple tracker cards independently while keeping full telemetry). Unified modals (ModalDialog), floating/docked panels (PanelFrame), map inspector cards (MapInspectorCard), and UI micro-controls; resolved sync badge layout overlap, upgraded mobile touch targets (>=44px), fixed missing CSS tokens/i18n strings, and synchronized PL/EN translation dictionaries.',
  },
  {
    version: '0.29.6',
    date: '2026-12-08',
    summaryPl:
      'Wprowadzono wzajemne wykluczanie dolnych okienek szczegółów (karta POI oraz inspektor obiektu/rysunku z Outlinera warstw) za pomocą niezależnego slotu activeInspectorOwner w appStore — jednocześnie wyświetlane jest wyłącznie jedno okno detali nad paskiem rysowania, bez wpływu na niezależną kartę telemetrii trackera GPS w lewym dolnym rogu.',
    summaryEn:
      'Enforced mutual exclusion between bottom-center detail cards (POI inspector and Layer Outliner / Drawing feature inspector) via a decoupled activeInspectorOwner slot in appStore so only one detail window is shown above the drawing toolbar at a time, while keeping the independent bottom-left GPS tracker detail card unaffected.',
  },
  {
    version: '0.29.5',
    date: '2026-12-08',
    summaryPl:
      'Ujednolicono renderowanie wszystkich obiektów punktowych (w tym Przełęczy Północnej i Stromego Jaru zapisanych w starszych sesjach IndexedDB/localStorage lub importowanych z .geojson) jako symbole kartograficzne zgodne z listą Outlinera zamiast kropek na mapie. Usunięto zbędny katalog app/applet zakłócający kompilację Next.js, przywrócono spójne menu kontekstowe PPM dla symboli i napisów oraz zweryfikowano widoczność numeru wersji w nagłówku.',
    summaryEn:
      'Unified rendering of all point features (including Przełęcz Północna and Stromy Jar persisted in older IndexedDB/localStorage sessions or imported from .geojson) as Outliner-matched cartographic symbols instead of map dots. Removed stray app/applet directory breaking Next.js builds, restored right-click context menu dispatch on projected symbols/text annotations, and verified header version display.',
  },
  {
    version: '0.29.4',
    date: '2026-12-08',
    summaryPl:
      'Zweryfikowano renderowanie punktów Przełęcz Północna oraz Stromy Jar jako symbole kartograficzne (point_symbol) oraz upewniono się o widoczności numeru wersji w nagłówku.',
    summaryEn:
      'Verified Przełęcz Północna and Stromy Jar rendering as cartographic symbols (point_symbol) and ensured version number visibility in the header.',
  },
  {
    version: '0.29.3',
    date: '2026-12-08',
    summaryPl:
      'Zabezpieczono komponent ChangelogModal przed błędem TypeError w przypadku niedostępności lub opóźnienia historii wersji.',
    summaryEn:
      'Guarded ChangelogModal against TypeError when version history array is undefined or loading.',
  },
  {
    version: '0.29.2',
    date: '2026-12-08',
    summaryPl:
      'Zaktualizowano wersję i zweryfikowano poprawność kompilacji oraz stabilność modułów.',
    summaryEn:
      'Updated version and verified build correctness and module stability.',
  },
  {
    version: '0.29.1',
    date: '2026-12-08',
    summaryPl:
      'Naprawiono uruchamianie serwera deweloperskiego i kompilacji produkcyjnej poprzez zastąpienie zewnętrznego pobierania czcionek Google (next/font/google) lokalnymi paczkami @fontsource (Plus Jakarta Sans, JetBrains Mono, Chakra Petch) odpornymi na pracę offline i w środowiskach bez dostępu do sieci, oraz uzupełniono typowanie callbacka onChangePickMode w MapViewport.tsx.',
    summaryEn:
      'Fixed dev server startup and production build by replacing external Google Fonts fetching (next/font/google) with locally bundled @fontsource packages (Plus Jakarta Sans, JetBrains Mono, Chakra Petch) resilient in offline and sandboxed environments, and fixed onChangePickMode ref typing in MapViewport.tsx.',
  },
  {
    version: '0.29.0',
    date: '2026-12-08',
    summaryPl:
      'Wdrożono niezależny, izolowany błędami moduł Katalogu POI (modules/poi/) z pływającym panelem PoiFloatingPanel (opartym o rozłączny widok PoiCatalogContent) oraz trzema zakładkami: HQ (Operacja), Zespół oraz Własne (prywatna lista ulubionych zakładek zapisywana wyłącznie lokalnie w przeglądarce). Dodano pełne rozdzielenie obiektów bazowych warstw .geojson od kontekstowych przypisań POI (powiązanie z obiektem lub samodzielny punkt geograficzny), wyróżniki pierścieniowe na mapie i piny samodzielnych POI z kartą podglądu, wyzwalanie z menu kontekstowego mapy, Outlinera warstw oraz panelu POI, a także synchronizację plików poi/hq.json i poi/teams/<opTeam>.json z dyskiem, ZIP i Google Drive z zachowaniem uprawnień HQ/Teren.',
    summaryEn:
      'Implemented a fault-isolated modular POI Catalog plugin (modules/poi/) with a floating PoiFloatingPanel (backed by a decoupled PoiCatalogContent view) and three scoped tabs: HQ (Operation), Team, and Personal (a private browser-local favorites/bookmarks list). Separated underlying .geojson tactical objects from contextual POI assignments (object-linked or standalone geographic points), added map highlight rings and standalone POI pins with a quick inspector card, enabled promotion/creation from the map context menu, Layer Outliner, and POI panel, and wired poi/hq.json & poi/teams/<opTeam>.json sync across Disk Folder, ZIP export, and Google Drive with HQ/Field permissions.',
  },
  {
    version: '0.28.1',
    date: '2026-12-08',
    summaryPl:
      'Naprawiono ostrzeżenie ResizeObserver w module pogody (WeatherModule) poprzez odroczenie aktualizacji wymiarów i przerysowania do requestAnimationFrame, usunięto przestarzałą opcję eslint z next.config.ts oraz dodano w panelu Drzewa Przestrzeni (WorkspaceTreePanel) przycisk jednorazowego czyszczenia pamięci przeglądarki (localStorage i IndexedDB) z tłumaczeniami PL/EN.',
    summaryEn:
      'Fixed ResizeObserver loop warning in WeatherModule by deferring stage resize updates and redraws to requestAnimationFrame, removed deprecated eslint option from next.config.ts, and added a browser state & memory reset button (localStorage and IndexedDB) in WorkspaceTreePanel with PL/EN translations.',
  },
  {
    version: '0.28.0',
    date: '2026-12-07',
    summaryPl:
      'Wdrożono współdzieloną persystencję telemetrii Traccar w Upstash Redis (obsługa STORAGE_KV_REST_API_* / UPSTASH_REDIS_REST_* z pełną izolacją klucza Hash horyzont:alpha:traccar:positions i awaryjnym powrotem do RAM), usunięto placeholdery patrol1/pojazd2 na rzecz automatycznego tworzenia trackerów z webhooka, przeniesiono ciągły polling w tle do GpsServerMapLayer (z force-dynamic / no-store), dodano znaczniki mapowe z kursem i etykietą oraz kartę podglądu, pełne tłumaczenia PL/EN panelu GPS i notatkę techniczną o tymczasowym x-vercel-protection-bypass na preview.',
    summaryEn:
      'Implemented shared Upstash Redis telemetry persistence for Traccar webhooks (auto-detecting STORAGE_KV_REST_API_* / UPSTASH_REDIS_REST_* with isolated Hash namespace horyzont:alpha:traccar:positions and local RAM fallback), removed patrol1/pojazd2 placeholders in favor of automatic tracker creation, moved always-on background polling to GpsServerMapLayer (with force-dynamic / no-store), upgraded map markers with compass heading arrows, readable labels, and touch inspector card, localized GPS panel (PL/EN), and added a preview bypass reminder note.',
  },
  {
    version: '0.27.3',
    date: '2026-12-06',
    summaryPl:
      'Dostosowano parser telemetrii do rzeczywistych logów Vercel z Traccara: konwersja stringów numerycznych przez parseFloat, parsowanie obiektu JSON w atrybutach (attrs) dla batteryLevel, obsługa znacznika czasu w milisekundach (time), parsowanie stringów boolean (valid) oraz pomijanie nagłówka x-vercel-protection-bypass.',
    summaryEn:
      'Adapted telemetry parser to actual Vercel logs from Traccar: numeric string conversion via parseFloat, JSON parsing in attributes (attrs) for batteryLevel, millisecond epoch timestamp handling (time), boolean string parsing (valid), and ignoring x-vercel-protection-bypass header.',
  },
  {
    version: '0.27.2',
    date: '2026-12-06',
    summaryPl:
      'Ścisłe dostosowanie parsera do zmiennych Traccar PositionForwarderUrl.java ({latitude}, {longitude}, {speed}, {course}, {accuracy}, {altitude}, {fixTime}, {name}, {protocol}, {valid}) z obsługą ekstrakcji poziomu baterii z serializowanego obiektu JSON {attributes}.',
    summaryEn:
      'Strict alignment of telemetry parser with Traccar PositionForwarderUrl.java variables ({latitude}, {longitude}, {speed}, {course}, {accuracy}, {altitude}, {fixTime}, {name}, {protocol}, {valid}) and battery extraction from serialized JSON {attributes}.',
  },
  {
    version: '0.27.1',
    date: '2026-12-06',
    summaryPl:
      'Wdrożono uniwersalny parser telemetrii Traccar (dowolna długość i kombinacja parametrów: współrzędne lat/lon/latitude/longitude, prędkość knots/kmh, kurs bearing/course/heading, wysokość, dokładność, bateria i znaczniki czasu w epoch/ISO) z bezpiecznymi wartościami domyślnymi.',
    summaryEn:
      'Implemented universal Traccar telemetry parser (handling arbitrary parameter combinations: lat/lon/latitude/longitude, speed knots/kmh, bearing/course/heading, altitude, accuracy, battery, and epoch/ISO timestamps) with safe fallbacks.',
  },
  {
    version: '0.27.0',
    date: '2026-12-06',
    summaryPl:
      'Wdrożono serwerowy endpoint webhooka dla Traccara (app/api/traccar-webhook/[uniqueId]/route.ts) z filtrem identyfikatorów _Horyzont_Track, buforowaniem odebranych pozycji w pamięci serwera oraz ich automatycznym naniesieniem na żywo na mapę w GpsServerMapLayer.',
    summaryEn:
      'Implemented Traccar server webhook endpoint (app/api/traccar-webhook/[uniqueId]/route.ts) with _Horyzont_Track device filter, in-memory telemetry caching, and live map layer visualization in GpsServerMapLayer.',
  },
  {
    version: '0.26.0',
    date: '2026-12-06',
    summaryPl:
      'Uogólniono moduł telemetrii z traccar na uniwersalny plugin serwera GPS (modules/gpsServer/), dodano dedykowany panel boczny z opcjami połączenia, testem łączności, regulacją interwału odpytywania oraz listą urządzeń i poziomem baterii, a także w pełni uogólniono renderowanie paneli wtyczek w WorkspaceShell.',
    summaryEn:
      'Generalized telemetry module from traccar to universal GPS server plugin (modules/gpsServer/), added dedicated sidebar panel with connection settings, connectivity test, polling interval slider, active trackers list with battery levels, and generalized plugin panel rendering in WorkspaceShell.',
  },
  {
    version: '0.25.3',
    date: '2026-12-06',
    summaryPl:
      'Zreorganizowano kolejność przycisków na ActivityRail: przycisk managera warstw (Eye) powrócił na samą górę nad pasek rysowania, a grupa obserwacji i widoczności wraz z narzędziami wskazania została przeniesiona poniżej grupy chatu.',
    summaryEn:
      'Reordered buttons on ActivityRail: layer manager button (Eye) moved back to the top above the drawing bar, and observation/visibility tools group moved below the chat group.',
  },
  {
    version: '0.25.2',
    date: '2026-12-06',
    summaryPl:
      'Przeniesiono przycisk widoczności (Eye) do dolnej grupy paska aktywacji oraz wydzielono ikonę drzewa folderów (Workspace) i chatu do dedykowanych grup w ActivityRail.',
    summaryEn:
      'Moved visibility toggle (Eye) to the bottom group of the activity rail and isolated workspace folder tree and chat icons into dedicated groups in ActivityRail.',
  },
  {
    version: '0.25.1',
    date: '2026-12-06',
    summaryPl:
      'Naprawiono aktywację i renderowanie panelu chatu taktycznego w lewym pasku aktywności (ActivityRail) poprzez rozszerzenie typu SidebarPanelId, dodanie \'chat\' do VALID_TABS oraz zmapowanie paneli z pełnego rejestru slotu.',
    summaryEn:
      'Fixed tactical chat panel activation and rendering in the activity rail (ActivityRail) by extending SidebarPanelId, adding \'chat\' to VALID_TABS, and mapping panels from the full slot registry.',
  },
  {
    version: '0.25.0',
    date: '2026-12-06',
    summaryPl:
      'Utworzono kompleksową dokumentację architektoniczną wtyczek i modułów (docs/architektura-pluginow-i-modulow.md) ze szczegółowym opisem struktury folderów oraz niezależnych pluginów czatu taktycznego (modules/chat/) i telemetrii Traccar (modules/traccar/).',
    summaryEn:
      'Created comprehensive architecture documentation for modules and plugins (docs/architektura-pluginow-i-modulow.md) detailing folder structure and the isolated tactical chat (modules/chat/) and Traccar telemetry (modules/traccar/) plugins.',
  },
  {
    version: '0.24.0',
    date: '2026-12-06',
    summaryPl:
      'Etap 5: Wdrożenie architektur pluginowych (pluginRegistry) dla modułów czatu (modules/chat/) oraz telemetrii Traccar (modules/traccar/). Chat działa jako w pełni niezależny, izolowany plugin z własnym store Zustand (chatStore), panelem w lewym pasku i obsługą kanałów oraz lokalizacji GPS. Traccar rejestruje się przez plugin z własną warstwą nakładki mapowej, zachowując całkowitą modularność i niezależność od rdzenia aplikacji.',
    summaryEn:
      'Stage 5: Implemented plugin architecture (pluginRegistry) for tactical chat (modules/chat/) and Traccar telemetry (modules/traccar/). Tactical chat operates as a fully independent, isolated plugin with its own Zustand store (chatStore), sidebar panel, channels, and GPS coordinate tagging. Traccar registers via the plugin system with an isolated map overlay layer, maintaining total modularity and core independence.',
  },
  {
    version: '0.23.0',
    date: '2026-12-06',
    summaryPl:
      'Etap 4 refaktoryzacji modularnej: wydzielono ujednoliconą fasadę infrastrukturalną syncService (lib/sync/syncService.ts) skupiającą zapis w przeglądarce (IndexedDB/localStorage), synchronizację z folderem na dysku, eksport ZIP oraz dwukierunkową synchronizację z Google Drive (OAuth, wykrywanie operacji, pull z ochroną szkiców roboczych oraz push ograniczony w trybie Teren do własnych warstw). Wzmocniono odporność offline/offgrid oraz weryfikację odpowiedzi HTTP w googleDriveSyncAdapter.ts, przepięto WorkspaceShell, SyncConfigModal, OperationModeModal i WorkspaceTreePanel na syncService oraz usunięto nieużywane prototypy adapterów (compactRadioAdapter, messageTransportAdapters, simulatedHubAdapter) i martwe porty.',
    summaryEn:
      'Modular refactoring Stage 4: extracted unified infrastructure facade syncService (lib/sync/syncService.ts) consolidating browser persistence (IndexedDB/localStorage), local disk folder sync, ZIP export, and bidirectional Google Drive sync (OAuth, operation discovery, draft-safe pull-merge, and Field-mode owner-only layer push). Hardened offgrid/offline guards and HTTP status validation in googleDriveSyncAdapter.ts, rewired WorkspaceShell, SyncConfigModal, OperationModeModal, and WorkspaceTreePanel to syncService, and removed unused prototype adapters (compactRadioAdapter, messageTransportAdapters, simulatedHubAdapter) and dead port interfaces.',
  },
  {
    version: '0.22.0',
    date: '2026-12-06',
    summaryPl:
      'Etap 3 refaktoryzacji modularnej: wydzielono moduły stanowe Rysowania i Biblioteki Symboli (modules/drawing/) oraz Menedżera Warstw / Outlinera (modules/layers/) z własnymi magazynami Zustand (useDrawingStore, useLayersStore), wspólnym renderem glifów w ui/SymbolGlyph.tsx oraz rejestracją akcji menu kontekstowego (drawing-baseline, object-hit) i skrótu Delete/Backspace wewnątrz modułu rysowania. Rozszerzono appStore o wspólny stan operacji i mostek poleceń workspaceCommands z synchronicznymi referencjami sesji roboczej, redukując props-drilling w WorkspaceShell przy zachowaniu 100% logiki HQ/Teren, blokad obiektów, grup, Z-order i karuzeli mediów.',
    summaryEn:
      'Modular refactoring Stage 3: extracted stateful Drawing & Symbol Library (modules/drawing/) and Layer Manager / Outliner (modules/layers/) modules with dedicated Zustand stores (useDrawingStore, useLayersStore), shared glyph renderer in ui/SymbolGlyph.tsx, and self-contained context menu registration (drawing-baseline, object-hit) plus Delete/Backspace shortcut inside the drawing module. Expanded appStore with shared operation state and the workspaceCommands bridge backed by synchronous draft session refs, eliminating props-drilling in WorkspaceShell while preserving 100% of HQ/Field permissions, object locks, groups, Z-order, and media frame carousel logic.',
  },
  {
    version: '0.21.0',
    date: '2026-12-06',
    summaryPl:
      'Etap 2 refaktoryzacji modularnej: wydzielono niezależne, bezstanowe moduły obliczeniowo-warstwowe do katalogu modules/ (modules/weather, modules/visibility, modules/los), komunikujące się wyłącznie przez CustomEvent, appStore oraz contextMenuRegistry. Połączono widoki sterowania Widocznością i LoS w jednym panelu narzędziowym (ObservationToolsPanel), odchudzono lewy pasek ActivityRail oraz usunięto wycofane panele (Kolejka/Dane, Meldunki, Obiekty), raport .md i symulowane kolejki Hub/LoRa. Przeniesiono import .json oraz reset scenariusza do Drzewa Przestrzeni przy zachowaniu uprawnień HQ/Teren i logiki profilu z roster.json.',
    summaryEn:
      'Modular refactoring Stage 2: extracted independent ephemeral modules into root modules/ (modules/weather, modules/visibility, modules/los) communicating solely via CustomEvent, appStore, and contextMenuRegistry. Hosted Visibility and LoS controls together in ObservationToolsPanel, streamlined ActivityRail, removed retired panels (Queue/Data, Reports, Objects), .md report generation, and simulated Hub/LoRa queues. Moved .json import and scenario reset to WorkspaceTreePanel while preserving HQ/Field permissions and roster.json identity logic.',
  },
  {
    version: '0.20.0',
    date: '2026-12-06',
    summaryPl:
      'Etap 1 refaktoryzacji modularnej: dodano lekki współdzielony store Zustand (appStore), centralny rejestr menu kontekstowego mapy (contextMenuRegistry) oraz komponent izolacji błędów (ErrorBoundary). Podłączono rejestr bezpośrednio do MapViewport i opakowano moduły w ErrorBoundary bez zmiany bieżącego wyglądu i zachowania aplikacji.',
    summaryEn:
      'Modular refactoring Stage 1: added shared Zustand store (appStore), central map context menu registry (contextMenuRegistry), and ErrorBoundary isolation component. Wired the registry directly into MapViewport and wrapped active modules in ErrorBoundary without altering existing UI behavior.',
  },
  {
    version: '0.19.1',
    date: '2026-12-04',
    summaryPl:
      'Wzmocniono blokadę zaznaczania obiektów na mapie dla zatwierdzonych warstw w modułach symboli, adnotacji tekstowych oraz ramek mediów. Kliknięcie lub dotknięcie elementu na mapie nie wywołuje już żadnych aktywacji ani monitów o edycję, gdy warstwa nie jest w aktywnej sesji edycji roboczej.',
    summaryEn:
      'Enforced strict layer-edit guarding for map feature selection across point symbols, text annotations, and media frames. Clicking or tapping elements on committed layers no longer triggers selection or edit prompts.',
  },
  {
    version: '0.19.0',
    date: '2026-12-04',
    summaryPl:
      'Ograniczono zaznaczanie i edycję obiektów na mapie wyłącznie do warstw znajdujących się w aktywnej sesji edycji roboczej. Po zatwierdzeniu (commit) warstwy kliknięcie obiektów na mapie nie wywołuje już monitów o edycję, co ułatwia obsługę na ekranach dotykowych w terenie. Dodano również menu kontekstowe pod prawym przyciskiem myszy (PPM) dla elementów na liście Outlinera w Menedżerze Warstw z opcją „Edytuj element”, która automatycznie otwiera sesję edycji warstwy i wskazuje wybrany obiekt.',
    summaryEn:
      'Restricted map object selection and editing strictly to layers currently in an active draft edit session. Once a layer is committed, clicking map features no longer triggers edit prompts, streamlining field use on touchscreens. Added a right-click context menu for Outliner items in the Layer Manager with an "Edit element" action that automatically starts layer editing and focuses the selected feature.',
  },
  {
    version: '0.18.0',
    date: '2026-12-04',
    summaryPl:
      'Przebudowano workflow rysowania i Biblioteki Symboli: wydzielono osobny panel boczny „Biblioteka Symboli” z rozwijanymi akordeonami paczek („Symbole podstawowe” oraz paczki importowane SVG/JSON) i przeciąganiem symboli bezpośrednio na mapę. Przy zablokowanych warstwach pojawia się okno wyboru warstwy docelowej (lub utworzenia nowej). Ikona pióra w lewym pasku aktywności włącza wyłącznie dolny pasek rysowania z kontekstowym dokiem stylów i inspektora (DrawingFloatingDock) nad belką narzędzi bez otwierania panelu bocznego. W Menedżerze Warstw (Outlinerze) dodano indywidualną blokadę obiektów kłódką, zmianę kolejności Z-order przez przeciąganie góra/dół zsynchronizowaną z mapą oraz grupowanie obiektów w nazwane foldery (zaznaczanie Ctrl+Klik / długie przytrzymanie na dotyku bez pól wyboru) z czystym zapisem w .geojson.',
    summaryEn:
      'Overhauled Drawing & Symbol Library UX: separated a dedicated "Symbol Library" sidebar panel with collapsible accordion packs ("Core Symbols" and batch-imported SVG/JSON packs) and direct pointer drag-and-drop onto the map. When layers are locked, a target layer picker modal lets operators unlock or create a layer on demand. The Activity Rail PenTool now toggles only the bottom drawing toolbar with a contextual style & feature inspector dock (DrawingFloatingDock) anchored above the bar without opening any side panel. Upgraded the Layer Manager Outliner with per-object padlock protection, drag-and-drop Z-order reordering synced to map rendering, and Illustrator-style named object groups (Ctrl+Click / touch long-press multi-select without checkboxes) persisted cleanly in .geojson.',
  },
  {
    version: '0.17.0',
    date: '2026-12-04',
    summaryPl:
      'Rozszerzono bibliotekę symboli o wieżę nadawczą, kamerę obserwacyjną oraz drona w układzie quadro (widok z góry). Dodano narzędzia rysowania: Okrąg z możliwością włączenia/wyłączenia wypełnienia oraz odręczną Strzałkę Beziera automatycznie konwertowaną do modyfikowanej 4-punktowej krzywej z grotem. Wprowadzono przełącznik wypełnienia w narysowanych wielokątach (w tym prostokątach i okręgach) oraz edycję grubości linii (1.5 / 2.5 / 4 / 6 px) dla już narysowanych linii, strzałek i kształtów.',
    summaryEn:
      'Expanded the built-in symbol library with Broadcast Tower, Surveillance Camera, and top-down Quadcopter Drone. Added new drawing tools: Circle with optional fill and freehand-to-Bezier Curved Arrow automatically fitted into an editable 4-point cubic Bézier curve with arrowhead. Added a Fill ON/OFF toggle for drawn polygons (including rectangles and circles) and stroke width editing (1.5 / 2.5 / 4 / 6 px) for already drawn lines, arrows, and shapes.',
  },
  {
    version: '0.16.0',
    date: '2026-12-04',
    summaryPl:
      'Wdrożono obsługę strumieni na żywo i wideo sieciowych w ramkach mediów na mapie: odtwarzanie strumieni HLS (.m3u8), wideo sieciowych (MP4/WebM), kamer IP (MJPEG) oraz osadzanie transmisji YouTube i Vimeo. Dodano wskaźnik pulsujący «LIVE», otwieranie linku w osobnej karcie, 3-kierunkowy selektor Foto/Wideo/Strumień w inspektorze rysowania z preseterem testowym oraz synchronizację ikony Radio w drzewie warstw.',
    summaryEn:
      'Implemented live network video stream and broadcast support in map media frames: playback of HLS streams (.m3u8), remote network videos (MP4/WebM), IP cameras (MJPEG), and embedded YouTube & Vimeo feeds. Added a pulsing "LIVE" badge, external tab launcher, 3-way Photo/Video/Stream selector in the drawing inspector with quick test presets, and live Radio icon indicators in the layer tree.',
  },
  {
    version: '0.15.0',
    date: '2026-12-04',
    summaryPl:
      'Naprawiono workflow tworzenia nowej operacji HQ oraz rozdział uprawnień HQ / Teren: kliknięcie «Utwórz nową operację» nadaje użytkownikowi zespół HQ, automatycznie otwiera formularz operation.json (z możliwością późniejszych zmian w Drzewie Przestrzeni) i wraca na mapę z odblokowaną do edycji warstwą HQ. Z kolei ścieżka «Dołącz do operacji» ściśle blokuje przypisanie zespołu HQ oraz utrzymuje warstwy HQ (layers/_hq/) w trybie tylko do odczytu.',
    summaryEn:
      'Fixed the HQ new operation workflow and HQ vs. Field role separation: creating a new HQ operation assigns the HQ team to the operator, opens the operation.json setup modal (editable later in Workspace Tree), and returns to the map with the HQ baseline layer unlocked for editing. Joining as a field user strictly prevents HQ team assignment and keeps all HQ layers (layers/_hq/) read-only.',
  },
  {
    version: '0.14.0',
    date: '2026-12-04',
    summaryPl:
      'Wdrożono interaktywne wyświetlanie przypisanych zdjęć i wideo bezpośrednio wewnątrz ramek mediów na mapie: karuzela z przyciskami nawigacji, obsługą gestu swipe na telefonie, lokalną pamięcią podręczną plików w IndexedDB (bez obciążania plików .geojson) oraz numerowanym znacznikiem ilości mediów przy dolnej krawędzi ramki (1, 2, 3, 4...).',
    summaryEn:
      'Implemented live media playback and image display directly inside map media frames: interactive carousel with prev/next buttons, mobile touch swipe navigation, client-side IndexedDB media binary cache (keeping .geojson layers lightweight), and numbered bottom-edge carousel indicators (1, 2, 3, 4...).',
  },
  {
    version: '0.13.1',
    date: '2026-12-04',
    summaryPl:
      'Zsynchronizowano kolor ikon elementów na liście obiektów w Menedżerze Warstw (Outlinerze) dla rysunków wektorowych, ramek mediów i napisów z wybranym kolorem obiektu na mapie.',
    summaryEn:
      'Synchronized element icon colors in the Layer Manager (Outliner) object list for vector drawings, media frames, and text annotations with their selected map color.',
  },
  {
    version: '0.13.0',
    date: '2026-12-04',
    summaryPl:
      'Rozbudowano edycję obiektów na warstwach: w inspektorze dodano zmianę koloru elementów oraz rodzaju symbolu z biblioteki (dla point_symbol). Naprawiono i ożywiono Bounding Box dla rysunków wektorowych i ramek mediów (prawdziwe uchwyty DOM ze zmianą kursora do skalowania narożnego i obrotu), dodano interaktywną edycję punktów kontrolnych (wierzchołków) kształtów, przyczepioną etykietę nazwy obiektu w prawym górnym rogu ramki (+5 px) z przyciskiem kosza do usuwania oraz uszczelniono usuwanie obiektów w obrębie sesji edycji i uprawnień warstwy.',
    summaryEn:
      'Expanded layer object editing: added color swatches and symbol-type switching from the symbol library inside the Selected Feature Inspector (for point_symbol). Upgraded Bounding Box for vector drawings and media frames with real interactive DOM handles, cursor feedback, corner resizing, and rotation; added live vertex control-point editing, a top-right (+5px) attached name badge with quick trash delete button, and permission-safe draft-session deletion.',
  },
  {
    version: '0.12.2',
    date: '2026-12-04',
    summaryPl:
      'Wdrożono pełne usuwanie elementów z warstwy (klawiszem DELETE / BACKSPACE, menu PPM oraz ikoną kosza na liście Outlinera) oraz interaktywny Bounding Box do jednoczesnego skalowania i obrotu rysunków wektorowych i ramek mediów w trybie edycji (z wyłączeniem punktów i tekstów).',
    summaryEn:
      'Implemented full element deletion (via DELETE / BACKSPACE key, right-click context menu, and trash bin icon in Outliner) and interactive Bounding Box for simultaneous resizing and rotation of vector drawings and media frames during edit mode (excluding point symbols and text annotations).',
  },
  {
    version: '0.12.1',
    date: '2026-12-04',
    summaryPl:
      'Dodano usuwanie elementów z warstwy za pomocą klawisza DELETE, z menu kontekstowego (PPM) oraz dedykowaną ikonę kosza w drzewie Outlinera warstw. Wprowadzono interaktywny Bounding Box dla zaznaczonych rysunków wektorowych i ramek mediów (z wyłączeniem symboli SVG i napisów tekstowych) w trybie edycji, umożliwiający jednoczesną skalę rozmiaru i obrót odręcznych rysunków.',
    summaryEn:
      'Added element deletion via DELETE key, right-click context menu (PPM), and dedicated trash bin icon in layer outliner tree. Introduced an interactive Bounding Box for selected vector drawings and media frames (excluding SVG symbols and text annotations) during edit mode, allowing simultaneous resizing and rotation of freehand drawings.',
  },
  {
    version: '0.12.0',
    date: '2026-12-04',
    summaryPl:
      'Wdrożono moduł rysowania na mapie w stylu Excalidraw (szkic odręczny, linia, strzałka, prostokąt, wielokąt, etykiety tekstowe oraz ramka mediów z przekątnymi DTP i załącznikami foto/wideo), wbudowaną bibliotekę 10 symboli kartograficznych z importem paczek SVG/JSON, skategoryzowane menu kontekstowe (PPM / długie przytrzymanie) z pływającym paskiem tekstu pod kursorem i selektorem symboli, a także przebudowano Menedżer Warstw na drzewo w stylu Outlinera Blendera (warstwy edytowalne u góry z poddrzewem elementów, oczkiem widoczności i Undo/Redo; warstwy HQ/obce zwinięte poniżej). Wszystkie rysunki, symbole i style zapisywane są w ujednoliconych plikach .geojson.',
    summaryEn:
      'Implemented Excalidraw-style modular map drawing engine (freehand sketch, line, arrow, rectangle, polygon, text annotations, and DTP-diagonal media frames with photo/video links), built-in 10-symbol cartographic library with SVG/JSON pack import, categorized right-click / long-press context menu with cursor-anchored text toolbar and symbol picker popover, and refactored Layer Manager into a Blender-style Outliner tree (editable collections with nested element trees, per-item eye toggles, and Undo/Redo on top; collapsed HQ/foreign read-only layers below). All drawings, symbols, and styles persist inside unified .geojson layers.',
  },
  {
    version: '0.11.1',
    date: '2026-12-04',
    summaryPl:
      'Usunięto zbędny przycisk warstw w nagłówku mobilnym oraz zaktualizowano interakcję rysowania obszaru maski taktycznej na płynne przeciąganie (drag-to-draw) w czasie rzeczywistym.',
    summaryEn:
      'Removed redundant layers button in mobile header and updated tactical mask drawing interaction to smooth real-time drag-to-draw.',
  },
  {
    version: '0.11.0',
    date: '2026-12-03',
    summaryPl:
      'Wdrożono architekturę regionalnego bufora synoptycznego z taktyczną maską widokową (Regional Background Field + Tactical Mask ROI Clipping): dane pogodowe są pobierane dla szerokiego rejonu wokół obszaru, a narysowane granice działają jako maska przycinająca render (ctx.clip). W panelu pogodowych warstw mapy dodano selektor rozmiaru bufora (40 km, 80 km, 160 km, 250 km) oraz przełącznik maskowania taktycznego.',
    summaryEn:
      'Implemented regional synoptic background buffer architecture with tactical mask clipping (Regional Background Field + Tactical Mask ROI Clipping): weather is sampled across a wide regional footprint, while user-drawn boundaries act as a canvas clipping mask (ctx.clip). Added regional buffer size selector (40 km, 80 km, 160 km, 250 km) and tactical mask toggle under the forecast timeline slider.',
  },
  {
    version: '0.10.7',
    date: '2026-12-03',
    summaryPl:
      'Wprowadzono fizyczny minimalny wymiar obszaru pogody (~15 km / 0.15°) zapobiegający sztucznemu przeskalowaniu pojedynczych komórek modeli NWP (ICON/ECMWF), skalibrowano próg detekcji deszczu zgodnie ze standardem radarowym (brak tła poniżej 0.15 mm/h) oraz dodano płynne wygaszanie krawędzi (feathering 8%) likwidujące ostre prostokątne odcięcia rastrów.',
    summaryEn:
      'Enforced minimum physical weather ROI span (~15 km / 0.15 deg) preventing artificial sub-cell oversampling of NWP model cells (ICON/ECMWF), calibrated radar precipitation cutoff (<0.15 mm/h transparent), and applied smooth 8% boundary feathering to eliminate harsh rectangular raster clipping.',
  },
  {
    version: '0.10.6',
    date: '2026-12-03',
    summaryPl:
      'Przeniesiono przycisk „Opcje” z ikoną koła zębatego (Settings) bezpośrednio do wnętrza elementu włączającego podgląd wiatru w palecie warstw pogody, tworząc zwartą i spójną kartę warstwy z niezależnym otwieraniem okna ustawień.',
    summaryEn:
      'Moved the "Options" button with gear icon (Settings) directly inside the wind preview toggle element in the weather layers palette, creating a cohesive layer card with independent settings modal triggering.',
  },
  {
    version: '0.10.5',
    date: '2026-12-03',
    summaryPl:
      'Ujednolicono raster animacji wiatru niezależnie od rozmiaru narysowanego obszaru i powiększenia mapy (skalowanie gęstości cząsteczek na 100×100 px ekranu, krok ruchu w pikselach ekranowych oraz równomierna siatka ekranowa w trybie ograniczonego ruchu). Dodano przycisk „Opcje” przy warstwie Wiatr oraz centralny modal ustawień animacji wiatru (WindOptionsModal) spójny wizualnie z oknami synchronizacji i trybu operacji.',
    summaryEn:
      'Normalized wind streamline animation raster across all ROI box sizes and zoom levels (screen-area particle density per 100×100 screen px, screen-pixel velocity scaling, and uniform screen-space sampling in reduced motion). Added an "Options" button next to the Wind layer toggle and a centered WindOptionsModal matching the sync and operation mode modals.',
  },
  {
    version: '0.10.4',
    date: '2026-12-03',
    summaryPl:
      'Zaktualizowano interakcję edycji obszaru pogody: najechanie kursorem na wnętrze edytowanego obszaru na mapie automatycznie zmienia kursor na 4 strzałki (cursor-move) i umożliwia bezpośrednie przeciąganie całego obszaru, zastępując domyślne przesuwanie mapy (rączkę).',
    summaryEn:
      'Updated weather area edit interaction: hovering over the interior of the edited weather area on the map automatically changes the cursor to 4 arrows (cursor-move) and enables direct dragging of the entire area, replacing default map panning.',
  },
  {
    version: '0.10.3',
    date: '2026-12-03',
    summaryPl:
      'Dodano możliwość przesuwania obszaru pogody po mapie za pomocą kursora z 4 strzałkami (przycisk przenoszenia w trybie rysowania podglądu oraz w trybie edycji granic) z zachowaniem blokady przesuwania mapy wyłącznie pod edytowanym obszarem, wprowadzono również ręczną zmianę nazwy obszaru w czasie edycji za pomocą pola tekstowego w panelu banneru edycji.',
    summaryEn:
      'Added ability to move weather areas across the map using a 4-arrow cursor drag handler (move button in drawing preview and edit mode) while keeping map panning active outside the edited area, and enabled manual inline renaming of weather areas directly in the edit banner text input.',
  },
  {
    version: '0.10.2',
    date: '2026-12-03',
    summaryPl:
      'Naprawiono niewidoczność rysowanego prostokąta obszaru pogody oraz renderowania warstw pogodowych (wymuszenie aktywacji widoku podczas rysowania/zatwierdzenia, korekta kolejności hydracji pamięci podręcznej i obserwacji wymiarów płótna). Przebudowano menu kontekstowe PPM / długiego przytrzymania na globalny moduł całej mapy (MapContextMenu) dynamicznie prezentujący akcje zależnie od kontekstu (pusta mapa, obiekt taktyczny, obszar pogody), dodano tryb jawnej modyfikacji granic obszaru z 8 uchwytami oraz okienko zmiany nazwy bez promptów systemowych.',
    summaryEn:
      'Fixed invisible weather ROI drawing preview rectangle and layer rendering (forcing active display during drawing/confirmation, fixing cache hydration order and canvas resize observation). Refactored right-click / mobile long-press into a global application-wide MapContextMenu module dynamically showing contextual actions (empty map point, tactical object, weather area), added explicit 8-handle area bounds modification mode, and replaced system prompts with an inline rename modal.',
  },
  {
    version: '0.10.1',
    date: '2026-12-03',
    summaryPl:
      'Zmieniono nazwę modułu na „Pogodowe warstwy mapy”, wdrożono obsługę wielu obszarów ROI jednocześnie z automatycznym rozpoznawaniem nazw lokalizacji z mapy (np. miasta), interaktywne przyciski zatwierdzenia i skasowania bezpośrednio przy zakończeniu rysowania, menu kontekstowe PPM z opcjami modyfikacji, zmiany nazwy i usunięcia obszaru, a także podwójne działanie przycisku w prawym górnym rogu (mobilny przełącznik włącz/wyłącz renderowanie pogody oraz dedykowany przycisk palety warstw).',
    summaryEn:
      'Renamed module to "Weather Map Layers", implemented multi-ROI simultaneous weather areas with automated map location name recognition (e.g. cities), interactive confirmation and cancellation buttons right at drawing completion point, right-click context menu with modify, rename, and delete options, and dual top-right trigger buttons (mobile weather rendering ON/OFF toggle and dedicated layer palette selector).',
  },
  {
    version: '0.10.0',
    date: '2026-12-03',
    summaryPl:
      'Dodano niezależny, wtyczkowy moduł dodatkowych warstw mapy (MapDataOverlayModule) uruchamiany przyciskiem pod kontrolkami przybliżania i centrowania w prawym górnym rogu mapy. Zintegrowano bezpłatne API Open-Meteo z rysowaniem prostokątnego obszaru renderowania (ROI) na mapie i edycją jego 4 narożników, warstwami wiatru (animowane smugi cząsteczek), opadów (mm/h), zachmurzenia (%), temperatury (°C) oraz ciśnienia i widzialności (izolinie hPa / km), suwakiem prognozy do 48h, odczytem wartości w punkcie oraz pamięcią podręczną zachowującą ostatnią siatkę w trybie Offgrid.',
    summaryEn:
      'Added an independent, pluggable Map Data Overlays module (MapDataOverlayModule) triggered below the top-right zoom and center buttons. Integrated the free Open-Meteo API with interactive rectangular ROI drawing and 4-corner resizing on the map, clipped weather layers for wind (animated streamlines), precipitation (mm/h), cloud cover (%), temperature (°C), and pressure/visibility (isobars hPa / km), a 48h forecast timeline slider, point inspection readouts, and isolated cache retention in Offgrid mode.',
  },
  {
    version: '0.9.0',
    date: '2026-12-02',
    summaryPl:
      'Wdrożono wybór dwóch trybów pracy przy starcie i w nagłówku: „Utwórz nową operację” (HQ — pełna synchronizacja środowiska .horizon/) oraz „Dołącz do operacji” (Teren — kreator wyszukiwania operacji z .horizon/operations/ lub bezpośredniego linku, pobieranie wyłącznie wybranej operacji, bezpieczny Pull chroniący lokalne szkice i Push ograniczony do własnych warstw). Dodano prywatny rejestr zespołów roster.json oparty o hashe SHA-256 e-maili, jednorazową blokadę callsign/userId po pierwszej warstwie lub edycji, opcję natychmiastowej synchronizacji po zatwierdzeniu edycji, harmonogram okresowy (1 / 5 / 10 min) oraz osobny poradnik workflow w docs/workflow-trybow-i-synchronizacji.md.',
    summaryEn:
      'Implemented dual workspace mode selection at startup and in the header: "Create new operation" (HQ — full .horizon/ environment sync) and "Join operation" (Field — discovery wizard from .horizon/operations/ or direct link, single-operation pull, local-edit-safe Pull and owner-only layer Push). Added privacy-preserving SHA-256 hashed roster.json team assignments, one-time callsign/userId lock after the first layer creation or edit, immediate auto-sync on layer commit, periodic background sync intervals (1 / 5 / 10 min), and standalone workflow guide docs/workflow-trybow-i-synchronizacji.md.',
  },
  {
    version: '0.8.1',
    date: '2026-12-02',
    summaryPl:
      'Wdrożono wybór folderu docelowego na Google Drive (zarówno przez Google Picker API, jak i manualny wklej linku/ID) oraz inteligentną strukturę .horizon (automatyczne wykrywanie istniejącego katalogu .horizon i tworzenie w nim podkatalogów operacji bez dublowania ścieżek).',
    summaryEn:
      'Implemented Google Drive destination folder selection (via Google Picker API and manual link/ID input) and smart .horizon structure (automatically detecting existing .horizon directories and nesting operation subfolders without path duplication).',
  },
  {
    version: '0.8.0',
    date: '2026-12-01',
    summaryPl:
      'Wdrożono pełną integrację synchronizacji z Google Drive pod wdrożenie na Vercel z wykorzystaniem zmiennej środowiskowej NEXT_PUBLIC_GOOGLE_CLIENT_ID (bez pól do wpisywania kluczy w UI), z obsługą biblioteki Google Identity Services (GIS), automatycznym tworzeniem struktury folderów misji (Horizon-<id>/layers/, media/, operation.json) oraz bezpiecznym trybem symulacji.',
    summaryEn:
      'Implemented full Google Drive client-side synchronization for Vercel production deployment powered by NEXT_PUBLIC_GOOGLE_CLIENT_ID environment variable (no key inputs in UI), with Google Identity Services (GIS) token client popup, automated mission folder tree creation (Horizon-<id>/layers/, media/, operation.json), and safe fallback simulation.',
  },
  {
    version: '0.7.7',
    date: '2026-12-01',
    summaryPl:
      'Naprawiono błąd bundlera Next.js (__webpack_modules__ / React Client Manifest) poprzez dynamiczny import biblioteki JSZip na żądanie (on-demand) w module eksportu ZIP oraz zrestartowano proces serwera deweloperskiego.',
    summaryEn:
      'Fixed Next.js bundler error (__webpack_modules__ / React Client Manifest) by dynamically importing JSZip on-demand in the ZIP export adapter and restarting the dev server.',
  },
  {
    version: '0.7.6',
    date: '2026-12-01',
    summaryPl:
      'Dodano funkcję pobierania całego środowiska misji jako archiwum ZIP (`download.zip`) w panelu Drzewa Przestrzeni za pomocą biblioteki JSZip, co umożliwia łatwy eksport i zapis danych na pendrive lub dysk w każdej przeglądarce (w tym Brave i Firefox) niezależnie od ograniczeń iframe.',
    summaryEn:
      'Added mission workspace ZIP archive download (`download.zip`) in Workspace Tree panel using JSZip, enabling effortless export and backup to disk or pendrive in any browser (including Brave and Firefox) regardless of iframe restrictions.',
  },
  {
    version: '0.7.5',
    date: '2026-12-01',
    summaryPl:
      'Wdrożono prototyp Fazy B synchronizacji środowiska operacji: przycisk magazynu i Google Drive w pasku górnym (na lewo od trybu offgrid), pływający wskaźnik statusu synchronizacji nad mapą (SyncStatusBadge) oraz moduł konfiguracyjny z obsługą Google Drive (OAuth / Cloud), lokalnej sieci NAS (po IP) i pamięci lokalnej (Offline / Pendrive).',
    summaryEn:
      'Implemented Phase B operational environment sync prototype: storage and Google Drive button in top header (left of offgrid toggle), floating map sync status badge (SyncStatusBadge), and sync configuration modal supporting Google Drive (OAuth / Cloud), Local Network NAS (by IP), and Local Storage (Offline / Pendrive).',
  },
  {
    version: '0.7.4',
    date: '2026-12-01',
    summaryPl:
      'Zaktualizowano backlog.md o koncepcję dynamicznego wczytywania całego repozytorium misji zdefiniowanego w manifeście operation.json (Git, GitHub ZIP lub Google Drive).',
    summaryEn:
      'Updated backlog.md with the concept of loading an entire mission repository defined in the operation.json manifest (Git, GitHub ZIP, or Google Drive).',
  },
  {
    version: '0.7.3',
    date: '2026-12-01',
    summaryPl:
      'Zautomatyzowano generowanie ścieżek folderów zespołów operacyjnych w module konfiguracji struktur HQ (operation.json) – foldery są teraz deterministycznie wyznaczane na podstawie ID zespołu (np. layers/<opTeamId>/) i wyświetlane jako pole tylko do odczytu. Uwydatniono również pełną ścieżkę pliku `.geojson` w Menedżerze Warstw.',
    summaryEn:
      'Automated team folder and media folder generation in HQ operation structure config (operation.json) – paths are now deterministically derived from team ID (e.g. layers/<opTeamId>/) and displayed as read-only generated info. Prominently highlighted the full .geojson file path in Layer Manager.',
  },
  {
    version: '0.7.2',
    date: '2026-12-01',
    summaryPl:
      'Ustalono jeden stały, nieedytowalny przez HQ schemat nazw plików warstw {userName}_{userId}_{layerCat}.geojson (z automatycznym podstawieniem „user” przy pustym userName, np. user_Eagle-052234_media.geojson), ujednolicono nazewnictwo schematu (userName, userId, layerCat, opTeam/opTeams) z zachowaniem kompatybilności wstecznej oraz dodano możliwość wpisania własnej kategorii warstwy (layerCat) podczas tworzenia nowej warstwy.',
    summaryEn:
      'Enforced a single fixed, non-HQ-editable layer filename schema {userName}_{userId}_{layerCat}.geojson (substituting "user" when userName is empty, e.g. user_Eagle-052234_media.geojson), standardized schema naming (userName, userId, layerCat, opTeam/opTeams) with backward-compatible import fallbacks, and added custom layerCat entry when creating new layers.',
  },
  {
    version: '0.7.1',
    date: '2026-12-01',
    summaryPl:
      'Utworzono plik backlog.md i zapisano w nim planowany uproszczony graficzny edytor/schemat budowania zespołów i ich zależności (do wdrożenia dopiero po pełnym uruchomieniu synchronizacji i map).',
    summaryEn:
      'Created backlog.md documenting the planned simplified visual team and dependency schema editor (scheduled strictly after synchronization and map layers are operational).',
  },
  {
    version: '0.7.0',
    date: '2026-12-01',
    summaryPl:
      'Wdrożono dynamiczną strukturę operacji sterowaną manifestem HQ (operation.json): niezmienne warstwy bazowe sztabu (layers/_hq/, blokada stałej edycji), izolację własności warstw innych operatorów (tylko podgląd i pobieranie), edytowalny User ID i przypisanie zespołu w profilu użytkownika, dynamiczne foldery warstw i media/ z konfigurowalnymi wzorcami nazw (np. {userId}_{category}.geojson), czyste pliki .geojson bez lokalnego stanu UI oraz okno konfiguracji Struktury HQ.',
    summaryEn:
      'Implemented HQ-driven dynamic operation structure via operation.json manifest: permanently immutable HQ baseline layers (layers/_hq/), owner-only edit isolation for other operators’ layers (view & download only), editable User ID and team selection in user profile, dynamic team layer and media/ folders with configurable naming patterns (e.g. {userId}_{category}.geojson), clean .geojson exports without local UI flags, and an HQ Structure configuration modal.',
  },
  {
    version: '0.6.2',
    date: '2026-12-01',
    summaryPl:
      'Poszerzono kolumnę Drzewa Przestrzeni do pełnego odczytu nazw plików i ukryto kolumnę podglądu jako wysuwany panel po prawej krawędzi ze strzałką w prawo, otwierany po kliknięciu pliku lub uchwytu krawędziowego.',
    summaryEn:
      'Widened Workspace Tree column for full filename visibility and converted file preview into a collapsible right-edge slide-out drawer with an edge arrow handle, opening on file click or handle toggle.',
  },
  {
    version: '0.6.1',
    date: '2026-12-01',
    summaryPl:
      'Naprawiono otwieranie panelu edycji nazwy użytkownika (renderowanie przez portal ponad paskiem nagłówka bez przycinania przez backdrop-filter) oraz zastąpiono mylący przełącznik OP-01 czytelnym przyciskiem profilu użytkownika bez listy demo.',
    summaryEn:
      'Fixed user profile edit dialog visibility (rendered via document.body portal outside header backdrop-filter/overflow clipping) and replaced the confusing OP-01 selector with a clean user profile button without the demo roster dropdown.',
  },
  {
    version: '0.6.0',
    date: '2026-12-01',
    summaryPl:
      'Wdrożono fundament Fazy A: edytowalny lokalny profil operatora w nagłówku (nazwa/kryptonim, stabilne UID, tryb weryfikacji gotowy pod Google Drive i bazę centralną), podpis autora warstwy, numer rewizji i hash SHA-256 w plikach .geojson, izolowany cykl sesji edycji warstwy (Edytuj -> Zatwierdź edycję / Odrzuć zmiany) z przesuwaniem obiektów na mapie przed zapisem, ciąg znaczników czasu i miękką deaktywację obiektów (createdAt, movedAt, deactivatedAt, lifecycleLog) oraz wskaźniki stanu synchronizacji i rezerwę folderu media/ w Drzewie Przestrzeni.',
    summaryEn:
      'Implemented Phase A foundation: editable local operator profile in the header (display name/callsign, persistent UID, verification readiness for Google Drive and central DB), layer author signatures, revision numbers, and SHA-256 content hashes in .geojson files, isolated layer edit sessions (Edit -> Commit edit / Discard) with live map object dragging/moving prior to commit, object lifecycle timestamps and soft-deactivation (createdAt, movedAt, deactivatedAt, lifecycleLog), plus sync status indicators and media/ folder placeholder in Workspace Tree.',
  },
  {
    version: '0.5.2',
    date: '2026-12-01',
    summaryPl:
      'Dodano pionowe linie wiodące od folderów w Drzewie Przestrzeni oraz osadzono ikony kłódek plików tylko do odczytu bezpośrednio na liniach wiodących z zachowaniem równego wyrównania nazw plików.',
    summaryEn:
      'Added vertical folder indent guide lines in Workspace Tree and anchored read-only file lock icons directly on those guide lines for clean filename column alignment.',
  },
  {
    version: '0.5.1',
    date: '2026-12-01',
    summaryPl:
      'Korekta UI Drzewa Przestrzeni: oznaczono wszystkie pliki tylko do odczytu (konfiguracje JSON, schematy, zasoby GIS, manifest operacji, raport .md, kolejkę oraz zablokowane warstwy) ikoną kłódki i obniżono jasność ich nazw względem aktywnych warstw .geojson.',
    summaryEn:
      'Workspace Tree UI polish: marked all read-only files (JSON configs, schemas, GIS sources, operation manifest, .md summary, outbox, and locked layers) with the lock icon and dimmed their filenames relative to active editable .geojson layers.',
  },
  {
    version: '0.5.0',
    date: '2026-12-01',
    summaryPl:
      'Dodano niezależny pływający Menedżer Warstw GeoJSON (FloatingLayerManager) otwierany dedykowaną ikoną oka w lewym pasku aktywności (widoczność, blokada edycji, wybór warstwy aktywnej, tworzenie, import i eksport plików .geojson) oraz osobny panel Drzewa Przestrzeni (WorkspaceTreePanel) prezentujący strukturę folderu .horizon/ na żywo z podglądem tylko do odczytu plików .json, .geojson i .md oraz zapisem/odczytem z wybranego folderu na dysku (File System Access API na desktopie).',
    summaryEn:
      'Added an independent floating GeoJSON Layer Manager (FloatingLayerManager) toggled via a dedicated eye button in the left activity rail (visibility, edit lock, active layer selection, create, import, and .geojson export) and a separate Workspace Tree panel (WorkspaceTreePanel) showing the live .horizon/ folder tree with read-only previews of .json, .geojson, and .md files plus local disk folder sync (File System Access API on desktop).',
  },
  {
    version: '0.4.3',
    date: '2026-12-01',
    summaryPl:
      'Poprawka UX: wszystkie panele (panel boczny oraz dolny wykres profilu LoS) są domyślnie ukryte przy starcie do czasu kliknięcia w lewym pasku menu. Stan układu interfejsu (drawerOpen, activeTab, losTrayOpen, nadpisanie podkładu mapy oraz pozycja i przybliżenie kamery mapy) jest trwale zapisywany w localStorage obok motywu, języka i zestawu czcionek.',
    summaryEn:
      'UX fix: all panels (side drawer and bottom LoS profile tray) start hidden by default until opened from the left activity rail. UI layout state (drawerOpen, activeTab, losTrayOpen, basemap override, and map camera center/zoom) is now persisted in localStorage alongside theme, locale, and font preset.',
  },
  {
    version: '0.4.2',
    date: '2026-11-30',
    summaryPl:
      'Zmieniono skróconą angielską nazwę aplikacji na Horizon oraz powiększono napis nazwy aplikacji w nagłówku o 20% (15px -> 18px).',
    summaryEn:
      'Updated the English short application name to Horizon and enlarged the header brand wordmark by 20% (15px -> 18px).',
  },
  {
    version: '0.4.1',
    date: '2026-11-30',
    summaryPl:
      'Naprawiono błąd niezgodności hydracji SSR/klient (Hydration Mismatch) przez przeniesienie odczytu motywu, fontu i języka z localStorage do bezpiecznego dla SSR hooka useSyncExternalStore oraz deterministyczne znaczniki czasu w stanie początkowym.',
    summaryEn:
      'Fixed SSR/client hydration mismatch by migrating theme, font preset, and locale localStorage reads to SSR-safe useSyncExternalStore and making initial seed bundle timestamps deterministic.',
  },
  {
    version: '0.4.0',
    date: '2026-11-30',
    summaryPl:
      'Dodano wąski pionowy pasek ikon po lewej stronie (ActivityRail) integrujący przełączanie paneli (Widoczność, Obiekty, Meldunki, Kolejka i Dane z tymi samymi ikonami i zwijaniem/rozwijaniem szuflady) oraz szybkie funkcje i widoki mapy (wybór obserwatora, sprawdzenie LoS, dodanie obiektu, podkład OSM/Ciemna, centrowanie i widoczność dolnego profilu LoS).',
    summaryEn:
      'Added a narrow vertical left icon rail (ActivityRail) integrating panel switching (Visibility, Objects, Reports, Queue & Data using their matching tab icons with drawer collapse/expand) alongside quick map functions and view toggles (pick observer, LoS target, add object, OSM/Dark basemap, recenter, and LoS profile tray toggle).',
  },
  {
    version: '0.3.0',
    date: '2026-11-30',
    summaryPl:
      'Dodano monochromatyczny motyw ciemny oparty o odwrócenie palety Refero ze zróżnicowaniem odcieni czerni (#0A0A0A / #0E0E0E / #121212 / #181818), przełącznik Jasny | Ciemny w nagłówku zsynchronizowany z mapą, usunięto ikonę przy nazwie aplikacji oraz przygotowano centralną konfigurację presetów czcionek (lib/config/typography.ts) z obsługą Plus Jakarta Sans i Chakra Petch.',
    summaryEn:
      'Added monochromatic dark theme inverting the Refero paper-white palette with layered charcoal/black shades (#0A0A0A / #0E0E0E / #121212 / #181818), Light | Dark header switcher synced with the map, removed the brand mark icon, and added central typography preset configuration (lib/config/typography.ts) supporting Plus Jakarta Sans and Chakra Petch.',
  },
  {
    version: '0.2.1',
    date: '2026-11-30',
    summaryPl:
      'Dostosowanie systemu wizualnego do estetyki „Typeset terminal on white paper” (Refero): jasna paleta papierowo-białych powierzchni (#FAFAFA / #FFFFFF), obramowania włosowate #EBEBEB, promień 6px, wypełnione przyciski główne #171717, akcent Terminal Green (#297A3A), typografia Plus Jakarta Sans + JetBrains Mono oraz domyślnie jasny podkład mapy z zachowaniem modułowej architektury paneli.',
    summaryEn:
      'Aligned visual system to "Typeset terminal on white paper" (Refero): paper-white surfaces (#FAFAFA / #FFFFFF), #EBEBEB hairline borders, 6px radii, #171717 primary action fills, Terminal Green (#297A3A) indicator accents, Plus Jakarta Sans + JetBrains Mono typography, and light-first map basemap while preserving standalone panel architecture.',
  },
  {
    version: '0.2.0',
    date: '2026-11-30',
    summaryPl:
      'Stylistyka terminalowa HUD (Chakra Petch + JetBrains Mono, ostre narożniki 2px, siatka CRT) przy zachowaniu dotychczasowej palety barw oraz wydzielenie wszystkich paneli jako samodzielnych modułów gotowych do zmiany układu.',
    summaryEn:
      'Terminal HUD styling (Chakra Petch + JetBrains Mono, sharp 2px geometry, subtle CRT scanlines) preserving the existing palette, plus standalone position-agnostic panel modules ready for layout repositioning.',
  },
  {
    version: '0.1.2',
    date: '2026-11-30',
    summaryPl:
      'Wydzielenie konfigurowalnej nazwy aplikacji (Horyzont / Horizon SAMS), ujednolicenie nazw wewnętrznych po angielsku i użycie prefiksu horizon tylko tam, gdzie jest technicznie wymagany.',
    summaryEn:
      'Extracted configurable brand naming (Horizon SAMS / Horyzont), standardized internal code identifiers in English, and scoped technical horizon prefix strictly where needed.',
  },
  {
    version: '0.1.1',
    date: '2026-11-30',
    summaryPl:
      'Poprawka ładowania Web Workera MapLibre GL JS w Next.js (jawna ścieżka /maplibre-gl-worker.mjs).',
    summaryEn:
      'Fixed MapLibre GL JS Web Worker loading in Next.js via explicit /maplibre-gl-worker.mjs worker URL.',
  },
  {
    version: '0.1.0',
    date: '2026-11-30',
    summaryPl:
      'Pierwsze wydanie rozwojowe: mapa 2D MapLibre, analiza LoS/Viewshed z Terrarium DEM, obiekty i meldunki dla ~30 osób, kolejka offgrid, eksport JSON/.md oraz porty pod hub, Signal/self-hosted i LoRa/VHF.',
    summaryEn:
      'Initial development release: 2D MapLibre view, Terrarium DEM LoS/Viewshed analysis, objects & reports for ~30 users, offgrid queue, JSON/.md export, and modular Hub, Signal/self-hosted, and LoRa/VHF ports.',
  },
  {
    version: '0.0.0',
    date: '2026-11-30',
    summaryPl: 'Wersja bazowa: inicjalizacja projektu i architektury modułowej.',
    summaryEn: 'Baseline release: project initialization and modular architecture setup.',
  },
];
