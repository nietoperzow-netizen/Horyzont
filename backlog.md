# Backlog rozwoju — Horyzont / Horizon

## Priorytet bieżący (przed rozbudową kreatorów)
1. **Synchronizacja zewnętrzna i foto-rekonesans (Faza B):**
   - Logowanie Google OAuth (`drive.file`) + Google Picker po stronie przeglądarki (działanie na Vercel.app i lokalnie).
   - Synchronizacja dwukierunkowa warstw `.geojson` zgodnie z regułami własności i zespołów z `operation.json` (`upload` wyłącznie własnych warstw zespołu, `download` dla `_hq` i pozostałych zespołów).
   - Załączniki zdjęć z rekonesansu w podkatalogach `media/` wraz z odczytem geolokalizacji i kierunku obiektywu z EXIF / kompasu oraz znacznikami na mapie.
2. **Mapy, teren i przeszkody (GIS `readonly`):**
   - Dopracowanie działania map i warstw terenowych (NMT / NMPT, przeszkody: budynki i lasy, tryb offline).

---

## Backlog odroczony (po pełnym uruchomieniu synchronizacji i map)
1. **Wczytywanie całego repozytorium misji w `operation.json`:**
   - Rozważenie umieszczenia informacji o repozytorium całej misji w manifeście `operation.json` (np. URL repozytorium Git, gałąź, endpoint ZIP lub ID folderu Google Drive), co umożliwiłoby aplikacji automatyczne pobranie, rozpakowanie i zainicjowanie pełnej struktury przestrzennej i konfiguracyjnej misji.
2. **Uproszczony graficzny edytor / schemat budowania zespołów i ich zależności (HQ):**
   - **Warunek startu:** realizacja **dopiero po tym, jak synchronizacja oraz mapy będą w pełni działać**.
   - Wizualny, prosty edytor blokowy / schemat drzewa zależności dla sztabu (zamiast formularza tekstowego), pozwalający intuicyjnie dodawać zespoły, łączyć relacje podległości (`parentTeamId`), przypisywać wzorce nazewnictwa oraz eksportować gotową strukturę nowej operacji do `operation.json`.
3. **Biblioteka symboli taktycznych i służbowych:**
   - Centralny słownik `symbols.json` oraz zapis lekkiego `symbolId` przy obiektach w `.geojson` (docelowo rozwój w stronę symboliki typu `map.army` / NATO APP-6).
4. **Odtwarzanie osi czasu operacji (AAR):**
   - Suwak czasu odtwarzający historię zmian położenia i aktywności obiektów na podstawie `createdAt`, `movedAt[]`, `deactivatedAt[]` oraz `lifecycleLog`.
5. **Trasy i profile ruchu (`LineString`):**
   - Rysowanie tras marszu/przejazdu z obliczaniem dystansu 2D/3D, przewyższeń i szacowanego czasu przejścia na podstawie NMT.
6. **Centralna baza użytkowników i podpisy WebCrypto:**
   - Pobieranie przydzielonej tożsamości po zalogowaniu oraz kryptograficzne podpisywanie warstw kluczami w przeglądarce.
