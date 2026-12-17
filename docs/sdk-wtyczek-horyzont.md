# SDK Wtyczek Horyzont (Runtime Plugin SDK v1.0.0)

Ten dokument opisuje kompletną architekturę wtyczek w aplikacji **Horyzont / Horizon**:
1. **Dwa równoległe tryby działania** (moduły wbudowane w `/modules/` oraz zewnętrzne wtyczki runtime w `/public/plugins/`).
2. **Mapę stref interfejsu aplikacji** (Desktop vs Mobile) — co gdzie istnieje i do jakich stref ma dostęp wtyczka.
3. **Kontrakt API hosta (`window.__HORYZONT_SDK__`)**.
4. **Proces tworzenia wtyczki w osobnej sesji AI Studio** z paczką `/sdk/` i emulatorem `emulator.html` — **bez rekompilowania głównej aplikacji**.

---

## 1. Dwa równoległe tryby rozszerzeń

Horyzont wspiera jednocześnie oba podejścia, bez konfliktów:

| Cecha | Moduły wbudowane (`modules/*`) | Zewnętrzne wtyczki runtime (`public/plugins/*`) |
| --- | --- | --- |
| Przeznaczenie | Głębokie moduły rdzeniowe (np. LoS, Viewshed, Siatka, GPS, Pogoda) | Nowe narzędzia tworzone w osobnych sesjach AI Studio / przez operatora |
| Kompilacja głównej aplikacji | Wymaga buildu Next.js | **NIE wymaga rekompilacji Horyzontu** |
| Format instalacji | Kod TypeScript w repozytorium | Pojedynczy plik IIFE `.js` + wpis w `public/plugins/plugins.json` |
| Prefiks identyfikatora | Nazwa wbudowana (np. `weather`, `deviceLocation`) | Zawsze `ext-...` (np. `ext-field-telemetry`) |
| Zarządzanie ON/OFF | **Opcje → Wtyczki** | **Opcje → Wtyczki** (oznaczane dyskretnym tagiem `· ZEW` / `· EXT`) |
| Izolacja awarii | `ErrorBoundary` per moduł | `ErrorBoundary` + timeout ładowania + bezpieczna walidacja URL |

---

## 2. Mapa stref interfejsu Horyzontu (Desktop vs Mobile)

Interfejs Horyzontu ma dwa niezależne układy (`desktop` oraz `mobile`), a wtyczka deklaruje jedynie **preferowane rozmieszczenie** (`placement`) — host sam dobiera właściwy kontener i nigdy nie psuje ergonomii na smartfonie.

### 2.1. Układ Desktop (`shellMode === 'desktop'`)
1. **Górny pasek (`TopHeader`)** — marka, wersja, odczyt Obserwatora, akcje systemowe oraz **strefa kontrolek wtyczek** (`HeaderControlComponent`, wariant `'header'`, np. przycisk GPS).
2. **Lewy pasek aktywności (`ActivityRail`)** — ikony przełączające wbudowane moduły, a poniżej poziomej linii rozdzielającej **ikony aktywnych wtyczek zewnętrznych** (`PanelComponent`).
3. **Lewy wysuwany panel (`left_drawer`)** — domyślny kontener paneli bocznych (`placement.desktop = 'left_drawer'`).
4. **Scena mapy (`main_stage`)**:
   - **Nakładki mapowe (`MapOverlayComponent`)** — własne warstwy MapLibre, znaczniki i kontrolki przypięte do sceny mapy.
   - **Okna pływające (`floating`)** — niezależne, zamykane okna kart nakładane nad prawym górnym narożnikiem mapy (`placement.desktop = 'floating'`), z automatycznym pilnowaniem granic ekranu.
   - **Menu kontekstowe mapy** — akcje rejestrowane przez `sdk.registerContextMenuAction(...)`.
5. **Dolna szuflada (`bottom_tray`)** — poziomy panel u dołu mapy (`placement.desktop = 'bottom_tray'`, współdzieli dolną krawędź z profilem LoS — otwarcie jednego automatycznie zamyka drugie).

### 2.2. Układ Mobilny (`shellMode === 'mobile'`)
Układ mobilny ma zupełnie inną ergonomię kciukową — **na urządzeniach mobilnych NIE ma górnego paska ani dolnej szuflady dla wtyczek**:
1. **Lewy pasek mobilny (`MobileLeftRail`)** — dotykowe przyciski `44×44 px`; poniżej wbudowanych slotów (`S01..S10`) pojawia się separator i ikony aktywnych wtyczek zewnętrznych (w Trybie Deweloperskim oznaczane kodami `E01..ENN`).
2. **Lewa szuflada mobilna (`left_drawer`)** — wysuwana z lewej krawędzi z obsługą gestu zamknięcia przesunięciem (`placement.mobile = 'left_drawer'`).
3. **Prawa szuflada mobilna (`right_drawer`)** — domyślne miejsce dla paneli wtyczek zewnętrznych na smartfonie (`placement.mobile = 'right_drawer'`). Zewnętrzne wtyczki umieszczone po prawej stronie są również dostępne na pasku szybkiego przełączania u góry prawej szuflady.
4. **Menu systemowe `SYS` (`MobileSystemActionsPanel`)** — zastępuje górny pasek na telefonie; tutaj renderują się kontrolki `HeaderControlComponent` (wariant `'mobileMenu'`).
5. **Scena mapy (`main_stage`)** — nakładki `MapOverlayComponent` oraz menu kołowe/kontekstowe z akcjami z `registerContextMenuAction`.

> **Zasada bezpieczeństwa układu:** Nawet jeśli wtyczka deklaruje na desktopie `floating` albo `bottom_tray`, na telefonie automatycznie otworzy się w **lewej lub prawej szufladzie** (`placement.mobile`, domyślnie `'right_drawer'`).

---

## 3. Kontrakt Host SDK (`window.__HORYZONT_SDK__`)

Po załadowaniu aplikacji Horyzont udostępnia globalny obiekt `window.__HORYZONT_SDK__` (wersja `1.0.0`). Zewnętrzna wtyczka **nie pakuje własnego Reacta** — korzysta ze współdzielonego `sdk.React`.

### Metody i właściwości SDK

| Pole / Metoda | Opis |
| --- | --- |
| `sdkVersion` | Aktualna wersja kontraktu SDK (`"1.0.0"`). |
| `React`, `createElement` | Współdzielona instancja Reacta aplikacji Horyzont (zapobiega błędom podwójnego Reacta i hooków). |
| `registerPlugin(def)` | Rejestruje zewnętrzną wtyczkę (`id` musi zaczynać się od `ext-`). Zwraca `boolean`. |
| `unregisterPlugin(id)` | Wyrejestrowuje wtyczkę i sprząta jej akcje w menu kontekstowym. |
| `getMapContext()` | Zwraca aktualną migawkę mapy (`lat`, `lon`, `elevM`, `zoom`, `observer`, `virtualObserver`, `analysisOriginMode`, `viewshedActive`, `losStatus`). |
| `subscribeMapContext(cb)` | Subskrybuje zmiany kontekstu mapy i Obserwatora; zwraca funkcję wypisującą `() => void`. |
| `getDevicePosition()` | Zwraca bieżącą pozycję GPS urządzenia (`DevicePositionSnapshot \| null`). |
| `subscribeDevicePosition(cb)` | Subskrybuje aktualizacje pozycji GPS urządzenia. |
| `flyTo(lat, lon, zoom?)` | Płynnie przenosi kamerę mapy na wskazane współrzędne WGS84. |
| `getEnvironment()` | Zwraca `{ locale: 'pl' \| 'en', theme: 'light' \| 'dark', shellMode: 'desktop' \| 'mobile', appVersion }`. |
| `subscribeEnvironment(cb)` | Subskrybuje zmianę języka, motywu lub trybu powłoki. |
| `registerContextMenuAction(pluginId, factory, opts?)` | Dodaje sekcję akcji do menu kontekstowego mapy (desktop PPM / mobile długie przytrzymanie). |
| `createStorage(pluginId)` | Zwraca odizolowany magazyn klucz-wartość (`get`, `set`, `remove`, `keys`, `clear`) zapisywany pod bezpiecznym prefiksem `horyzont_ext_<id>_v1:`. |
| `notify(message, level?)` | Wyświetla dyskretny komunikat toast na scenie mapy (`'info' \| 'success' \| 'warning' \| 'error'`). |

### Obsługiwane ikony (`iconName`)

Host renderuje ikony z biblioteki `lucide-react` na podstawie nazwy:
`activity`, `anchor`, `bell`, `compass`, `crosshair`, `database`, `eye`, `file-text`, `flag`, `folder`, `gauge`, `globe`, `layers`, `map-pin`, `navigation`, `puzzle` (domyślna), `radar`, `radio`, `route`, `satellite`, `shield`, `sliders`, `terminal`, `wrench`.

---

## 4. Instalacja wtyczki w locie (`/public/plugins/`)

Horyzont podczas startu pobiera plik `/public/plugins/plugins.json` (z pominięciem cache przeglądarki; w PWA Service Worker obsługuje `/plugins/*` w trybie Network-First z zapasowym cache offline).

Przykład `public/plugins/plugins.json`:

```json
{
  "plugins": [
    {
      "id": "ext-field-telemetry",
      "url": "/plugins/ext-field-telemetry.js",
      "enabled": true
    }
  ]
}
```

### Zasady bezpieczeństwa loadera
- `id` musi zaczynać się od `ext-` (dozwolone znaki: litery, cyfry, `-`, `_`).
- `url` musi być względną ścieżką w tej samej domenie zaczynającą się od `/plugins/` i kończącą na `.js` (blokowane są ścieżki zewnętrzne i `..`).
- Każda wtyczka ma limit czasu ładowania (`8 s`), a jej interfejs jest otoczony `ErrorBoundary` — błąd wtyczki nigdy nie wyłączy mapy ani rdzenia Horyzontu.
- W repozytorium dostępna jest działająca wtyczka demonstracyjna: `public/plugins/ext-field-telemetry.js`.

---

## 5. Jak pisać wtyczki w osobnej sesji AI Studio (`/sdk/`)

Folder `/sdk/` w repozytorium jest **w 100% niezależną paczką startową** (zero importów z `@/lib/` czy `@/components/`). Możesz go przenieść do nowej sesji AI Studio lub osobnego repozytorium:

1. Skopiuj folder `/sdk/` do nowego środowiska roboczego:
   - `types/horyzont-sdk.d.ts` — pełne typy SDK
   - `styles/horyzont-tokens.css` — tokeny jasnego i ciemnego motywu
   - `src/plugin.tsx` — szablon wtyczki TypeScript / React
   - `scripts/build-plugin.mjs` — kompilator `esbuild` produkujący pojedynczy plik IIFE `.js` ze współdzielonym Reactem
   - `emulator.html` — lekki podgląd-emulator (Jasny/Ciemny, PL/EN, Desktop/Mobile, symulowany Obserwator i GPS)
2. Zainstaluj narzędzia budowania w katalogu `sdk/`:
   ```bash
   npm install
   ```
3. Rozwijaj wtyczkę w `src/plugin.tsx` (pamiętaj o regułach wizualnych: wyłącznie zmienne CSS `var(--...)`, zaokrąglenia `6px`, cele dotykowe min. `44px`, bez pigułek/neonów, obsługa PL i EN przez `sdk.getEnvironment().locale`).
4. Zbuduj pojedynczy plik wynikowy:
   ```bash
   npm run build
   ```
5. Otwórz `sdk/emulator.html` i wczytaj wygenerowany plik `dist/ext-my-plugin.js`, aby przetestować wtyczkę w obu motywach i na symulowanym ekranie telefonu.
6. Wrzuć gotowy plik `.js` do folderu `public/plugins/` w działającym Horyzoncie, dopisz go do `public/plugins/plugins.json` i odśwież kartę przeglądarki — **bez kompilowania głównej aplikacji**.
