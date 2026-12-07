# Dziennik zmian — Horyzont / Horizon (archiwum do v0.26.0)

> **UWAGA:** Od wersji `v0.26.0` rejestr wersji oraz historia zmian są utrzymywane bezpośrednio w kodzie aplikacji w pliku: `lib/version.ts`. Niniejszy plik ma charakter archiwalny.

## [0.26.0] - 2026-12-06
### Dodano i zmieniono
- **Uniwersalny plugin serwera GPS (`modules/gpsServer/`):** zastąpiono sztywne odwołania do Traccara elastyczną wtyczką `gpsServer` (z obsługą m.in. protokołu Traccar, REST, OMA).
- **Panel boczny z opcjami połączenia (`GpsServerPanel.tsx`):** dodano panel boczny z włącznikiem integracji, adresem URL API serwera, testem połączenia, opcjonalnym tokenem autoryzacyjnym, suwakiem częstotliwości odpytywania (5–60 s) oraz podglądem pozycji i stanu baterii podłączonych trackerów.
- **W pełni modułowe renderowanie paneli wtyczek (`WorkspaceShell.tsx`):** powłoka automatycznie ładuje komponenty paneli dostarczane przez dowolną zarejestrowaną wtyczkę w `pluginRegistry`.

## [0.25.3] - 2026-12-06
### Zmieniono
- **Dalsza reorganizacja paska aktywacji (`ActivityRail.tsx`):** przycisk managera warstw geojson (ikona oka) powrócił na samą górę nad przycisk paska rysowania, natomiast grupa obserwacji i widoczności wraz z narzędziami wskazania obserwatora i celu została scalona z narzędziami mapowymi i przeniesiona poniżej grupy chatu.

## [0.25.2] - 2026-12-06
### Zmieniono
- **Organizacja lewego paska aktywacji (`ActivityRail.tsx`):** przeniesiono przycisk widoczności / zarządzania warstwami (ikona oka) do dolnej grupy obok zwijania szuflady, a ikony drzewa folderów (`workspace`) oraz chatu (`chat`) wydzielono do niezależnych, dedykowanych grup rozdzielonych subtelnymi liniami.

## [0.25.1] - 2026-12-06
### Naprawiono
- **Aktywacja i renderowanie panelu chatu (`ActivityRail.tsx`, `panelRegistry.ts`, `uiLayoutStorage.ts`):** naprawiono błąd, w którym ikona chatu na lewym pasku aktywności nie otwierała panelu (brak typu w `SidebarPanelId`, odfiltrowanie w `VALID_TABS` oraz renderowanie ograniczone do czystego `pluginRegistry` zamiast pełnego rejestru slotu). Panel chatu oraz pozostałe panele otwierają się teraz prawidłowo.

## [0.25.0] - 2026-12-06
### Dodano
- **Dokumentacja architektoniczna wtyczek i modułów (`docs/architektura-pluginow-i-modulow.md`):** sporządzono wyczerpujący opis struktury katalogów po refaktoryzacji, różnic między organizacją modułową a kontraktem wtyczkowym (`pluginRegistry`) oraz szczegółowo opisano dwa niezależne pluginy: czat taktyczny (`modules/chat/`) z magazynem `chatStore` i wsparciem GPS oraz telemetrię Traccar (`modules/traccar/`) z warstwą nakładki mapowej.

## [0.24.0] - 2026-12-06
### Dodano (Etap 5: Architektura pluginów i moduły Chat / Traccar)
- **Architektura pluginów (`lib/plugins/pluginRegistry.ts`):** wdrożono lekki system rejestracji pluginów (`HorizonPlugin`), pozwalający na tworzenie w pełni samowystarczalnych modułów bez modyfikowania głównego kodu rdzenia.
- **Wisolowany plugin czatu taktycznego (`modules/chat/`):** dodano niezależny moduł czatu z własnym store Zustand (`chatStore.ts`), komponentem panelu (`ChatPanel.tsx`), wyborem kanałów oraz dołączaniem współrzędnych GPS z mapy.
- **Wisolowany plugin telemetrii Traccar (`modules/traccar/`):** przygotowano architekturę pluginu GPS/telemetrii (`traccarStore.ts`, `TraccarMapLayer.tsx`) gotową do pobierania pozycji obiektów.

## [0.23.0] - 2026-12-06
### Wydzielono i uporządkowano (Etap 4 refaktoryzacji modularnej)
- **Ujednolicona fasada infrastruktury `syncService` (`lib/sync/syncService.ts`, `lib/sync/index.ts`):** skupiono w jednej warstwie usługowej trwały zapis w przeglądarce (`IndexedDB`/`localStorage`), synchronizację z folderem lokalnym na dysku (`File System Access API`), eksport archiwum ZIP oraz pełną dwukierunkową synchronizację Google Drive (pull z `mergePulledOperationIntoBundle` chroniącym aktywną sesję edycji oraz push ograniczony w trybie `field_join` wyłącznie do własnych warstw operatora).
- **Odporność na tryb Offgrid i błędy sieci (`googleDriveSyncAdapter.ts`, `syncService.ts`):** dodano jawne sprawdzanie statusu HTTP odpowiedzi przy wysyłce plików na Google Drive oraz bezpieczne krótkie obejście operacji sieciowych przy braku sieci (`navigator.onLine === false` lub `networkMode === 'offgrid'`), aby błąd komunikacji nigdy nie zakłócał pracy mapy ani zapisu lokalnego (dodano klucz `sync.offlineError` w `pl.json` / `en.json`).
- **Usunięcie martwych prototypów adapterów i portów:** usunięto nieużywane pliki prototypowe (`compactRadioAdapter.ts`, `messageTransportAdapters.ts`, `simulatedHubAdapter.ts`) oraz nieużywane interfejsy portów z `lib/ports/index.ts`, pozostawiając czyste podłączenie UI (`WorkspaceShell`, `SyncConfigModal`, `OperationModeModal`, `WorkspaceTreePanel`) wyłącznie do `syncService`.

## [0.22.0] - 2026-12-06
### Przebudowano i wydzielono (Etap 3 refaktoryzacji modularnej)
- **Moduł stanowy Rysowania i Biblioteki Symboli (`modules/drawing/`):** przeniesiono `MapDrawingModule`, `DrawingFloatingDock`, `SymbolLibraryPanel`, `FloatingTextToolbar`, `SymbolPickerPopover` oraz `MediaFrameCarousel` do samodzielnego modułu z magazynem `useDrawingStore` i API beczkowym `modules/drawing/index.ts`. Moduł samodzielnie rejestruje sekcje `drawing-baseline` oraz `object-hit` w `contextMenuRegistry` i obsługuje globalny skrót `Delete`/`Backspace`.
- **Moduł stanowy Menedżera Warstw / Outlinera (`modules/layers/`):** przeniesiono `FloatingLayerManager` (jako `LayerManagerModule`) oraz `TargetLayerPickerModal` do `modules/layers/` z magazynem `useLayersStore` i zerowym importem z `modules/drawing/` (komunikacja przez zdarzenia `CustomEvent`: `horizon:open-target-layer-picker`, `horizon:target-layer-unlocked`, `horizon:drawing-reset-session`, `horizon:drawing-open-inspector`).
- **Współdzielony renderer glifów (`ui/SymbolGlyph.tsx`) i rozszerzony `appStore`:** przeniesiono `SymbolGlyph` do warstwy UI, rozszerzono `lib/store/appStore.ts` o wspólny stan operacji (`workspaceMode`, `identityLocked`, `operatorIdentity`, `operationManifest`, `activeLayerId`, `hiddenFeatureIds`, `canUndo`/`canRedo`, `customSymbolPacks`) oraz mostek komend `workspaceCommands`, usuwając rozbudowany props-drilling w `WorkspaceShell.tsx` i utrzymując synchroniczne referencje sesji roboczej z zachowaniem logiki HQ/Teren.

## [0.21.0] - 2026-12-06
### Przebudowano i usunięto (Etap 2 refaktoryzacji modularnej)
- **Niezależne moduły ulotne w `modules/` (`modules/weather/`, `modules/visibility/`, `modules/los/`):** wydzielono trzy samowystarczalne moduły informacyjno-obliczeniowe bez wzajemnych importów i bez zapisu danych synchronizowanych; każdy moduł samodzielnie utrzymuje własny stan, rejestruje akcje w `contextMenuRegistry`, nasłuchuje zdarzeń `CustomEvent` i aktualizuje wycinki `appStore`.
- **Wspólny panel obserwacji (`ObservationToolsPanel`):** połączono kontrolki `VisibilityModule` (zasięg widzenia Viewshed) oraz `LosControlsView` (linia widzenia LoS) w jednym współdzielonym panelu paska bocznego (`panelId="visibility"`), a profil terenu przeniesiono do `modules/los/LosProfileTray.tsx`.
- **Uporządkowany lewy pasek (`ActivityRail`) i usunięcie wycofanych paneli:** pozostawiono wyłącznie zakładki Obserwacja/Widoczność, Biblioteka Symboli i Drzewo Przestrzeni oraz Menedżer Warstw, pasek rysowania i szybkie kontrolki mapy. Usunięto wycofane panele (`SyncDataPanel`, `ReportsPanel`, `ObjectsPanel` z formularzem obiektu), symulowaną kolejkę Hub/LoRa oraz generator raportów `.md` (`markdownGenerator.ts`, `dir-notes`, `dir-outbox`).
- **Import JSON i reset w Drzewie Przestrzeni (`WorkspaceTreePanel`):** przeniesiono przyciski wczytywania stanu `.json` oraz resetu scenariusza do panelu Drzewa Przestrzeni przy zachowaniu pełnej logiki uprawnień trybów `hq_create` / `field_join` oraz dopasowania tożsamości z `roster.json`.

## [0.20.0] - 2026-12-06
### Dodano (Etap 1 refaktoryzacji modularnej)
- **Współdzielony store Zustand (`lib/store/appStore.ts`):** wprowadzono centralny lekki stan przechowujący `activeModule`, `objects`, `layers`, `editingLayerId`, `selectedObjectId` oraz aktualny `mapContext`, synchronizowany z powłoką roboczą bez zrywania dotychczasowych kontraktów.
- **Odwrócony rejestr menu kontekstowego (`ui/contextMenuRegistry.ts`, `MapViewport`):** wdrożono rejestr `contextMenuRegistry` (`register`, `unregister`, `setActive`, `getActiveActions`) oraz podłączono go bezpośrednio do `MapViewport` i `MapContextMenu`, odwracając zależność widoku mapy od powłoki i modułów przy zachowaniu pełnej zgodności istniejących akcji PPM / dotyku.
- **Izolacja awarii (`ui/ErrorBoundary.tsx`):** dodano wielokrotnego użytku komponent `ErrorBoundary` ze zlokalizowanym komunikatem błędu (`pl`/`en`) i przyciskiem ponownego uruchomienia modułu, obejmujący panel boczny, warstwę pogody, rysowanie, Menedżer Warstw oraz wykres LoS.

## [0.19.1] - 2026-12-04
### Naprawiono
- **Blokada wyboru obiektów na mapie dla symboli, tekstów i ramek mediów (`MapDrawingModule`, `MediaFrameCarousel`):** usunięto lukę, w której kliknięcie symbolu, napisu lub ramki mediów na zatwierdzonej warstwie mogło wywołać wyór obiektu. Teraz interakcja z elementami na mapie jest całkowicie zablokowana poza aktywną sesją edycji warstwy.

## [0.19.0] - 2026-12-04
### Zoptymalizowano interakcję i edycję
- **Zaznaczanie obiektów na mapie tylko podczas aktywnej edycji warstwy (`MapViewport`, `MapDrawingModule`):** zablokowano możliwość zaznaczania i edycji obiektów na mapie dla warstw zatwierdzonych (committed/locked). Kliknięcie obiektów na mapie wywołuje akcję wyboru wyłącznie wtedy, gdy ich warstwa jest w bieżącej sesji edycji roboczej, eliminując niechciane monity na ekranach dotykowych.
- **Menu kontekstowe PPM w Menedżerze Warstw (`FloatingLayerManager`):** kliknięcie prawym przyciskiem myszy (lub długie przytrzymanie) na dowolny element w Outlinerze warstwy otwiera menu z opcją „Edytuj element”, która błyskawicznie otwiera sesję edycji danej warstwy i wskazuje element na mapie.

## [0.18.0] - 2026-12-04
### Dodano i przebudowano
- **Dedykowany panel „Biblioteka Symboli” (`SymbolLibraryPanel`):** przeniesiono przeglądarkę symboli do osobnej zakładki paska aktywności (`Shapes`) z rozwijanymi folderami akordeonowymi („Symbole podstawowe” oraz paczki automatycznie tworzone z importowanych plików `.svg`/`.json`), domyślnymi ustawieniami koloru/skalowania i bezpośrednim przeciąganiem symboli na mapę (z podglądem portalu oraz obsługą kliknięcia).
- **Wybór warstwy docelowej przy zablokowanych warstwach (`TargetLayerPickerModal`):** upuszczenie symbolu z biblioteki lub aktywacja narzędzia rysowania przy braku otwartej sesji edycji wyświetla okno wyboru warstwy edytowalnej (lub utworzenia własnej warstwy), automatycznie ją odblokowuje i natychmiast kończy rozpoczętą akcję.
- **Czysty tryb dolnego paska rysowania i kontekstowy dok (`ActivityRail`, `MapDrawingModule`, `DrawingFloatingDock`):** przycisk pióra (`PenTool`) na lewym pasku aktywności włącza wyłącznie dolną belkę rysowania (z nazwą edytowanej warstwy oraz przyciskami `Zatwierdź` / `Odrzuć` przy Cofnij/Ponów). Nad belką pojawia się kompaktowy dok stylów narzędzia lub pełny inspektor zaznaczonego elementu na mapie (w tym załączniki foto/wideo/LIVE) bez otwierania bocznej szuflady.
- **Outliner warstw: blokada obiektów, zmiana kolejności Z-order i nazwane grupy (`FloatingLayerManager`, `geojsonLayer`):** dodano trwałą blokadę pojedynczego obiektu ikoną kłódki (`locked`, pełna ochrona przed zaznaczeniem, przesuwaniem i usunięciem), zmianę kolejności warstwowej przez przeciąganie góra/dół (góra listy = najwyższa warstwa na mapie) oraz grupowanie zaznaczonych obiektów (przez `Ctrl+Klik` / `Shift+Klik` lub długie przytrzymanie na telefonie — bez pól wyboru) w nazwane grupy z własną kłódką, oczkiem, zmianą nazwy i rozgrupowaniem.

## [0.17.0] - 2026-12-04
### Dodano i ulepszono
- **Nowe symbole w bibliotece (`symbolRegistry`):** dodano symbole **Wieża nadawcza** (`base.broadcast_tower`), **Kamera obserwacyjna** (`base.surveillance_cam`) oraz **Dron (Quadro)** w widoku z góry (`base.quadcopter_drone`), powiększając wbudowaną paczkę bazową do 13 symboli (`Horyzont Core 13`).
- **Okrąg z wypełnieniem (`circle`):** nowe narzędzie rysowania geodezyjnego okręgu na mapie metodą przeciągania od środka z obsługą opcjonalnego wypełnienia, skalowania oraz obrotu.
- **Odręczna Strzałka Beziera (`curved_arrow`, `bezierHelper`):** rysowanie pociągnięciem kursora/palca jak przy szkicu automatycznie dopasowuje gładką sześcienną krzywą Béziera (`P0–P3`) zakończoną grotem strzałki, z widocznymi liniami stycznymi i edycją 4 punktów kontrolnych w trybie zaznaczenia.
- **Przełącznik wypełnienia wielokątów oraz edycja grubości już narysowanych linii (`DrawingPanel`):** w inspektorze wybranego elementu oraz pasku stylu roboczego dodano włącznik/wyłącznik wypełnienia (`fillEnabled`) dla wielokątów, prostokątów i okręgów oraz wybór grubości kreski (`1.5`, `2.5`, `4`, `6 px`) dla istniejących linii, strzałek, szkiców i figur.

## [0.16.0] - 2026-12-04
### Dodano
- **Strumienie na żywo i wideo z sieci w ramkach mediów (`MediaFrameCarousel`, `streamEmbedHelper`):** wdrożono bezpośrednie odtwarzanie strumieni sieciowych HLS (`.m3u8`), bezpośrednich plików wideo (`.mp4`, `.webm`, `.mov`), kamer przemysłowych / CCTV (`MJPEG`) oraz osadzanie transmisji wideo z serwisów YouTube (transmisje live, standardowe filmy, Shorts) i Vimeo z responsywnym playerem wewnątrz ramki na mapie.
- **Wskaźnik pulsujący «LIVE» oraz otwieranie w nowej karcie:** w belce nagłówka ramki mediów wyświetla się dynamiczny znacznik «LIVE» z pulsującym wskaźnikiem statusu (Terminal Green) dla aktywnych transmisji oraz ikona zewnętrznego odnośnika do wygodnego otwarcia strumienia w pełnym oknie/karcie.
- **3-kierunkowy selektor Foto / Wideo / Strumień w inspektorze rysowania (`DrawingPanel`):** w sekcji załączników dodano segmentowy przełącznik rodzaju mediów, automatyczne rozpoznawanie wklejanych linków sieciowych (URL `http`/`https`/`rtsp`), selektor szybkich presetów testowych (Mux HLS CCTV, Big Buck Bunny MP4, YouTube Live ISS) oraz synchronizację ikony `Radio` w drzewie warstw (Outlinerze).

## [0.15.0] - 2026-12-04
### Naprawiono i przebudowano
- **Poprawny workflow tworzenia operacji HQ (`OperationModeModal` -> `OperationManifestModal` -> odblokowana warstwa HQ):** po wypełnieniu nazwy i utworzeniu nowej operacji aplikacja automatycznie przypisuje operatorowi zespół `HQ` (`layers/_hq`), otwiera formularz konfiguracji `operation.json` (możliwy również do późniejszej edycji w trybie HQ) oraz wraca do mapy z aktywną i odblokowaną do edycji warstwą HQ (`01-zalozenia-hq.geojson`).
- **Rozdział uprawnień `hq_create` vs `field_join` (`operationManifest`, `FloatingLayerManager`, `DrawingPanel`, `ObjectsPanel`, `TopHeader`):** warstwy sztabowe (`immutable: true` / `layers/_hq/`) są w pełni edytowalne i synchronizowane w trybie `hq_create` (z zachowaniem flagi `immutable: true` w plikach `.geojson` dla użytkowników terenowych). Po dołączeniu ścieżką terenową (`field_join` z Dysku Google lub dysku lokalnego) użytkownik nie może otrzymać zespołu `HQ`, a wszystkie warstwy HQ pozostają trwale zablokowane tylko do odczytu.

## [0.14.0] - 2026-12-04
### Dodano
- **Karuzela mediów bezpośrednio w ramce na mapie (`MediaFrameCarousel` + `localMediaStore`):** przypisane zdjęcia i wideo renderują się bezpośrednio wewnątrz obszaru ramki mediów na mapie (z dopasowaniem do wielokąta `clip-path`). Dodane pliki lokalne zapisują się w pamięci podręcznej przeglądarki (ObjectURL + IndexedDB), zachowując lekkie odnośniki względne w plikach `.geojson`.
- **Nawigacja przyciskami, gestem swipe oraz numerowanym znacznikiem (1, 2, 3, 4...):** przy większej liczbie mediów w ramce dostępne są przyciski strzałek lewo/prawo, płynne przewijanie palcem (`swipe`) na telefonie oraz numerowany pasek wskaźników przy dolnej krawędzi ramki umożliwiający bezpośredni wybór konkretnego medium.

## [0.13.1] - 2026-12-04
### Naprawiono
- **Synchronizacja koloru ikon na liście warstw (`FloatingLayerManager`):** ikony rysunków wektorowych (szkic, linia, strzałka, prostokąt, wielokąt), ramek mediów i adnotacji tekstowych w drzewie warstw (Outlinerze) odwzorowują teraz aktualny kolor elementu ustawiony na mapie (z dopasowaniem kontrastu dla motywu jasnego i ciemnego), analogicznie do symboli `point_symbol`.

## [0.13.0] - 2026-12-04
### Dodano i ulepszono
- **Edycja koloru i rodzaju symbolu (`DrawingPanel`):** w inspektorze zaznaczonego obiektu dodano paletę wyboru koloru dla rysunków, napisów, ramek i symboli oraz siatkę zmiany rodzaju symbolu ze wszystkich dostępnych paczek SVG/JSON (z automatyczną aktualizacją `symbolId`, `packId` i `kind`).
- **Interaktywny Bounding Box z uchwytami DOM i zmianą kursora (`MapDrawingModule`):** zastąpiono statyczne narożniki ramki interaktywnymi uchwytami DOM ze zmianą kursorów (`nwse-resize`, `nesw-resize`, `grab`), umożliwiając płynne skalowanie narożne oraz obrót wokół środka obiektu (z przyciąganiem co 15° przy przytrzymaniu `Shift` i wyłączeniem ramki dla symboli oraz napisów).
- **Edycja punktów kontrolnych (wierzchołków) kształtów:** zaznaczone rysunki (linie, strzałki, wielokąty, prostokąty, ramki mediów oraz próbkowane punkty kontrolne szkiców odręcznych) wyświetlają uchwyty wierzchołków umożliwiające precyzyjną modyfikację geometrii bezpośrednio na mapie.
- **Przyczepiona etykieta nazwy + ikona kosza przy Bounding Boxie:** przy prawym górnym rogu ramki (w odstępie 5 px i z pilnowaniem krawędzi ekranu) wyświetlana jest etykieta nazwy elementu w stylistyce obszarów pogody wraz z przyciskiem kosza po prawej stronie do szybkiego usunięcia obiektu.
- **Bezpieczne usuwanie w sesji edycji (`WorkspaceShell`):** uszczelniono `handleDeleteFeature`, aby operacja sprawdzała uprawnienia `getLayerEditPermission` i wykonywała się wyłącznie w ramach sesji edycji roboczej z obsługą Cofnij/Ponów.

## [0.12.2] - 2026-12-04
### Dodano i zweryfikowano
- **Pełne usuwanie elementów z warstwy (DELETE / Backspace, PPM, ikona kosza w Outlinerze):** skonfigurowano globalny nasłuch klawisza `DELETE` i `Backspace` (z pomijaniem pól tekstowych), menu kontekstowe oraz ikonę kosza w drzewie warstw Blendera dla sprawnego usuwania obiektów.
- **Interaktywny Bounding Box dla rysunków wektorowych i ramek mediów:** włączono ramkę bounding box dla zaznaczonych rysunków (szkice, linie, strzałki, prostokąty, wielokąty, ramki mediów) w trybie edycji, obsługującą skalowanie i obrót (z precyzyjnym pominięciem symboli SVG oraz adnotacji tekstowych zgodnie z wytycznymi).

## [0.12.1] - 2026-12-04
### Dodano i ulepszono
- **Usuwanie elementów z warstwy (klawisz DELETE, PPM, ikona kosza):** dodano globalną obsługę klawisza `DELETE` / `Backspace` do usuwania zaznaczonego elementu w sesji edycji, potwierdzono akcję usuwania w menu kontekstowym (PPM) oraz dodano czytelną ikonę kosza bezpośrednio przy każdym elemencie w drzewie warstw (Outlinerze).
- **Interaktywny Bounding Box dla rysunków wektorowych i ramek mediów:** w trybie edycji warstwy zaznaczone rysunki, szkice, linie, strzałki, prostokąty, wielokąty i ramki mediów wyświetlają na mapie ramkę bounding box z uchwytami i rotacją, umożliwiając jednoczesną zmianę rozmiaru i obrót (funkcja nie dotyczy symboli SVG i napisów tekstowych zgodnie z wytycznymi).

## [0.12.0] - 2026-12-04
### Dodano i przebudowano
- **Moduł rysowania na mapie w stylu Excalidraw (`MapDrawingModule` + `DrawingPanel`):** dodano obsługę szkicu odręcznego, linii, strzałek, prostokątów, wielokątów, adnotacji tekstowych oraz ramek przestrzennych mediów (`media_frame` rysowanych w estetyce DTP jako prostokąt z przekątnymi), z pełną persystencją geometrii `Point`/`LineString`/`Polygon` oraz metadanych stylu (`horizonFeatureType`, `horizonStyle`) w jednym pliku `.geojson`.
- **Wbudowana biblioteka 10 symboli + import SVG/JSON (`symbolRegistry`):** osadzono bazowy zestaw 10 symboli terenowo-ratowniczo-taktycznych z możliwością rozszerzania własnymi paczkami `.json` i pojedynczymi plikami `.svg`, prezentowanych w bocznej palecie wzorników w panelu „Rysowanie i Symbole”.
- **Skategoryzowane menu kontekstowe i pływające kontrolki (`MapContextMenu`, `FloatingTextToolbar`, `SymbolPickerPopover`):** w górnej części menu PPM / długiego przytrzymania dodano stałą sekcję „Rysowanie i symbole”. Wybór „Dodaj tekst” przełącza kursor i po kliknięciu otwiera pływający poziomy pasek formatowania pod kursorem, a „Dodaj symbol” otwiera selektor symboli z wyborem koloru, opisem oraz przełącznikiem skalowania (`Stały rozmiar ekranowy` vs `Skaluj z mapą`).
- **Menedżer Warstw w stylu Outlinera Blendera (`FloatingLayerManager`):** rozdzielono edytowalne warstwy użytkownika (u góry) od zwiniętej sekcji warstw tylko do odczytu (HQ i inne zespoły poniżej). Każda kolekcja `.geojson` rozwija poddrzewo zawartych symboli, rysunków, napisów i ramek mediów wraz z listą plików z katalogu `media/`, indywidualnym przełącznikiem widoczności (oko) oraz obsługą Undo/Redo w sesji edycji roboczej.

## [0.11.1] - 2026-12-04
### Usunięto i ulepszono
- **Usunięcie zbędnego przycisku w nagłówku mobilnym:** usunięto drugorzędny przycisk otwierania palety warstw w panelu mobilnym zgodnie ze wskazanym selektorem DOM, zachowując główny przycisk zarządzania widocznością pogody.
- **Płynne rysowanie strefy metodą przeciągania (drag-to-draw):** zastąpiono dotychczasowe, wieloetapowe zaznaczanie ramką płynnym przeciąganiem kursora/palca od lewej do prawej (lub dowolnego narożnika) z natychmiastowym podglądem i zatwierdzeniem strefy maski taktycznej.

## [0.11.0] - 2026-12-03
### Dodano i zmieniono
- **Regionalny bufor synoptyczny i taktyczna maska widokowa (Regional Background Field + Tactical Mask Clipping):** wdrożono architekturę, w której numeryczne dane pogodowe Open-Meteo pobierane są dla szerokiego, spójnego rejonu operacyjnego wokół narysowanego obszaru, a sam narysowany prostokąt stanowi wektorową maskę przycinającą płótno (`ctx.clip()`). Eliminuje to wszelkie zniekształcenia skali, sztuczne rozciąganie komórek i umożliwia płynne wnikanie smug wiatru przez granice strefy.
- **Wybór rozmiaru bufora regionalnego w panelu:** pod suwakiem prognozy czasu dodano kasetę z czterema promieniami bufora do wyboru (`40 km` taktyczny, `80 km` operacyjny/zalecany, `160 km` rejonowy, `250 km` teatr działań) z natychmiastowym przeliczeniem i pobraniem siatki synoptycznej.
- **Przełącznik maski taktycznej (`clipToRoi`):** użytkownik może jednym kliknięciem przełączać między precyzyjnym wycięciem do narysowanego obszaru (tryb taktyczny) a pełnym podglądem regionalnego tła synoptycznego z zaznaczonym obrysem obszaru odpowiedzialności.
- **Korekta orientacji siatki skalarnej:** odwrócono mapowanie osi pionowej w interpolacji skalarnej, zapewniając idealne pokrycie kierunku północ-południe z układem współrzędnych mapy.

## [0.10.7] - 2026-12-03
### Dodano i naprawiono
- **Minimalny rozmiar fizyczny obszaru pogodowego (`MIN_WEATHER_ROI_SPAN_DEG` = 0.15° ~15 km):** wprowadzono minimalny dopuszczalny zasięg geograficzny obszarów pogody, uniemożliwiający sztuczne próbkowanie i rozciąganie pojedynczej komórki numerycznego modelu pogody (NWP: ICON-EU ~7 km, ECMWF ~9–25 km) na mikroobszary, co eliminowało różnice wartości i tworzyło iluzję jednolicie zalanych basenów.
- **Radarowa kalibracja warstwy opadów (brak tła poniżej 0.15 mm/h):** dostosowano progi detekcji i rampę barwną deszczu do standardów radarów meteorologicznych (IMGW/DWD) — śladowa wilgotność i mżawki poniżej 0.15 mm/h pozostają przezroczyste, a kolorowanie narasta stopniowo z deszczem lekkim, umiarkowanym i ulewą.
- **Płynne wygaszanie krawędzi rastra (edge feathering 8%):** dodano radialny/brzegowy spadek krycia na zewnętrznych 8% obszaru dla warstw skalarnych (deszcz, zachmurzenie, temperatura), dzięki czemu dane płynnie wtapiają się w mapę i nie tworzą ostrych, prostokątnych odcięć płótna.
- **Kompendium wiedzy w dokumentacji:** sporządzono wyczerpujący dokument techniczny (`docs/rozdzielczosc-modeli-pogodowych-i-renderowanie-raster.md` oraz powiązany artefakt) wyjaśniający fizykę modeli NWP, różnicę między interpolacją a rozdzielczością fizyczną oraz zasady doboru rozmiarów ROI.

## [0.10.6] - 2026-12-03
### Zmieniono
- **Zintegrowany przycisk opcji wiatru z ikoną koła zębatego:** przeniesiono przycisk „Opcje” z ikoną koła zębatego (`Settings`) bezpośrednio do wnętrza kontenera włączającego podgląd wiatru w palecie warstw pogody, eliminując zbędny podział na osobne przyciski i zachowując niezależną akcję wywołania modalu (`e.stopPropagation()`).

## [0.10.5] - 2026-12-03
### Dodano i naprawiono
- **Jednolity raster animacji wiatru niezależnie od wielkości obszaru:** zastąpiono stałą liczbę cząsteczek i krok geograficzny skalowaniem opartym o powierzchnię ekranową obszaru (`100×100 px`) oraz przemieszczeniem w pikselach ekranu, dzięki czemu małe i duże prostokąty renderują spójne gęstości i długości smug na każdym poziomie przybliżenia mapy (także w trybie ograniczonego ruchu).
- **Przycisk „Opcje” przy warstwie Wiatr i centralny modal `WindOptionsModal`:** dodano dedykowany przycisk konfiguracji na wierszu warstwy wiatru otwierający okno dialogowe na środku ekranu (w stylistyce okien synchronizacji i trybu operacji) do regulacji trybu gęstości, liczby cząsteczek, prędkości, długości ogona, grubości kreski oraz minimalnego krycia z zapisem w pamięci podręcznej.

## [0.10.4] - 2026-12-03
### Zmieniono
- **Bezpośrednie przeciąganie obszaru pogody na mapie:** w trybie edycji granic obszaru pogodowego najechanie kursorem na wnętrze obszaru wyświetla kursor 4 strzałek (`cursor-move`) i pozwala na bezpośrednie przeciąganie i przesuwanie całego prostokąta na mapie, zastępując domyślne przesuwanie mapy (rączkę).

## [0.10.3] - 2026-12-03
### Dodano i zmieniono
- **Przesuwanie obszaru pogody (kursor 4 strzałki):** dodano dedykowany przycisk przenoszenia (`Move`) z kursorem 4 strzałek zarówno w trybie podglądu rysowania, jak i w trybie edycji granic obszaru pogody, umożliwiający płynne przesuwanie całego prostokąta po mapie bez utraty wymiarów.
- **Ręczna zmiana nazwy w trybie edycji:** w panelu bannera edycji obszaru dodano interaktywne pole tekstowe pozwalające na natychmiastową zmianę nazwy obszaru w trakcie modyfikacji.
- **Precyzyjne ograniczenie przesuwania mapy:** przesuwanie mapy (`dragPan`) jest automatycznie blokowane wyłącznie podczas interakcji z uchwytami i przyciskiem przenoszenia edytowanego obszaru, pozostawiając mapę w pełni mobilną po kliknięciu poza obszarem.

## [0.10.2] - 2026-12-03
### Naprawiono i zmieniono
- **Widoczność rysowania i renderowania pogody:** naprawiono błąd ukrywania rysowanego prostokąta podglądu i zatwierdzonych obszarów przy wyłączonym stanie początkowym lub wyścigu hydracji cache (`cacheHydratedRef`), dodano obserwację wymiarów płótna (`ResizeObserver`) oraz natychmiastowe tintowanie i obrys obszaru jeszcze w trakcie pobierania siatki z Open-Meteo.
- **Globalne menu kontekstowe mapy (`MapContextMenu`):** wydzielono niezależny moduł menu modalnego PPM / długiego przytrzymania na ekranach dotykowych działający na całej powierzchni mapy. W zależności od trafionego miejsca prezentuje akcje dla obiektu (obserwator LoS, cel LoS, edycja w panelu, przesunięcie), opcje obszaru pogody (modyfikacja granic, zmiana nazwy, usunięcie) lub akcje ogólne mapy (dodanie obiektu, ustawienie obserwatora, sprawdzenie LoS, rysowanie obszaru pogody, kopiowanie współrzędnych).
- **Tryb modyfikacji obszaru (8 uchwytów) i zmiana nazwy:** opcja „Modyfikuj obszar pogody” uruchamia dedykowany tryb edycji 4 narożników i 4 krawędzi z zatwierdzeniem „Zastosuj zmiany”, a zmianę nazwy przeniesiono do spójnego modalu tekstowego w aplikacji.
- **Rozdzielenie sterowania Mobile vs Tablet/Desktop:** na urządzeniach mobilnych główny przycisk chmury przełącza widoczność pogody a suwak otwiera paletę, natomiast na tabletach i desktopie główny przycisk otwiera/zamyka panel wyboru warstw pogodowych.

## [0.10.1] - 2026-12-03
### Dodano i zmieniono
- **Zmiana nazwy modułu:** moduł przemianowano na „Pogodowe warstwy mapy” (Weather Map Layers) we wszystkich tekstach interfejsu.
- **Obsługa wielu obszarów pogody (Multi-ROI):** możliwość jednoczesnego rysowania i wyświetlania wielu niezależnych obszarów renderowania pogody na mapie.
- **Automatyczne nazywanie lokalizцій (np. miasta):** automatyczne rozpoznawanie najbliższej nazwy miasta lub regionu na podstawie współrzędnych środka obszaru (np. Warszawa, Kraków) z opcją ręcznej zmiany nazwy.
- **Przyciski zatwierdzenia i skasowania przy rysowaniu:** po zakończeniu rysowania obszaru bezpośrednio przy punkcie zakończenia pojawiają się interaktywne ikony Zatwierdź / Skasuj.
- **Menu kontekstowe PPM dla obszaru pogody:** kliknięcie prawym przyciskiem myszy na obszar otwiera menu modalne z opcjami „Modyfikuj obszar pogody”, „Zmień nazwę obszaru” oraz „Usuń obszar pogody”.
- **Dwufunkcyjny przycisk w prawym górnym rogu (Mobile-first vs Tablet/Desktop):** przycisk pod kontrolkami przybliżenia i centrowania działa w sposób zróżnicowany — główna ikona pozwala jednym dotknięciem włączać i wyłączać renderowanie pogody w trybie mobilnym, a dedykowany przycisk palety otwiera panel wyboru warstw na tabletach i dużych ekranach.

## [0.10.0] - 2026-12-03
### Dodano
- **Niezależny moduł dodatkowych warstw mapy (`lib/overlays/` + `components/overlays/`):** odseparowany podsystem wtyczkowy montowany w slocie mapy bez zależności od operacji, warstw `.geojson` czy synchronizacji Google Drive.
- **Przycisk i paleta warstw w prawym górnym rogu mapy:** dodano przycisk pod kontrolkami `+ / - / Centruj` rozwijający kompaktowe okno modalne w prawym górnym rogu mapy (z dopasowaniem pod ekrany mobilne).
- **Rysowany obszar prostokątny (ROI) z 4 uchwytami narożników:** użytkownik może narysować prostokąt na mapie (przeciągnięciem lub dwoma kliknięciami/dotknięciami) oraz korygować jego granice przeciągając dowolny z 4 narożników; wszystkie wizualizacje są ściśle przycinane do wyznaczonego obszaru.
- **Integracja Open-Meteo (48h) i wizualizacje w stylu Windy:** zbiorcze pobieranie siatki prognozy dla wybranego prostokąta bez klucza API, warstwy **Wiatr** (animowane smugi cząsteczek z obsługą `prefers-reduced-motion`), **Deszcz i opady** (`mm/h`), **Zachmurzenie** (`%`), **Temperatura** (`°C`), **Ciśnienie i widzialność** (izolinie `hPa` + `km`), suwak prognozy do **48h**, odczyt wartości w wybranym punkcie oraz zachowanie ostatniej pobranej siatki w pamięci podręcznej w trybie **Offgrid**.

## [0.9.0] - 2026-12-02
### Dodano i zmieniono
- **Dwa tryby pracy („Utwórz nową operację” — HQ oraz „Dołącz do operacji” — Teren):** dodano modal startowy i przełącznik w nagłówku (`OperationModeModal`, `TopHeader`), pozwalający wybrać między budowaniem pełnego środowiska `.horizon/` w trybie HQ a dołączeniem do pojedynczej wybranej operacji na Google Drive (skanowanie `.horizon/operations/` lub wklejenie bezpośredniego linku/ID folderu misji).
- **Selektywna dwukierunkowa synchronizacja (`field_join` vs `hq_create`):** w trybie terenowym pobierany jest wyłącznie folder wybranej operacji, Pull bezpiecznie scala zmiany innych zespołów i `_hq/` bez nadpisywania lokalnych roboczych edycji operatora (`mergePulledOperationIntoBundle`), a Push ogranicza wysyłkę wyłącznie do własnych, edytowalnych warstw operatora (`author.uid === userId && !immutable`).
- **Prywatny rejestr zespołów (`roster.json`) bez jawnych e-maili:** sztab w `OperationManifestModal` może przypisać adresy e-mail do zespołów `opTeamId` — adres jest natychmiast hashowany przez SHA-256 i zapisywany w osobnym pliku `roster.json` (`lib/operation/roster.ts`), dzięki czemu żaden użytkownik nie widzi adresów innych operatorów.
- **Jednorazowa blokada `User ID` i `Callsign`:** identyfikator i wywołanie można zmienić wyłącznie przed utworzeniem pierwszej warstwy lub pierwszą edycją w operacji; po tym fakcie pola zostają zablokowane dla zachowania spójności nazw plików `{userName}_{userId}_{layerCat}.geojson`.
- **Automatyzacja synchronizacji (`SyncConfigModal` + `WorkspaceShell`):** dodano opcję natychmiastowej wysyłki zmodyfikowanego pliku `.geojson` po kliknięciu „Zatwierdź edycję” oraz okresowej synchronizacji w tle co `1`, `5` lub `10` minut.
- **Poradnik workflow (`docs/workflow-trybow-i-synchronizacji.md`):** zapisano niezależną dokumentację przepływu pracy do późniejszego wykorzystania w module pomocy.

## [0.8.1] - 2026-12-02
### Dodano
- **Wybór folderu docelowego i inteligentna struktura na Google Drive:** dodano w modalnej konfiguracji synchronizacji możliwość wyboru folderu docelowego na Dysku Google za pomocą Google Picker API lub manualnego wklejenia linku/ID, zaimplementowano inteligentne wykrywanie istniejącego katalogu `.horizon` we wskazanym miejscu i tworzenie podkatalogów operacji wewnątrz `.horizon/operations/<opId>` bez zbędnego dublowania ścieżek.

## [0.8.0] - 2026-12-01
### Dodano
- **Produkcyjna integracja Google Drive pod Vercel (`googleDriveSyncAdapter`):** podpięto obsługę zmiennej środowiskowej `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (zadeklarowanej w `.env.example`), dynamiczne ładowanie biblioteki Google Identity Services (GIS), autoryzację w bezpiecznym popupie bez opuszczania mapy, automatyczne tworzenie struktury folderów misji na Google Drive (`Horizon-<opId>/layers/`, `media/`, `operation.json`) oraz wykluczono jakiekolwiek pola na klucze w UI, pozostawiając czysty interfejs z przyciskiem „Połącz z Google Drive”.

## [0.7.7] - 2026-12-01
### Naprawiono
- **Błąd bundlera Next.js (`__webpack_modules__` / Client Manifest):** zastąpiono bezpośredni import `jszip` dynamicznym importem na żądanie (`await import('jszip')`) w adapterze `zipExportAdapter.ts` oraz zrestartowano serwer deweloperski, co wyeliminowało błąd ładowania modułów na serwerze i w przeglądarce.

## [0.7.6] - 2026-12-01
### Dodano
- **Pobieranie paczki ZIP misji (`download.zip`):** dodano przycisk eksportu całego środowiska `.horizon/` jako archiwum ZIP w panelu Drzewa Przestrzeni za pomocą biblioteki JSZip, co umożliwia wygodny zapis danych na dysk lub pendrive w każdej przeglądarce (w tym Brave i Firefox) niezależnie od ograniczeń iframe.

## [0.7.5] - 2026-12-01
### Dodano
- **Prototyp synchronizacji Fazy B (Google Drive, NAS, Offline):** dodano przycisk magazynu i Google Drive w pasku górnym (na lewo od przełącznika trybu offgrid), pływający wskaźnik statusu synchronizacji nad mapą (`SyncStatusBadge`) oraz modal konfiguracji synchronizacji (`SyncConfigModal`) obsługujący Google Drive (OAuth / Cloud), lokalną sieć NAS (po IP) oraz pamięć lokalną (Offline / Pendrive).

## [0.7.4] - 2026-12-01
### Dodano
- **Wpis w backlogu dotyczący wczytywania całego repozytorium misji:** zaktualizowano `backlog.md` o koncepcję dynamicznego pobierania i inicjalizacji struktury całej misji z repozytorium zdefiniowanego w manifeście `operation.json`.

## [0.7.3] - 2026-12-01
### Zmieniono
- **Automatyczne generowanie ścieżek folderów w `operation.json` (`OperationManifestModal`):** usunięto ręczną edycję pól folderów warstw i mediów w oknie struktury HQ. Ścieżki są teraz deterministycznie generowane na podstawie ID zespołu (`layers/<opTeamId>/` oraz `media/<opTeamId>/`, a dla sztabu `layers/_hq/` i `media/_hq/`), co gwarantuje pełną zgodność z parserami.
- **Widoczność ścieżki warstwy w Menedżerze Warstw (`FloatingLayerManager`):** wyeksponowano pełną ścieżkę i nazwę pliku `.geojson` dla każdej warstwy na liście oraz przy tworzeniu nowej warstwy.

## [0.7.2] - 2026-12-01
### Zmieniono i dodano
- **Stały schemat nazw plików `.geojson`:** usunięto edytowalne wzorce nazw z konfiguracji HQ (`OperationManifestModal`) i utrwalono jeden wspólny schemat `{userName}_{userId}_{layerCat}.geojson`; w przypadku braku `userName` w profilu operatora automatycznie podstawiane jest `"user"` (np. `Tomek_Eagle-052234_media.geojson` lub `user_Eagle-052234_media.geojson`).
- **Ujednolicenie pól schematu (`userName`, `userId`, `layerCat`, `opTeam`):** zastąpiono niejednoznaczne nazwy (`team`/`teamId`/`category`/`categories`) spójnymi kluczami dla zespołów operacji (`opTeams`, `opTeamId`, `parentOpTeamId`, `allowedLayerCats`) i kategorii warstw (`layerCat`, `layerCats`) w `operation.json`, plikach `.geojson` oraz i18n, z zachowaniem kompatybilności wstecznej przy odczycie starszych plików.
- **Własna kategoria warstwy (`layerCat`) dla użytkownika:** w `FloatingLayerManager` obok kategorii zdefiniowanych przez HQ można wybrać opcję wpisania własnej nazwy kategorii (`+ Własna kategoria (layerCat)...`) oraz opcjonalnej nazwy wyświetlanej warstwy.

## [0.7.1] - 2026-12-01
### Dodano
- **`backlog.md`:** utworzono rejestr zadań i zapisano w nim uproszczony graficzny edytor/schemat budowania zespołów i ich zależności, z wyraźnym priorytetem realizacji dopiero po pełnym uruchomieniu synchronizacji i map.

## [0.7.0] - 2026-12-01
### Dodano i zmieniono
- **Dynamiczna struktura operacji w `operation.json` (`OperationManifest` + `OperationManifestModal`):** sztab (HQ) może definiować i aktualizować listę zespołów, zależności podległości (`parentTeamId`), docelowe foldery warstw (`layers/<zespół>/`) i zdjęć (`media/<zespół>/`), kategorie danych oraz wzorce nazw plików (np. `{userId}_{category}.geojson` lub `{username}_{userId}_{category}.geojson`) bez sztywnego kodowania hierarchii w aplikacji.
- **Niezmienna baza sztabu (HQ baseline) oraz własność warstw:** domyślne warstwy założeń sztabu (`layers/_hq/`) mają flagę `immutable: true` i są trwale chronione przed nadpisaniem przez kogokolwiek; warstwy innych operatorów są wyłącznie do podglądu/pobrania, a pełny cykl `Edytuj -> Zatwierdź edycję` oraz status `upload` przysługują wyłącznie właścicielowi warstwy (`author.uid === userId`) w jego zespole.
- **Tożsamość `User ID` + zespół w profilu użytkownika (`TopHeader`):** obok nazwy wyświetlanej operator może ustawić jednoznaczny identyfikator `User ID` oraz wybrać swój zespół z bieżącego manifestu operacji, z podglądem docelowej ścieżki nowo tworzonej warstwy.
- **Czystsze pliki `.geojson` oraz synchronizacja z dyskiem:** usunięto lokalne flagi interfejsu (`visible`, `locked`, `syncStatus`) ze współdzielonych plików `.geojson` (widoczność trafia do lokalnego `horizon.config.json`), a synchronizacja z folderem na dysku tworzy dynamiczne foldery zespołów i odczytuje manifest `operation.json`.

## [0.6.2] - 2026-12-01
### Zmieniono
- **Szersze Drzewo Przestrzeni (`WorkspaceTreePanel` + `WorkspaceShell`):** poszerzono panel drzewa (`460px–500px` na desktopie) i usunięto stałą kolumnę podglądu obok drzewa, dzięki czemu pełne nazwy plików i statusy są czytelne bez obcinania.
- **Wysuwany panel podglądu plików:** podgląd zawartości `.json` / `.geojson` / `.md` jest domyślnie ukryty i wysuwa się na prawo po kliknięciu dowolnego pliku na drzewie lub strzałki wysuwania na prawej krawędzi panelu.

## [0.6.1] - 2026-12-01
### Poprawiono
- **Widoczność panelu edycji profilu użytkownika (`TopHeader`):** przeniesiono okno edycji nazwy użytkownika do portalu (`document.body`), eliminując przycinanie przez `backdrop-filter` i `overflow-x-auto` paska górnego.
- **Usunięcie mylącego oznaczenia `OP-01` z paska górnego:** przycisk profilu wyświetla teraz ikonę użytkownika i czytelną zachętę `Ustaw nazwę` (lub zapisaną nazwę operatora), bez fikcyjnej listy wyboru `OP-01..OP-30` w oknie profilu.

## [0.6.0] - 2026-12-01
### Dodano i zmieniono
- **Edytowalna tożsamość operatora (`TopHeader` + `OperatorIdentity`):** kliknięcie operatora w pasku górnym otwiera panel z edycją lokalnej nazwy/kryptonimu (niezależnej od logowania do serwera), podglądem stabilnego `UID`, statusem trybu weryfikacji (`local_self_asserted`, gotowe pod tablicę Google Drive oraz logowanie do bazy centralnej z kluczem WebCrypto) i wyborem profilu demo.
- **Sygnatura twórcy, rewizja i skrót SHA-256 warstw `.geojson`:** każda warstwa przechowuje podpis `author` (`uid`, `displayName`, `identityMode`), licznik `revision` oraz deterministyczny skrót treści `contentHash` (`lib/crypto/sha256.ts`), a domyślne i importowane warstwy są chronione blokadą przed przypadkową edycją.
- **Sesja edycji roboczej warstwy (`Edytuj -> Zatwierdź edycję / Odrzuć zmiany`):** rozpoczęcie edycji otwiera bufor roboczy w pamięci RAM dla wybranej warstwy bez nadpisywania `.geojson`; w trakcie sesji można przesuwać obiekty bezpośrednio na mapie (przeciągnięciem lub trybem wskazania nowego miejsca), dodawać i edytować punkty oraz miękko je dezaktywować lub przywracać (`status: active | inactive`). Kliknięcie `Zatwierdź edycję` dopisuje jeden spójny znacznik czasu do `createdAt`, `movedAt[]`, `deactivatedAt[]` oraz `lifecycleLog` i podbija rewizję warstwy.
- **Statusy zmian i rezerwa `media/` w Drzewie Przestrzeni (`WorkspaceTreePanel`):** pliki warstw wyświetlają bieżący stan (`edycja robocza`, `zmodyfikowano`, `zsynchr.`), konfiguracje lokalne status `lokalnie`, a w katalogu operacji dodano przygotowany podfolder `media/` pod przyszłe załączniki foto z rekonesansu.

## [0.5.2] - 2026-12-01
### Zmieniono
- **Linie wiodące drzewa i kłódki na osiach folderów:** rozwinięte foldery w Drzewie Przestrzeni wyświetlają ciągłe pionowe linie wiodące (`1px`), a ikony kłódki dla plików tylko do odczytu są osadzone bezpośrednio na linii wiodącej folderu nadrzędnego, dzięki czemu ikony i nazwy plików zachowują równą kolumnę wyrównania.

## [0.5.1] - 2026-12-01
### Poprawiono
- **Spójne oznaczanie plików tylko do odczytu w Drzewie Przestrzeni:** wszystkie pliki tylko do odczytu (`horizon.config.json`, `horizon.config.schema.json`, `sync-targets.json`, `gis/*`, `operation.json`, `operational-summary.md`, `pending-outbox.json` oraz zablokowane warstwy `.geojson`) są oznaczone ikoną kłódki, a jasność ich nazw i ikon została obniżona (`--text-subtle`) dla wyraźnego odróżnienia od edytowalnych warstw wektorowych.

## [0.5.0] - 2026-12-01
### Dodano i zmieniono
- **Niezależny pływający Menedżer Warstw GeoJSON (`FloatingLayerManager`):** uruchamiany osobnym przyciskiem oka (`Eye`) w lewym pasku `ActivityRail` i unoszący się bezpośrednio nad mapą (z zapisem stanu otwarcia w `localStorage`). Pozwala na przełączanie widoczności warstw na mapie, blokowanie przed edycją, wybór aktywnej warstwy docelowej dla nowych obiektów, tworzenie nowych warstw, import zewnętrznych plików `.geojson` (`FeatureCollection`) oraz eksport pojedynczych warstw `.geojson`.
- **Osobny panel Drzewa Przestrzeni (`WorkspaceTreePanel`):** przełączany ikoną drzewa (`FolderTree`) w `ActivityRail`, prezentujący na żywo strukturę katalogu `.horizon/` (`horizon.config.json`, `horizon.config.schema.json`, `sync-targets.json`, podkatalog `gis/` tylko do odczytu oraz wyróżniony aktywny obszar operacji `operations/<id>/layers/*.geojson` i `notes/operational-summary.md`).
- **Podgląd na żywo i synchronizacja z lokalnym folderem na dysku:** podgląd plików działa w trybie tylko do odczytu (kopiowanie i pobieranie pliku), w układzie dwukolumnowym na desktopie i przełączanym widoku mobilnym; na desktopowych przeglądarkach z obsługą `showDirectoryPicker` umożliwia podpięcie lokalnego folderu, zapis struktury `.horizon/` na dysk i wczytywanie warstw `.geojson` z folderu.
- **Separacja warstw w `ObjectsPanel` i `MapViewport`:** lista obiektów wskazuje aktywną warstwę docelową i przypisaną nazwę pliku `.geojson`, blokuje edycję na zablokowanych warstwach, a mapa renderuje wyłącznie warstwy oznaczone jako widoczne.

## [0.4.3] - 2026-12-01
### Poprawiono
- **Domyślnie ukryte panele przy starcie:** boczna szuflada paneli oraz dolny wykres profilu terenu LoS są przy pierwszym uruchomieniu schowane, dając pełny widok mapy i otwierając się po kliknięciu odpowiednich przycisków w lewym pasku menu.
- **Trwałe zapamiętywanie wyglądu i układu (`localStorage`):** dodano adapter `uiLayoutStorage` zapisujący stan otwarcia/zwinięcia panelu bocznego (`drawerOpen`), aktywną zakładkę (`activeTab`), widoczność wykresu LoS (`losTrayOpen`), ręczne nadpisanie podkładu mapy oraz pozycję i powiększenie kamery mapy obok motywu, języka i presetu czcionek.

## [0.4.2] - 2026-11-30
### Zmieniono
- Zmieniono angielską nazwę skróconą aplikacji z `Horizon SAMS` na `Horizon` w konfiguracji marki oraz słowniku `en.json`.
- Powiększono napis nazwy aplikacji w pasku górnym o 20% (`15px` -> `18px`).

## [0.4.1] - 2026-11-30
### Poprawiono
- Naprawiono błąd niezgodności hydracji SSR/klient (`Hydration Mismatch`) wywoływany synchronicznym odczytem `localStorage` i zmiennych znaczników czasu podczas pierwszego renderowania: przeniesiono odczyt motywu, fontu oraz języka do `useSyncExternalStore` w `ThemeProvider` i `I18nProvider` oraz ustabilizowano domyślny znacznik czasu w `createDefaultStateBundle`.

## [0.4.0] - 2026-11-30
### Dodano i zmieniono
- Dodano po lewej stronie wąski pionowy pasek ikon (`components/ActivityRail.tsx`) zachowujący spójną stylistykę monochromatyczną (`--canvas-bg`, obramowania `1px`, zaokrąglenia `6px`).
- Wkomponowano w pasek przyciski przełączania istniejących paneli (`Widoczność` `Eye`, `Obiekty` `MapPin`, `Meldunki` `MessageSquare`, `Kolejka i Dane` `Database`) z możliwością zwinięcia/rozwinięcia panelu bocznego, a także bezpośrednie przełączniki funkcji i widoków mapy (wskazanie obserwatora, linia LoS, dodanie obiektu, podkład `OSM / Ciemna`, centrowanie rejonu oraz przełącznik dolnego wykresu profilu LoS).

## [0.3.0] - 2026-11-30
### Dodano i zmieniono
- Dodano **monochromatyczną wersję ciemną** motywu opartą o odwrócenie palety jasnej ze zróżnicowaniem odcieni czerni i grafitu (`#0A0A0A` tło ramy, `#0E0E0E` pola wpuszczone, `#121212` panele, `#181818` elementy pływające, `#242424` obramowania, `#EDEDED` główne akcje) oraz automatyczną synchronizacją podkładu i warstw mapy 2D.
- Dodano segmentowy przełącznik motywu (`Jasny | Ciemny` / `Light | Dark`) w pasku górnym obok przełącznika języka, z zapisem wyboru w pamięci przeglądarki.
- Usunięto ikonę przy nazwie aplikacji w pasku górnym (`TopHeader`).
- Przygotowano modułową konfigurację zestawów czcionek (`lib/config/typography.ts`, `data-font-preset`) łączącą `Plus Jakarta Sans`, `Chakra Petch` oraz `JetBrains Mono` pod przyszłą zmianę fontów w interfejsie.

## [0.2.1] - 2026-11-30
### Zmieniono
- Wdrożono spójny system wizualny oparty o styl „Typeset terminal on white paper” (Refero): jasne tło `#FAFAFA`, powierzchnie `#FFFFFF`, obramowania włosowate `1px` (`#EBEBEB`), zaokrąglenia `6px`, główne akcje w kolorze `#171717` oraz akcenty potwierdzeń/LoS w kolorze Terminal Green (`#297A3A`) z prefiksami `▲` i `✓` w podglądzie pakietów.
- Zastąpiono czcionkę `Chakra Petch` i linie CRT architektoniczną parą `Plus Jakarta Sans` + `JetBrains Mono` (`tabular-nums`) oraz ustawiono domyślnie jasny podkład mapy 2D z zachowaniem przełącznika `OSM` / `Ciemna` i niezależnych modułów panelowych (`PanelFrame`, `panelRegistry`).

## [0.2.0] - 2026-11-30
### Zmieniono
- Przeniesiono stylistykę terminalową HUD (`Chakra Petch` + `JetBrains Mono`, ostre narożniki `2px`, kanciaste suwaki, subtelne linie CRT) przy zachowaniu dotychczasowej ciemnej palety kolorów.
- Przekształcono widoczne panele (`Widoczność`, `Obiekty`, `Meldunki`, `Kolejka i Dane`, `Profil terenu LoS`) w samodzielne, niezależne od pozycji moduły z własną ramką `PanelFrame` i rejestrem slotów.

## [0.1.2] - 2026-11-30
### Zmieniono
- Wydzielono nazwę aplikacji do centralnej konfiguracji i słowników i18n (`Horizon SAMS` dla `en`, `Horyzont` dla `pl`) bez hardkodowania w komponentach.
- Ujednolicono identyfikatory kodu wyłącznie na język angielski z prefiksem `horizon` tylko tam, gdzie wymagana jest przestrzeń nazw aplikacji.

## [0.1.1] - 2026-11-30
### Poprawiono
- Jawna konfiguracja ścieżki Web Workera MapLibre GL JS (`/maplibre-gl-worker.mjs`) eliminująca błąd ładowania workera w Next.js.

## [0.1.0] - 2026-11-30
### Dodano
- **Mapa 2D (MapLibre GL JS)**: Podkład OpenStreetMap z pamięcią podręczną kafelków w przeglądarce (Cache API), odczytem współrzędnych i wysokości terenu pod kursorem oraz warstwą nakładek taktycznych.
- **Dostawca wysokości (Terrarium DEM + fallback)**: Dekodowanie kafelków wysokościowych AWS Terrarium RGB do metrów n.p.m., cache sesji i Cache API oraz deterministyczny fallback syntetyczny w pełnym trybie offline bez wcześniejszego cache.
- **Moduł widoczności (`lib/visibility`)**: Wydzielony, bezstanowy silnik analizy Line-of-Sight (LoS) i Viewshed (sektor lub 360°) uwzględniający wzrost obserwatora, korektę pozycji/masztu, wysokość celu, budżet obliczeń oraz wykres profilu wysokościowego 2D.
- **Obiekty i Meldunki (~30 użytkowników)**: Zarządzanie punktami obserwacyjnymi, punktami orientacyjnymi, przekaźnikami i zagrożeniami (CRUD + notatki Markdown), lista 30 operatorów i strumień meldunków powiązanych z mapą.
- **Tryb Offgrid, Kolejka Outbox i Kanały Komunikacji**: Symulacja łączności z lokalnym hubem, kolejka zmian w pamięci przeglądarki (IndexedDB / localStorage), zwarte pakiety JSON pod LoRa/VHF z pomiarem bajtów oraz interfejs `MessageTransportPort` gotowy pod własną metodę Hub WS/HTTP, mostek Signal (`signal-cli`) lub komunikator self-hosted (Matrix/MQTT/XMPP).
- **Formaty JSON i Markdown (`.md`)**: Eksport i import pełnego stanu JSON oraz generowanie i podgląd raportów sytuacyjnych i kart punktów w `.md`.
- **Internacjonalizacja (i18n)**: Słowniki `pl` (domyślny) i `en` z przełącznikiem w nagłówku.

## [0.0.0] - 2026-11-30
### Baza startowa
- Inicjalizacja szkieletu projektu Next.js + TypeScript + Tailwind CSS i zdefiniowanie założeń systemu wymiany informacji przestrzennej.
