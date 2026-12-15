# Dokumentacja techniczna i podręcznik: Mapy offline i teren DEM w standardzie PMTiles

> **Wersja odniesienia:** `0.42.2` (wprowadzenie modułu od `0.42.0`, poprawki warstw UI od `0.42.1`)  
> **Charakter modułu:** Niezależna, odmontowywalna wtyczka (`modules/pmtiles/` + warstwa domenowa `lib/pmtiles/`), rejestrowana w `pluginRegistry` jako `pmtiles` (można ją wyłączyć w *Opcje → Wtyczki*).

---

## CZĘŚĆ I — Dla Użytkownika (Operatora): jak to działa, skąd i gdzie zapisywane są dane

### 1. Czym jest PMTiles i dlaczego używamy tego formatu?
**PMTiles (v3)** to nowoczesny format kontenera mapowego: **cały wycinek mapy lub danych wysokościowych mieści się w jednym binarnym pliku `.pmtiles`**. Wewnątrz pliku kafelki są ułożone przestrzennie według krzywej Hilberta i indeksowane w zwartym nagłówku oraz katalogu.

Dzięki temu:
- Aplikacja **nie musi rozpakowywać tysięcy luźnych plików PNG/MVT** na telefonie czy małym komputerze.
- Archiwa są traktowane jako **tylko do odczytu (`readonly`)** — z pliku pobierane są wyłącznie pojedyncze potrzebne kafelki dla aktualnego okna ekranu (bez ładowania całego gigabajtowego archiwum do RAM).
- Ten sam format obsługuje zarówno **mapy rastrowe** (`PNG`/`WebP`/`JPEG`), **mapy wektorowe** (`MVT` automatycznie dopasowujące się do motywu jasnego i ciemnego), jak i **kafelki wysokościowe DEM (Terrarium PNG)** używane przez profile **LoS**, **Viewshed** oraz odczyt wysokości pod kursorem.

---

### 2. Trzy tryby pracy źródła mapy i terenu
Domyślnym trybem aplikacji po uruchomieniu pozostaje **Online**, więc standardowe działanie mapy bez pobranych paczek nie zmienia się. Przełącznik trybu znajduje się w pływającym panelu pod przyciskiem bazy danych (prawy górny róg mapy, pod ikoną pogody):

1. **Online *(domyślny)***:
   - Podkład mapy pochodzi ze standardowych kafelków OSM z internetu.
   - Dane wysokościowe pobierane są standardowo z AWS Terrarium DEM API (z buforowaniem w pamięci podręcznej przeglądarki).
   - Lokalne paczki PMTiles są wyciszone, nawet jeśli znajdują się w pamięci urządzenia.

2. **Hybryda *(zalecany przy wgranych wycinkach)***:
   - Aplikacja **w pierwszej kolejności szuka kafelków mapy oraz DEM w lokalnych, włączonych paczkach PMTiles**.
   - Jeśli użytkownik wyjedzie poza granice pobranego wycinka lub przybliży mapę bardziej niż zakres zoomu paczki (np. paczka ma `z8–15`, a użytkownik przybliża do `z17`), brakujące kafelki są **automatycznie pobierane w tle z internetu (fallback na mapy online)**.

3. **Offline *(pełna izolacja sieciowa)***:
   - Warstwa sieciowa `osm-tiles` zostaje ukryta, a próby zapytań do API Terrarium DEM są zablokowane na poziomie dostawcy wysokości.
   - Mapa i analizy terenu (LoS / Viewshed) korzystają wyłącznie z włączonych lokalnych paczek PMTiles oraz wcześniej zapisanego Cache API — **zero zapytań wychodzących w sieć**.

---

### 3. Skąd biorą się dane offline (3 sposoby zasilania)

#### A. Pobieranie fragmentu bezpośrednio z aplikacji
W panelu PMTiles można zapisać wycinek aktualnego rejonu operacyjnego prosto na urządzenie:
1. Wskazanie obszaru przyciskiem **Użyj widoku** (bieżący ekran mapy) lub **Zaznacz prostokąt** (przeciągnięcie myszą albo wskazanie dwóch przeciwległych narożników dotykiem na ekranie telefonu).
2. Wybór zakresu szczegółowości (**`z8–13`**, **`z10–15`**, **`z11–16`**) oraz zawartości: **Podkład mapy (OSM)** i/lub **Teren DEM (Terrarium, automatycznie do `z14`)**.
3. Podgląd dokładnej liczby kafelków oraz szacowanego rozmiaru w MB przed startem (z bezpiecznikiem limitu `3 000` kafelków na pojedynczy zrzut).
4. Pobieranie współbieżne z paskiem postępu i możliwością przerwania w dowolnym momencie, po czym aplikacja w przeglądarce samodzielnie pakuje kafelki w gotowe, poprawne archiwum `.pmtiles`.

#### B. Import własnego pliku `.pmtiles` z dysku / pamięci telefonu
Przycisk **Wgraj `.pmtiles`** pozwala wczytać zewnętrzne paczki przygotowane wcześniej (np. wycinek Polski z Protomaps, mapy wektorowe `.mvt` lub własne paczki wysokościowe DEM). Aplikacja automatycznie rozpoznaje w nagłówku i metadanych typ paczki (podkład wektorowy / rastrowy / DEM), zakres zoomu oraz granice geograficzne.

#### C. Pobranie ze zdalnego adresu URL z wycinaniem regionu (`HTTP Range`)
Przycisk **Z adresu URL** umożliwia wskazanie pliku `.pmtiles` hostowanego na serwerze wspierającym zapytania zakresowe (`HTTP Range`):
- Przy zaznaczonej opcji **Wytnij tylko zaznaczony fragment** aplikacja odczytuje z serwera wyłącznie nagłówek, katalog i kafelki leżące wewnątrz narysowanego prostokąta — bez konieczności pobierania całego wielkiego archiwum (np. całego kraju lub kontynentu).

---

### 4. Gdzie dane są zapisywane na urządzeniu?
Wszystkie zapisane paczki są widoczne na liście **Zapisane paczki lokalne (tylko do odczytu)** z możliwością ich tymczasowego włączenia/wyłączenia (ikona oka), **eksportu** jako gotowego pliku `.pmtiles` na dysk (ikona pobierania) oraz **trwałego usunięcia**.

- **Przeglądarka / PWA (obecne wdrożenie):**
  - Dane binarne `.pmtiles` zapisywane są w **OPFS (*Origin Private File System*)** w odizolowanym katalogu `horizon_pmtiles_v1` (osobne pliki `.pmtiles` + indeks `catalog.json`), co pozwala na szybki odczyt bajt po bajcie bez ładowania całego pliku do pamięci RAM. Aplikacja zgłasza też `navigator.storage.persist()`, aby przeglądarka nie czyściła paczek przy braku miejsca.
  - W przeglądarkach lub trybach bez pełnego OPFS moduł automatycznie przełącza się na **IndexedDB** (`horizon_pmtiles_idb_v1`).
  - Wybrany tryb źródła (`online` / `hybrid` / `offline`) zapisywany jest lekko w `localStorage`.
- **Docelowo (Capacitor / natywny Kotlin / Raspberry Pi):**
  - Dzięki warstwie portu zapisu wystarczy podmienić sam adapter pamięci na system plików urządzenia (`Filesystem` / `FileChannel`) lub pliki `readonly` na karcie SD / dysku, bez zmiany formatu paczek ani logiki mapy.

---

## CZĘŚĆ II — Dla Dewelopera: architektura kodu, warstwy komunikacji i mechanizm fallbacku

### 5. Podział na moduły i komponenty w kodzie

Kod został rozdzielony na **czystą warstwę domenową** w `lib/pmtiles/` (zero zależności od Reacta, DOM czy MapLibre — gotową do przeniesienia do Workera, Capacitora lub przepisania 1:1 na Kotlin) oraz **warstwę wtyczki UI i mapy** w `modules/pmtiles/`.

```text
lib/pmtiles/                              # Czysta domena, kodek binarny i port pamięci
├── types.ts                              # Kontrakty: PmtilesSourceMode, PmtilesHeader, PmtilesRangeReader, PmtilesPackStoragePort
├── hilbert.ts                            # Adresacja krzywej Hilberta PMTiles v3: zxyToTileId / tileIdToZxy (BigInt)
├── pmtilesCodec.ts                       # Parser/serializator nagłówka 127 B, katalogów varint+RLE, deduplikacja FNV-1a, extractPmtilesSubset
├── browserStorageAdapter.ts              # Implementacja PmtilesPackStoragePort (OPFS + fallback IndexedDB, File/Blob range slice)
└── tileFragmentDownloader.ts             # Przelicznik lon/lat<->z/x/y, batch downloader z AbortController, importer .pmtiles i HTTP Range

modules/pmtiles/                          # Samodzielny, odmontowywalny plugin UI
├── index.ts                              # Rejestracja pmtilesPlugin (id: 'pmtiles', order: 7) w pluginRegistry
├── pmtilesStore.ts                       # Izolowany store Zustand (mode, packs, packVersion, panelOpen, roiDrawActive, selectedBounds, progress)
├── PmtilesModule.tsx                     # Orkiestrator: portal przycisku w topRightControlHost + warstwa mapowa + panel pływający
├── PmtilesMapLayer.tsx                   # Protokół horizon-pmtiles://, warstwy raster/vector MapLibre, rejestracja DEM i rysowanie ROI
└── PmtilesFloatingPanel.tsx              # Interfejs użytkownika w PanelFrame (tryby, pobieranie, import/URL, lista paczek)
```

Dodatkowe punkty styku poza katalogami modułu ograniczono do minimum:
- `lib/elevation/elevationProvider.ts`: interfejs `LocalElevationTileSource` + metody `registerLocalTileSource(...)` i `clearRuntimeTileCache()`.
- `lib/store/appStore.ts` i `lib/adapters/disabledModulesStorage.ts`: wpis `'pmtiles'` na liście przełączanych wtyczek `AppModuleId`.
- `components/WorkspaceShell.tsx`: pojedynczy import efektu ubocznego `import '@/modules/pmtiles';` rejestrujący wtyczkę.

---

### 6. Na jakich warstwach następuje wymiana informacji?

```text
[ PmtilesFloatingPanel / PmtilesModule ]
        │ (akcje użytkownika: tryb, pobranie, import, włącz/wyłącz paczkę)
        ▼
[ usePmtilesStore (Zustand) ] ◄──► [ browserPmtilesStorage (OPFS / IndexedDB) ]
        │                                       │ (FileRangeReader / BlobRangeReader)
        ├──────────────────┬────────────────────┘
        ▼                  ▼
[ PmtilesMapLayer ]   [ PmtilesArchiveReader (lib/pmtiles/pmtilesCodec.ts) ]
   │         │
   │         └─► 1. MapLibre GL Custom Protocol (`horizon-pmtiles://raster|vector/{z}/{x}/{y}`)
   │                • Warstwa `horizon-pmtiles-raster-layer` / 5 warstw `horizon-pmtiles-vec-*`
   │                • Wpinana poniżej `terrain-hillshade`, `viewshed-visible-fill`, `los-line-layer`, `horizon-grid-minor`
   │                • W trybie `offline` przełącza `osm-tiles` na `visibility: 'none'`
   │
   └───────────► 2. sharedElevationProvider (`LocalElevationTileSource`)
                    • Dostarcza lokalne kafelki Terrarium PNG dla LoS, Viewshed i odczytu wysokości w MapViewport
                    • Steruje flagą `isNetworkFallbackAllowed()`
```

#### Szczegóły czterech granic wymiany danych:
1. **Warstwa dysku i odczytu zakresowego (`PmtilesPackStoragePort` → `PmtilesArchiveReader`):**
   - `PmtilesMapLayer` utrzymuje cache otwartych obiektów `PmtilesArchiveReader` (po jednym dla każdej włączonej paczki).
   - Przy pierwszym zapytaniu o kafelek czytane są tylko bajty `0..127` (nagłówek), a następnie skompresowany gzipem katalog główny (`rootDirectoryOffset..+length`) i ewentualnie katalog liściowy (`leafDirectoriesOffset`). Sam kafelek pobierany jest bezpośrednio jednym wywołaniem `readBytes(tileDataOffset + entry.offset, entry.length)` przez `file.slice(...)`.
2. **Warstwa renderowania mapy (`PmtilesMapLayer` ↔ `MapLibre GL JS`):**
   - Komponent rejestruje protokół `maplibregl.addProtocol('horizon-pmtiles', ...)` przy zamontowaniu i usuwa go (`removeProtocol`) wraz ze wszystkimi źródłami i warstwami przy wyłączeniu wtyczki.
   - Nowe źródła rastrowe/wektorowe otrzymują parametr `?v=${packVersion}`, dzięki czemu włączenie/wyłączenie paczki lub dogranie nowego wycinka natychmiast odświeża kafelki w MapLibre bez przeładowywania całej mapy.
   - Warstwy wpinane są przez `resolveOverlayBeforeLayer(map)` pod cieniowanie rzeźby (`terrain-hillshade`), analizy `viewshed`/`los` oraz siatkę współrzędnych (`horizon-grid-minor`), nie zasłaniając żadnych obiektów taktycznych.
3. **Warstwa terenu DEM (`PmtilesMapLayer` ↔ `sharedElevationProvider`):**
   - `PmtilesMapLayer` rejestruje obiekt `LocalElevationTileSource` w współdzielonej instancji `sharedElevationProvider` (`lib/elevation/elevationProvider.ts`) i czyści pamięć podręczną zdekodowanych kafli (`clearRuntimeTileCache()`), gdy zmieni się tryb (`online`/`hybrid`/`offline`) lub zestaw aktywnych paczek.
   - Dzięki temu **wszystkie moduły korzystające z wysokości** (`LoS`, `Viewshed`, `MapViewport` pod kursorem) automatycznie przechodzą na lokalny DEM bez jakiejkolwiek wiedzy o formacie PMTiles.
4. **Warstwa powłoki UI (`WorkspaceShell` / `MapViewport` ↔ `PmtilesModule`):**
   - Przycisk wyzwalacza wtyczki wstrzykiwany jest portalem w `topRightControlHost` (`z-[28]`, z jawnym `pointer-events-auto`), a panel konfiguracyjny w `floatingPanelHost` (`mainStageOverlayHost`, `z-[24]`).
   - Nakładka rysowania wycinka ROI działa na `z-[23]`, dzięki czemu przyciski kontrolek (`z-[28]`) oraz otwarty panel (`z-[24]`) pozostają zawsze klikalne.

---

### 7. Mechanizm fallbacku na mapy i dane online (krok po kroku)

#### A. Fallback dla podkładu mapy (`osm-tiles` ↔ `horizon-pmtiles://`)

| Tryb | Widoczność `osm-tiles` | Odpowiedź protokołu `horizon-pmtiles://` gdy kafelek JEST w PMTiles | Odpowiedź protokołu gdy kafelka BRAK w PMTiles | Efekt na ekranie |
| :--- | :--- | :--- | :--- | :--- |
| **`online`** | `visible` | Źródła PMTiles nie są dodawane (lub zwracają pusty kafelek) | — | Standardowa mapa OSM z API online |
| **`hybrid`** | `visible` *(pod spodem)* | Zwraca bajty kafelka PNG/WebP/JPEG lub zdekompresowany kafelek wektorowy MVT | **Raster:** 68-bajtowy przezroczysty PNG 1×1 px (`TRANSPARENT_1X1_PNG`)<br>**Wektor:** pusty `ArrayBuffer(0)` | Wewnątrz wycinka widać PMTiles; poza wycinkiem lub na głębszym zoomie przezroczystość odsłania mapę OSM online bez błędów w konsoli |
| **`offline`** | `none` *(ukryte, zero zapytań do OSM)* | Zwraca bajty kafelka z lokalnej paczki PMTiles | **Raster:** przezroczysty PNG 1×1 px<br>**Wektor:** pusty `ArrayBuffer(0)` | Wyświetlane są wyłącznie lokalne paczki nad jednolitym tłem motywu; zero zapytań sieciowych |

#### B. Fallback dla danych wysokościowych DEM (`TerrariumElevationProvider.loadTile`)
Każde zapytanie o wysokość punktu (kursor, profil LoS, siatka Viewshed) przechodzi przez deterministyczny łańcuch priorytetów w `lib/elevation/elevationProvider.ts`:

```text
Żądanie wysokości (lat, lon) ──► przeliczenie na kafelek Terrarium (z=12, x, y)
  │
  ├─► [0] localTileSource (PMTiles DEM, gdy tryb != 'online')
  │       └─ znaleziono kafelek w aktywnej paczce? ──► dekoduj PNG Terrarium ──► KONIEC (brak ruchu w sieci)
  │
  ├─► [1] Cache API przeglądarki (`horyzont-dem-v1`)
  │       └─ kafelek był już wcześniej pobrany? ──► dekoduj PNG z Cache API ──► KONIEC (brak ruchu w sieci)
  │
  ├─► [2] Sieć / Online API (AWS Terrarium S3)
  │       └─ warunek: `isNetworkFallbackAllowed()` (`mode !== 'offline'`) ORAZ `navigator.onLine !== false`
  │            ├─ TAK ──► fetch() z AWS S3 + zapis do Cache API + dekodowanie ──► KONIEC
  │            └─ NIE (tryb `offline` lub brak sieci) ──► nie wykonuje fetch()
  │
  └─► [3] Awaryjny model syntetyczny (`computeSyntheticElevationM`)
          └─ zwracany lokalnie na czas braku danych, aby obliczenia LoS/Viewshed nigdy się nie zawiesiły
```

---

### 8. Gotowość pod instalację na urządzeniu (PWA), Capacitor oraz natywny Kotlin
1. **PWA (instalacja z przeglądarki):** warstwa pamięci OPFS działa identycznie w zainstalowanym PWA na Androidzie, desktopie i iOS/iPadOS oraz korzysta z trwałego magazynu przeglądarki (`navigator.storage.persist()`).
2. **Capacitor (obudowa hybrydowa):** wystarczy napisać jeden nowy adapter implementujący `PmtilesPackStoragePort` oparty o `@capacitor/filesystem` (lub natywny plugin czytający wycinek pliku z dysku telefonu) bez dotykania kodeka `pmtilesCodec.ts`, `hilbert.ts`, `PmtilesMapLayer.tsx` ani UI.
3. **Przepisanie na natywny Kotlin / Android (MapLibre Native SDK):**
   - `hilbert.ts` i `pmtilesCodec.ts` nie używają żadnych API przeglądarki i odwzorowują się 1:1 na klasy Kotlina operujące na `java.nio.channels.FileChannel` (`read(ByteBuffer, offset)`).
   - MapLibre Native dla Androida pozwala podpiąć własny lokalny serwer HTTP/content provider lub natywne źródło `pmtiles://`, korzystając z dokładnie tych samych plików `.pmtiles`, które użytkownik pobrał lub wyeksportował w wersji webowej.
