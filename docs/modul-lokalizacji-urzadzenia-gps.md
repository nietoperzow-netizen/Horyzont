# Moduł Lokalizacji Urządzenia (GPS) i Wirtualny Obserwator (`v0.45.0`)

Niniejszy dokument opisuje budowę, kontrakt izolacji oraz zasady działania samodzielnej wtyczki **Lokalizacja urządzenia (`deviceLocation`)** i powiązanego trybu **Wirtualnego Obserwatora** w modułach **Viewshed** oraz **Line of Sight (LoS)**.

---

## 1. Cel i rola w systemie

Moduł umożliwia operatorowi w terenie (szczególnie w zainstalowanej aplikacji **PWA**) włączenie pobierania bieżącej pozycji GNSS/GPS urządzenia przez standardowe przeglądarkowe `Geolocation API` i stałe przypisanie rzeczywistego kursora **Obserwatora** do aktualnego położenia użytkownika — także w trybie offline (odbiornik GNSS w telefonie nie wymaga internetu do wyznaczenia pozycji).

Jednocześnie, aby śledzenie na żywo nie przeszkadzało w planowaniu taktycznym, analizy **Viewshed** oraz **Line of Sight** obsługują oddzielny tryb **Wirtualnego Obserwatora**, pozwalający sprawdzić widoczność z dowolnego innego miejsca na mapie bez odpinania rzeczywistej pozycji GPS operatora.

---

## 2. Samodzielność i izolacja wtyczki (`modules/deviceLocation/`)

Wtyczka `deviceLocation` została zaprojektowana jako całkowicie odizolowany moduł typu *plug-and-play*:

1. **Rejestracja w `pluginRegistry` (`modules/deviceLocation/index.ts`):**
   - Identyfikator modułu: `'deviceLocation'` (`AppModuleId`, wpisany również do `VALID_TOGGLEABLE_PLUGIN_IDS`).
   - Komponent mapowy (`MapOverlayComponent`) i kontrolka nagłówka (`HeaderControlComponent`) są ładowane leniwie przez `next/dynamic(..., { ssr: false })`.
   - Rdzeń mapy (`MapViewport`), paski (`TopHeader`, `MobileSystemActionsPanel`), siatka oraz moduły analizy nie importują bezpośrednio żadnego kodu z `modules/deviceLocation/`.
2. **Gniazdo nagłówka (`HeaderControlComponent`):**
   - `TopHeader` (desktop) oraz `MobileSystemActionsPanel` (mobile `SYS`) renderują wyłącznie aktywne wtyczki posiadające `HeaderControlComponent`, opakowane w indywidualne `ErrorBoundary`.
   - Wyłączenie wtyczki w **Opcje → Wtyczki** natychmiast:
     - zatrzymuje `navigator.geolocation.watchPosition(...)` i timer świeżości,
     - usuwa źródła i warstwy MapLibre (`device-location-accuracy`, `device-location-point`),
     - zeruje `appStore.devicePosition` na `null`,
     - ukrywa przycisk `GPS` z górnego paska oraz mobilnego menu `SYS`,
     - przywraca pełne sterowanie ręczne punktem Obserwatora bez żadnego wpływu na stabilność mapy.
3. **Brak zapisu śmieciowego w dokumentach operacji:**
   - Bieżąca pozycja GPS urządzenia ma charakter ulotny (operacyjny w RAM) i nie zaśmieca eksportowanego pliku GeoJSON warstw ani manifestu operacji. Jedynie preferencja włączenia przełącznika `GPS` (domyślnie `false`) jest utrwalana lokalnie w `localStorage` pod kluczem `horizon_device_location_enabled_v1`.

---

## 3. Przełącznik `GPS` i semantyczne stany sygnału

Przełącznik tekstowy **`GPS`** znajduje się w oddzielonym wizualnie segmencie górnego paska (`TopHeader`) na desktopie oraz jako wiersz dotykowy (`min-height: 44px`) w mobilnym menu systemowym `SYS`.

| Stan (`DeviceGpsStatus`) | Warunek oceny | Kolor (token CSS) | Zachowanie Obserwatora |
| --- | --- | --- | --- |
| `off` | Przełącznik wyłączony (stan domyślny) | Neutralny (`--text-muted`, `--border-subtle`) | Obserwator sterowany ręcznie z mapy lub listy obiektów |
| `connecting` | Włączony, oczekiwanie na pierwszy fix | Bursztynowy (`--status-warning`) | Ostatnia pozycja zachowana do chwili uzyskania fixa |
| `good` | `accuracyM <= 35 m` i wiek odczytu `<= 15 s` | Zielony (`--status-clear`) | Obserwator stale zsynchronizowany z GPS + odczyt DEM |
| `weak` | `accuracyM > 35 m` lub brak aktualizacji `> 15 s` | Bursztynowy (`--status-warning`) | Obserwator nadal aktualizowany z widocznym większym okręgiem błędu |
| `error` | Odmowa uprawnień, timeout lub brak wsparcia API | Czerwony (`--status-blocked`) | Przekazywanie zatrzymane, brak utraty dotychczasowego Obserwatora |

---

## 4. Synchronizacja Obserwatora i odczyt wysokości DEM

- Po otrzymaniu odczytu GPS warstwa `DeviceLocationMapLayer` aktualizuje `appStore.devicePosition` oraz `appStore.mapContext.observer`, a także emituje zdarzenie `horizon:set-observer` (`source: 'device_gps'`, `openPanel: false`), synchronizując `useVisibilityStore` (jeśli moduł `visibility` jest włączony).
- Przy pierwszym dokładnym odczycie po włączeniu przycisku `GPS` mapa płynnie centruje się na pozycji użytkownika; dodatkowo w menu kontekstowym mapy pojawia się akcja **„Wycentruj na pozycji GPS”**.
- Wysokość terenu pod pozycją urządzenia (`groundElevationM`) pobierana jest z lokalnego dostawcy DEM (`sharedElevationProvider`) dopiero przy przesunięciu o co najmniej `3 m`, aby nie generować zbędnych zapytań podczas postoju.

---

## 5. Wirtualny Obserwator dla analiz Viewshed i Line of Sight

Aby operator mógł sprawdzać widoczność z innego wzgórza lub punktu bez przerywania śledzenia własnej pozycji:

1. W `appStore.mapContext` utrzymywane są niezależnie:
   - `observer` — rzeczywisty Obserwator (przypięty do GPS, gdy `GPS` jest aktywny),
   - `virtualObserver` — niezależny punkt do symulacji taktycznych,
   - `analysisOriginMode: 'observer' | 'virtual'` oraz helper `getActiveAnalysisObserver(mapContext)`.
2. Moduły **Viewshed** (`modules/visibility`) i **Line of Sight** (`modules/los`) udostępniają przełącznik **„Źródło analizy”** (`Obserwator (GPS)` vs `Wirtualny`) oraz tryb wskazywania `pick_virtual_observer` (a także akcję w menu kontekstowym mapy **„Ustaw wirtualnego obserwatora tutaj”**).
3. Na mapie rzeczywisty Obserwator (z zielonym/bursztynowym okręgiem dokładności GPS) i Wirtualny Obserwator (bursztynowy znacznik symulacyjny) są wyraźnie rozróżnione kolorystycznie.

---

## 6. Ograniczenia przeglądarkowe / PWA

- **Praca na pierwszym planie:** Przeglądarkowe `Geolocation API` działa w PWA wyłącznie wtedy, gdy aplikacja jest otwarta na pierwszym planie i ekran urządzenia pozostaje aktywny. Do ciągłego śledzenia w tle z wygaszonym ekranem przeznaczony jest niezależny plugin **`gpsServer` (webhook Traccar)**.
- **Wymóg HTTPS i ramki podglądu:** Odczyt lokalizacji wymaga bezpiecznego kontekstu (`https://` lub `localhost`). W osadzonych ramkach `<iframe>` bez delegacji `geolocation` przeglądarka zwraca stan błędu uprawnień — pełny test w terenie należy wykonywać bezpośrednio w karcie przeglądarki lub zainstalowanej aplikacji PWA.
