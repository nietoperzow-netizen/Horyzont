# Dziennik zmian — Horyzont / Horizon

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
