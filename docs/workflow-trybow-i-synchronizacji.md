# Przewodnik workflow: Tryby pracy (HQ / Teren), Google Drive i synchronizacja

Ten dokument opisuje pełny przepływ pracy dla operatorów sztabowych (**HQ**) oraz zespołów terenowych (**Teren**) korzystających z synchronizacji przez Google Drive, prywatnego rejestru zespołów (`roster.json`) oraz automatycznej wymiany warstw `.geojson`.

---

## 1. Dwa tryby pracy od startu aplikacji

Przy pierwszym uruchomieniu (lub po kliknięciu przełącznika trybu w górnym pasku nagłówka) użytkownik wybiera jeden z dwóch trybów pracy:

### A. „Utwórz nową operację” (Tryb HQ — `hq_create`)
Przeznaczony dla sztabu lub osoby przygotowującej scenariusz, mapę bazową i strukturę zespołów:
- Pozwala nadać nazwę i identyfikator nowej operacji (na czystej mapie lub na bazie istniejącego szablonu).
- Umożliwia zarządzanie manifestem `operation.json` (zespoły `opTeams`, podległość, kategorie warstw `layerCats`), warstwami sztabowymi `_hq/` oraz prywatną listą przypisań `roster.json`.
- **Zakres zapisu (Push):** wysyłane jest całe środowisko `.horizon/` — konfiguracja globalna (`horizon.config.json`, `sync-targets.json`), katalog `gis/` oraz pełny katalog operacji (`operations/<opId>/`).

### B. „Dołącz do operacji” (Tryb terenowy — `field_join`)
Przeznaczony dla operatorów i zespołów pracujących na smartfonach, tabletach lub laptopach w terenie:
- Pobiera **wyłącznie** folder jednej wybranej operacji (`operation.json`, opcjonalnie `roster.json` oraz warstwy `layers/**/*.geojson`) — bez nadpisywania lokalnej konfiguracji innych operacji z dysku.
- Chroni pliki globalne oraz pracę sztabu i innych zespołów przed przypadkową zmianą.
- **Zakres zapisu (Push):** aplikacja filtruje wysyłkę wyłącznie do plików `.geojson`, których autorem jest zalogowany operator (`author.uid === userId`) i które nie mają flagi `immutable`.

---

## 2. Struktura katalogów na Google Drive

Aplikacja nigdy nie rozrzuca luźnych folderów bezpośrednio w katalogu głównym Google Drive, jeśli wskażesz własny folder docelowy (przez **Google Picker** lub wklejenie linku/ID folderu):

```text
<Wybrany folder na Google Drive>/
└── .horizon/
    ├── horizon.config.json
    ├── horizon.config.schema.json
    ├── sync-targets.json
    ├── gis/
    │   └── terrain-tiles-manifest.json
    └── operations/
        └── <operationId>/                 (np. Beskid-Sadecki)
            ├── operation.json             (manifest misji, zespoły opTeams, kategorie)
            ├── roster.json                (opcjonalny: wyłącznie hashe SHA-256 e-maili -> opTeamId)
            ├── layers/
            │   ├── _hq/                   (założenia sztabu — readonly / immutable)
            │   ├── zwiad/
            │   │   └── Tomek_Eagle-01_obserwacja.geojson
            │   └── wsparcie/
            │       └── Piotr_Alpha-02_trasa.geojson
            ├── media/
            │   ├── _hq/
            │   ├── zwiad/
            │   └── wsparcie/
            └── notes/
                └── operational-summary.md
```

**Inteligentne wykrywanie katalogu `.horizon`:**
- Jeśli wskazany folder **nie zawiera** jeszcze podkatalogu `.horizon`, tryb HQ utworzy całe drzewo od zera.
- Jeśli wskazany folder **już zawiera** `.horizon` (albo sam jest folderem `.horizon`), aplikacja wchodzi do niego i zapisuje wyłącznie podkatalog `operations/<operationId>/` bez tworzenia duplikatów.

---

## 3. Odkrywanie operacji przy dołączaniu (`Dołącz do operacji`)

Operator dołączający w terenie może wskazać operację na dwa sposoby:
1. **Przez folder `.horizon` (lub folder nadrzędny):** po wybraniu folderu w Pickerze lub wklejeniu linku aplikacja skanuje podfolder `operations/` i wyświetla listę dostępnych misji wraz z nazwą i datą modyfikacji z `operation.json`.
2. **Przez bezpośredni link/ID konkretnej operacji:** jeśli sztab udostępnił pojedynczy podfolder misji (np. `.../Beskid-Sadecki`), parser wykrywa bezpośrednio `operation.json` / `layers/` i ładuje tę konkretną operację bez wymagania dostępu do nadrzędnego `.horizon`.

---

## 4. Prywatne przypisanie zespołu (`roster.json`) i blokada tożsamości

### Ochrona prywatności adresów e-mail
- Lista predefiniowanych przypisań użytkowników jest zapisywana w **osobnym pliku** `operations/<opId>/roster.json` — nigdy w `operation.json` i nigdy jawnym tekstem.
- Gdy sztab (HQ) w oknie **Struktura HQ** wpisze adres e-mail operatora i wybierze jego zespół `opTeamId`, aplikacja **natychmiast** wylicza skrót kryptograficzny **SHA-256** (`email.trim().toLowerCase()`), zapisuje wyłącznie `{ emailHash, opTeamId, callsignHint? }` i natychmiast czyści pole e-maila.
- Żaden inny użytkownik ani sama aplikacja w terenie nie może odczytać cudzych adresów e-mail z `roster.json`.
- Po stronie operatora dołączającego po zalogowaniu Google OAuth aplikacja wylicza SHA-256 z jego własnego adresu e-mail i porównuje go lokalnie z `roster.json`. Jeśli hash pasuje, zespół przypisuje się automatycznie — w przeciwnym razie operator wybiera zespół ręcznie z listy `opTeams`.

### Jednorazowa blokada `User ID` oraz `Callsign`
- Nazwa pliku warstwy tworzona jest deterministycznie według stałego schematu:
  `{userName}_{userId}_{layerCat}.geojson`
- Operator może ustalić lub poprawić swoje `User ID` oraz `Callsign` (nazwę wyświetlaną) **wyłącznie przed utworzeniem pierwszej warstwy lub przed pierwszą edycją istniejącej warstwy** w bieżącej operacji.
- Z chwilą utworzenia pierwszej własnej warstwy albo zatwierdzenia pierwszej edycji (`Zatwierdź edycję`) tożsamość zostaje **zablokowana dla tej operacji** (`identityLocked`), aby nazwy plików i sygnatury `author.uid` pozostały spójne w zespole.

---

## 5. Zasady bezpiecznej synchronizacji dwukierunkowej i automatyzacja

Każde uruchomienie synchronizacji (przycisk w oknie synchronizacji, kliknięcie wskaźnika statusu nad mapą lub cykl automatyczny) wykonuje kolejno dwa kroki:

1. **Pull (Pobieranie zmian z Dysku Google):**
   - Pobierane są aktualizacje `operation.json`, opcjonalnego `roster.json` oraz plików `.geojson` z `layers/`.
   - Warstwy sztabowe `_hq/` oraz warstwy innych operatorów są aktualizowane do najnowszej wersji ze zdalnego Dysku.
   - **Ochrona lokalnej pracy offgrid:** jeśli operator ma otwartą roboczą sesję edycji wybranej warstwy (`editingLayerId`) lub niezsynchronizowane zmiany lokalne (`contentHash !== lastSyncedHash`), zdalna kopia **nie nadpisze** jego własnej warstwy.
2. **Push (Wysyłanie zmian na Dysk Google):**
   - W trybie **HQ (`hq_create`)**: wysyłane jest pełne drzewo `.horizon/`.
   - W trybie **Teren (`field_join`)**: wysyłane są **wyłącznie** własne, edytowalne warstwy operatora (`author.uid === operatorIdentity.uid` i `!immutable`).

### Tryby wyzwalania synchronizacji
W oknie **Magazyn i synchronizacja** (w ustawieniach Google Drive) można dodatkowo włączyć:
- **Natychmiastowa synchronizacja po zatwierdzeniu zmian:** zaraz po kliknięciu **Zatwierdź edycję** zmodyfikowany plik `.geojson` jest automatycznie wysyłany na Google Drive (o ile aktywny jest tryb online i połączenie z Dyskiem).
- **Synchronizacja okresowa:** cykliczne pobieranie i wysyłanie zmian w tle według wybranego interwału: **Ręcznie**, **co 1 min**, **co 5 min** lub **co 10 min**.
