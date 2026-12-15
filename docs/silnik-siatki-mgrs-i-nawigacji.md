# Notatka techniczna (v0.40.0–0.41.0): Silnik siatek współrzędnych (MGRS, UTM, WGS84), integracja z mapą i możliwości użytkownika

> **Wersja odniesienia:** `0.41.0` (baza modułu od `0.40.0`, pełne UTM i WGS84 od `0.41.0`)
> **Charakter modułu:** Stały, wbudowany moduł rdzeniowy (poza `pluginRegistry` — nie można go wyłączyć w Opcjach wtyczek), zachowujący pełną separację domenową i komunikację przez współdzieloną przestrzeń (`useAppStore`, `contextMenuRegistry`, `CustomEvent`).

---

## 1. Zastosowana metoda: 100% deterministyczna matematyka offline (bez API i bez statycznych paczek GeoJSON)

Zamiast pobierać gotowe kafelki lub pliki JSON z zewnętrznych serwerów światowych, siatka jest **wyliczana matematycznie na żywo w przeglądarce** wyłącznie dla aktualnie widocznego prostokąta mapy (*viewport-bounded dynamic GeoJSON generation*).

Takie podejście daje cztery kluczowe korzyści przydatne w innych wdrożeniach (szczególnie offgrid / Raspberry Pi / urządzenia mobilne):
1. **Zero zależności sieciowych:** działa na pustej mapie w trybie całkowicie odłączonym od internetu.
2. **Brak ciężkich plików statycznych:** nie trzeba przechowywać gigabajtów wektorów dla całej Ziemi i poziomów zbliżenia `100 km -> 1 m`.
3. **Skok do 1 metra bez limitu plików:** dokładność wynika wyłącznie ze wzorów geodezyjnych i aktualnej skali piksela.
4. **Stałe obciążenie CPU/RAM:** niezależnie od przybliżenia na ekran trafia tylko ograniczona liczba linii widocznych w bieżącym oknie.

---

## 2. Jak działa silnik generowania siatki (`lib/grid/mgrs.ts`)

Silnik jest czystym modułem domenowym TypeScript bez jakichkolwiek zależności od Reacta czy MapLibre.

### 2.1. Odwzorowanie geodezyjne WGS84 ↔ UTM (`latLonToUtm`, `utmToLatLon`)
- Zastosowano elipsoidę **WGS84** (`a = 6378137.0 m`, `1/f = 298.257223563`) oraz odwzorowanie **poprzeczne Mercatora (UTM, `k0 = 0.9996`)** w 4-rzędowym rozwinięciu szeregu **Snydera**.
- Przeliczenie w obie strony (WGS84 → UTM → WGS84) utrzymuje błąd numeryczny poniżej `10⁻⁸` stopnia (ułamek milimetra na powierzchni Ziemi), co jest wymagane przy rastrze `10 m` i `1 m`.

### 2.2. Strefy GZD, wyjątki i kwadraty 100 km (`getMgrsBandLetter`, `getUtmZoneNumber`, `get100kSquareId`)
- Ziemia w zakresie `80°S–84°N` dzielona jest na standardowe strefy długości `6°` (`1..60`) oraz pasma szerokości `8°` (`C..X`, z `X` obejmującym `72°N–84°N` bez liter `I` i `O`).
- Uwzględniono standardowe wyjątki siatki MGRS:
  - **Norwegia (`32V`):** strefa `32` rozszerzona na zachód do `3°E` kosztem `31V`.
  - **Svalbard (`X`):** niestandardowe szerokości stref `31X`, `33X`, `35X`, `37X` z pominięciem `32X`, `34X`, `36X`.
- Kwadraty `100 km` wyznaczane są z cyklicznego 6-strefowego zestawu literowego kolumn i wierszy (`COL_SETS` / `ROW_SETS`), dając zapis zgodny ze standardem wojskowym, np. `34U DV 93001 74540`.

### 2.3. Automatyczny dobór skoku rastra do 1 m (`selectAutoMgrsStepMeters`)
Zamiast sztywnych progów samego `zoom`, silnik oblicza rzeczywistą **rozdzielczość terenową jednego piksela** na szerokości środka ekranu:

```text
mpp = (156543.03392 * cos(centerLat)) / 2^zoom
```

Następnie wybiera najdrobniejszy czytelny krok z listy `[100000, 10000, 1000, 100, 10, 1]` m:
- **Raster `1 m`:** włącza się **wyłącznie przy bardzo dużym przybliżeniu**, gdy `1 m >= 26 px` na ekranie (w Polsce odpowiada to `zoom >= ~21.3`).
- **Rastry `10 m .. 100 km`:** wymagają minimum `44 px` odstępu ekranowego między kolejnymi liniami, co zapobiega zlewaniu się linii na ekranach telefonów i monitorów.

### 2.4. Generowanie obszarowe i przycinanie stref (`buildMgrsViewportGrid`)
Przy każdym ruchu lub zmianie zoomu silnik wykonuje następujący potok:
1. Wylicza listę komórek **GZD** przecinających aktualny widok (`enumerateVisibleGzdCells`).
2. Dla każdej widocznej komórki GZD wyznacza jej obwiednię w metrach UTM **w jej własnej strefie** (`forcedZoneNumber`).
3. Wyrównuje granice do wielokrotności wybranego `stepM` (z drobnym marginesem na zbieżność południków) i generuje linie stałego Eastingu oraz stałego Northingu jako łamane próbkowane w UTM i rzutowane odwrotnie do WGS84.
4. Każda łamana jest **przycinana matematycznie algorytmem Lianga-Barsky'ego (`clipSegmentToRect` + `appendClippedPolyline`)** do geograficznych granic konkretnej strefy GZD oraz lekko poszerzonego viewportu. Dzięki temu linie dwóch sąsiednich stref (np. `34U` i `35U`) spotykają się czysto na południku granicznym i nigdy nie wychodzą poza swoją strefę.
5. Każda linia dostaje klasyfikację hierarchiczną `kind`:
   - `gzd` — granice stref `6°×8°`,
   - `major` — linie co `100 km` lub co `10 × stepM` (główne osie odniesienia),
   - `minor` — linie podziałki bieżącego kroku.
6. Bezpiecznik wydajności ogranicza liczbę wygenerowanych linii na klatkę (`MAX_LINES_PER_VIEWPORT = 120`), utrzymując 60 kl./s również podczas gwałtownego oddalania mapy.

### 2.5. Wyznaczanie etykiet brzegowych (4-krawędziowe marginalia)
Aby umożliwić nawigację i naprowadzanie dokładnie wzdłuż linii na ekranie:
- Każda wygenerowana linia jest rzutowana funkcją `project(lon, lat)` na współrzędne pikselowe kontenera mapy.
- Funkcja `intersectScreenPolylineWithEdge` szuka przecięcia odcinków z 4 krawędziami mapy (`top` / `bottom` dla Eastingu, `left` / `right` dla Northingu).
- Następnie nakładany jest filtr antykolizyjny oraz marginesy ochronne od narożników HUD (przyciski zoomu, odczyt w lewym dolnym rogu), wymuszając minimalny odstęp (`>= 50 px` poziomo dla MGRS, `>= 66 px` dla UTM, `>= 78 px` dla WGS84 oraz `>= 28 px` pionowo), aby etykiety nigdy nie nachodziły na siebie ani na kontrolki mapy.

### 2.6. Dodatkowe skrypty siatek od wersji `0.41.0`: UTM (`lib/grid/utm.ts`) oraz WGS84 (`lib/grid/wgs84.ts`)
Wszystkie trzy układy korzystają ze wspólnego modułu geometrii `lib/grid/gridGeometry.ts` (przycinanie Lianga-Barsky'ego, przecięcia z krawędziami i filtrowanie antykolizyjne `filterEdgeTicks`) oraz jednolitego interfejsu `CoordinateGridProvider` (`lib/grid/gridProviders.ts`):

- **Skrypt UTM (`lib/grid/utm.ts`, `buildUtmViewportGrid`):**
  - Dzieli Ziemię w zakresie `80°S–84°N` na czyste strefy `6°` i dwie półkule (`1N..60N` oraz `1S..60S`), bez pasm literowych i wyjątków MGRS `32V`/Svalbard.
  - Rysuje granice stref oraz równik `0°` przerywanymi liniami granicznymi (`kind: 'gzd'`) i wyświetla oznaczenia stref (`34N`, `34S`).
  - Generuje metryczne linie Eastingu i Northingu w skoku automatycznym `100 km -> 1 m` dokładnie przycinane do granic każdej 6-stopniowej strefy i półkuli, z pełnymi etykietami metrycznymi na krawędziach mapy (np. `493000` / `5474000`).
- **Skrypt WGS84 (`lib/grid/wgs84.ts`, `buildWgs84ViewportGrid`):**
  - Generuje geograficzną siatkę południków i równoleżników dla zakresu `-180°..+180°` oraz `85°S..85°N`.
  - Dobiera automatyczny skok kątowy z drabinki `[30°, 10°, 5°, 2°, 1°, 0.5°, 0.2°, 0.1°, 0.05°, 0.02°, 0.01°, 0.005°, 0.002°, 0.001°, 0.0005°, 0.0002°, 0.0001°, 0.00005°, 0.00001°]` — schodząc do `0.00001°` (~`1.1 m` na równiku) dopiero przy maksymalnym przybliżeniu.
  - Wyróżnia równik i południk zerowy (`0°`) linią główną (`gzd`), co piąty krok linią `major`, a na brzegach wyświetla dokładne wartości z kierunkiem półkuli (np. `49.424°N`, `20.903°E`). Udostępnia także formatter `formatWgs84Dms` dla dolnego odczytu pozycji.

---

## 3. Jak siatka przyczepia się do mapy (`modules/grid/GridMapLayer.tsx` i `GridModule.tsx`)

Połączenie z **MapLibre GL JS** jest dwuwarstwowe: wektorowe (na płótnie WebGL mapy) oraz nakładkowe HTML (dla marginaliów i etykiet kwadratów).

### 3.1. Warstwy WebGL w MapLibre GL
- `GridMapLayer` rejestruje wewnątrz instancji `map` jedno źródło typu GeoJSON:
  - **Źródło:** `horizon-grid-src` (`type: 'geojson'`)
  - **Trzy warstwy linii filtrowane po właściwości `kind`:**
    1. `horizon-grid-minor` (szerokość `1 px`, bazowe krycie `0.46 * brightness`)
    2. `horizon-grid-major` (szerokość `1.65 px`, bazowe krycie `0.82 * brightness`)
    3. `horizon-grid-gzd` (szerokość `2.1 px`, kreskowana `[5, 3]`, bazowe krycie `0.92 * brightness`)
- **Kontrola kolejności Z-order (`resolveOverlayBeforeLayer`):** przy dodawaniu warstw silnik sprawdza obecność warstw analitycznych (`viewshed-visible-fill`, `viewshed-outline-line`, `los-line-layer`, `observer-ring`) i wstawia siatkę **przed** pierwszą z nich. Dzięki temu siatka leży **nad** podkładem OSM/ciemnym i rastra pogody, ale **pod** analizą widoczności, linią LoS, symbolami i rysunkami.
- **Zmiana koloru i jasności bez przebudowy geometrii:** zmiana motywu mapy (`osm`/`dark`), koloru podświetlenia lub jasności aktualizuje wyłącznie właściwości malowania MapLibre (`map.setPaintProperty(...)` dla `line-color` i `line-opacity`), bez ponownego liczenia współrzędnych.

### 3.2. Płynna synchronizacja 60 fps (`requestAnimationFrame`)
- `GridMapLayer` nasłuchuje zdarzeń mapy `move`, `zoom` oraz `resize`.
- Przeliczenie aktywnej siatki (MGRS, UTM lub WGS84) i etykiet brzegowych kolejkowane jest przez `window.requestAnimationFrame` (`scheduleRecompute`), dzięki czemu w jednej klatce ekranu następuje maksymalnie jedno wywołanie `provider.buildViewportGrid(...)` i jedno `source.setData(result.geoJson)`.
- Przy odmontowaniu komponentu warstwy i źródło są bezpiecznie usuwane z `map`.

### 3.3. Nakładka HTML i menu kontekstowe
- Etykiety brzegowe (`edgeTicks`) i oznaczenia kwadratów `100 km` / `GZD` (`squareLabels`) renderowane są jako lekkie znaczniki `pointer-events-none` w kontenerze `z-[15]` bezpośrednio nad płótnem mapy — nie przechwytują kliknięć ani gestów przesuwania.
- Rejestracja w `contextMenuRegistry` pod identyfikatorem `'grid-coords'` (`scope: 'overlay', order: 40`) automatycznie dopina sekcję kopiowania współrzędnych do menu PPM / długiego przytrzymania na ekranach dotykowych.
- Komponent nadrzędny `GridModule` montowany jest bezpośrednio w slocie `renderOverlaySlot` w `components/WorkspaceShell.tsx` (poza `pluginRegistry`), instalując jednocześnie listener `installOwnPositionResponder()` dla przyszłego czatu i modułu GPS.

---

## 4. Mapa plików mechanizmu siatki w repozytorium

### Logika domenowa i kontrakty (niezależne od UI)
- `lib/grid/types.ts` — wszystkie typy dziedzinowe (`CoordinateGridSystemId`, `MgrsPrecisionMeters`, `GridEdgeTick`, `GridSquareLabel`, `CoordinateGridProvider`, `CoordinateGridBuildResult`, `DevicePositionSnapshot`, `OwnPositionReport`).
- `lib/grid/gridGeometry.ts` — współdzielone funkcje przycinania Lianga-Barsky'ego (`clipSegmentToRect`, `appendClippedPolyline`), przecięć ekranowych (`intersectScreenPolylineWithEdge`) i filtrowania etykiet brzegowych (`filterEdgeTicks`).
- `lib/grid/mgrs.ts` — silnik matematyczny WGS84 ↔ UTM ↔ MGRS, wyjątki `32V`/`X`, automatyczny dobór skoku do `1 m`, budowa GeoJSON MGRS oraz konwertery `latLonToMgrs`, `formatMgrs`, `formatUtm`, `formatWgs84`.
- `lib/grid/utm.ts` — dedykowany skrypt metrycznej siatki strefowej **UTM** (`buildUtmViewportGrid`, `selectAutoUtmStepMeters`) do `1 m`.
- `lib/grid/wgs84.ts` — dedykowany skrypt geograficznej siatki stopniowej **WGS84** (`buildWgs84ViewportGrid`, `selectAutoWgs84StepDeg`, `formatWgs84Dms`) do `0.00001°` (~`1 m`).
- `lib/grid/gridProviders.ts` — rejestr aktywnych providerów wszystkich trzech układów (`mgrs`, `utm`, `wgs84`).
- `lib/grid/gridColors.ts` — definicje palet kontrastowych podświetlenia (`neutral`, `teal`, `green`, `orange`) współdzielone między rendererem mapy a paletą sterującą.
- `lib/grid/tooltipPolicy.ts` — centralna flaga (`GRID_TOOLTIPS_DEFAULT_ENABLED`) i funkcja `resolveGridHint` pozwalająca w jednym miejscu globalnie wyłączyć lub usunąć wszystkie podpowiedzi.
- `lib/grid/positionQueryContract.ts` — kontrakt zdarzeń (`horizon:query-own-position` → `horizon:own-position-response`) i helper `queryOwnPositionReport()` pozwalający czatowi zapytać o własną pozycję GPS w formacie MGRS niezależnie od widoczności siatki na mapie.

### Warstwa modułu UI i renderowania (`modules/grid/`)
- `modules/grid/gridStore.ts` — magazyn Zustand stanu siatki z zapisem preferencji w `localStorage` (`horizon_grid_prefs_v1`: stan WŁ/WYŁ, wybrany układ `mgrs`/`utm`/`wgs84`, kolor, jasność, podpowiedzi) oraz synchronizacją `activeGridSystem` do `appStore`.
- `modules/grid/GridMapLayer.tsx` — źródło i warstwy MapLibre, synchronizacja `rAF`, nakładka HTML etykiet brzegowych/kwadratów oraz akcje kopiowania (`MGRS`, `UTM`, `WGS84`) w `contextMenuRegistry`.
- `modules/grid/GridFloatingPanel.tsx` — pływająca paleta dotykowa (`top-3 left-3`) renderowana w portalu `main_stage` (w pełni odseparowana od matematyki i warstwy mapowej, co umożliwia bezpośrednie podpięcie osobnego widoku mobilnego).
- `modules/grid/GridInstrumentsDock.tsx` — stały kontener dokujący na mapie (`top-3 right-14`) przygotowany pod przyszłe narzędzia (Kompas, Kątomierz).
- `modules/grid/GridModule.tsx` oraz `modules/grid/index.ts` — orkiestrator stałego modułu.

### Integracja z aplikacją i tłumaczenia
- `lib/store/appStore.ts` — współdzielony stan `activeGridSystem`, `cursorMgrs`, `devicePosition` oraz `setDevicePosition` (automatycznie przeliczający `lat/lon` na `mgrs`, `utm` i `wgs84`).
- `lib/adapters/uiLayoutStorage.ts` — zapis otwarcia palety siatki (`gridPanelOpen`).
- `components/ActivityRail.tsx` — stała ikona siatki (`Grid3X3`) na lewym pasku narzędziowym.
- `components/MapViewport.tsx` — wyświetlanie aktywnego formatu (`MGRS`, `UTM` lub `DMS`) obok dziesiętnego `WGS84` i wysokości w lewym dolnym odczycie pozycji kursora.
- `components/WorkspaceShell.tsx` — stałe podpięcie `GridModule` w `renderOverlaySlot` oraz obsługa przełącznika na pasku bocznym.
- `lib/i18n/pl.json` i `lib/i18n/en.json` — pełne słowniki (klucze `rail.toggleGridPanel` oraz sekcja `grid.*`).

---

## 5. Możliwości dla użytkownika w wersjach `0.40.0` – `0.41.0` (temat siatki)

1. **Otwieranie palety siatki:** przycisk z ikoną siatki na lewym pasku narzędziowym otwiera i zamyka pływającą paletę ustawień (zamknięcie także klawiszem `Esc`); stan otwarcia oraz ustawienia zapisują się automatycznie lokalnie w przeglądarce.
2. **Włączanie i wyłączanie siatki:** duży dotykowy przycisk `Siatka WŁ` / `Siatka WYŁ` włącza wybraną siatkę wraz z oznaczeniami stref/kwadratów i współrzędnymi na czterech krawędziach mapy.
3. **Wybór wszystkich trzech układów współrzędnych (`v0.41.0`):** natychmiastowe przełączanie między pełną siatką **MGRS**, metryczną strefową **UTM** oraz geograficzną **WGS84**.
4. **Automatyczny podgląd dokładności i strefy:** obok włącznika prezentowany jest na żywo aktualny automatyczny skok rastra (`Auto · 100 km` aż do `Auto · 1 m` dla MGRS/UTM oraz `30°` aż do `0.00001°` dla WGS84) oraz aktywna strefa / kwadrat (`34U DV`, `34N` lub `WGS84`).
5. **Dobór kontrastowego podświetlenia linii i etykiet:** 4 duże przyciski dotykowe (`min. 44 px` wysokości):
   - **Neutralny** (monochromatyczny, automatycznie dopasowujący się do jasnego OSM lub ciemnego trybu mapy),
   - **Jasny teal** (`#2DD4BF`),
   - **Jasna zieleń** (`#4ADE80`),
   - **Pomarańcz** (`#FB923C`).
6. **Regulacja jasności (przejrzystości) siatki:** 4 poziomy dotykowe **25% / 50% / 75% / 100%** działające zarówno na linie wektorowe, jak i na etykiety brzegowe.
7. **Podpowiedzi narzędziowe (Tooltips):** wszystkie kontrolki mają opisowe podpowiedzi, które użytkownik może w każdej chwili wyłączyć jednym kliknięciem ikony `?` w nagłówku palety.
8. **Dynamiczny odczyt pozycji pod kursorem / kliknięciem:** lewy dolny pasek współrzędnych na mapie wyświetla współrzędne dziesiętne `WGS84` oraz równolegle format zgodny z aktywnie wybraną siatką (**MGRS**, **UTM** lub **DMS** dla WGS84) wraz z wysokością DEM.
9. **Kopiowanie współrzędnych z menu kontekstowego mapy:** prawy przycisk myszy (lub długie przytrzymanie palcem na mapie) udostępnia sekcję **Współrzędne siatki** z opcjami **Kopiuj MGRS**, **Kopiuj UTM** oraz **Kopiuj WGS84** i krótkim potwierdzeniem skopiowania do schowka.
10. **Sloty przyszłych przyrządów na mapie i gotowość pod czat:** w palecie znajdują się przełączniki slotów **Kompas** i **Kątomierz** podpinające dedykowany pasek na mapie pod kolejny etap, a warstwa danych przechowuje i udostępnia pozycję urządzenia w formacie MGRS/UTM/WGS84 dla przyszłego modułu czatu taktycznego.
