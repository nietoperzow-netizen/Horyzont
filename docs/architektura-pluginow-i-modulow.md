# Dokumentacja Architektury Modułów i Pluginów — Horyzont / Horizon

Niniejszy dokument opisuje strukturę katalogów oraz koncepcję rozszerzeń opartą na wtyczkach (pluginach) w modularnej aplikacji webowej Horyzont / Horizon.

---

## 1. Przegląd struktury katalogów po refaktoryzacji

Po zakończeniu etapów refaktoryzacji modularnej, projekt posiada czytelny podział na warstwy rdzenia, stanów, usług synchronizacji oraz izolowanych podsystemów funkcjonalnych:

- `/app/` — Główny router Next.js 15 (App Router), `layout.tsx`, `globals.css` oraz punkty wejścia API (w tym `/app/api/traccar-webhook/[uniqueId]/route.ts` dla webhooka Traccar).
- `/components/` — Wspólne komponenty interfejsu użytkownika (`ActivityRail`, `WorkspaceShell`, okna modalne, palety) niezwiązane z logiką konkretnego modułu biznesowego.
- `/lib/` — Usługi rdzenne, stan globalny oraz logika pomocnicza:
  - `/lib/store/appStore.ts` — Lekki centralny stan aplikacji (tryby operacji, tożsamość, aktywna warstwa).
  - `/lib/sync/` — Ujednolicona fasada `syncService` (IndexedDB, folder lokalny, ZIP, Google Drive).
  - `/lib/plugins/pluginRegistry.ts` — Centralny rejestr i kontrakt wtyczek (`HorizonPlugin`).
  - `/lib/telemetry/traccarCache.ts` — Uniwersalny parser telemetrii Traccar (obsługa stringów numerycznych, JSON w `attrs`, epoch ms w `time`).
  - `/lib/config/`, `/lib/crypto/`, `/lib/i18n/`, `/lib/map/`, `/lib/symbols/` — Konfiguracje, kryptografia, i18n, geodezja i biblioteka symboli.
- `/modules/` — Samowystarczalne katalogi domenowe:
  - `/modules/drawing/` — Moduł rysowania wektorowego i edycji obiektów z `useDrawingStore`.
  - `/modules/layers/` — Menedżer warstw i drzewo outlinera z `useLayersStore`.
  - `/modules/weather/`, `/modules/visibility/`, `/modules/los/` — Ulotne moduły obliczeniowo-warstwowe (pogoda, viewshed, linia widzenia) komunikujące się przez zdarzenia.
  - `/modules/chat/` — Samodzielny plugin czatu taktycznego.
  - `/modules/gpsServer/` — Samodzielny plugin integracji z serwerem GPS / telemetrii (Traccar / REST / OMA).

---

## 2. Moduły a Pluginy — Różnice koncepcyjne

1. **Moduły (`src/modules/*`)**:
   Organizacja kodu źródłowego w zamknięte katalogi domenowe. Pozwala na niezależną pracę nad logiką wybranego obszaru (np. rysowanie, warstwy, pogoda) bez rozpraszania się kodem reszty aplikacji.

2. **Pluginy (`lib/plugins/pluginRegistry.ts`)**:
   Rozszerzenie koncepcji modułu o **kontrakt cyklu życia (`HorizonPlugin`)**. Plugin posiada własne definicje metadanych (`id`, `name`, `version`), opcjonalny identyfikator panelu bocznego (`panelId`), inicjalizację (`init()`), czyszczenie (`destroy()`) oraz komponenty interfejsu (`PanelComponent`, `MapOverlayComponent`).
   - Rdzeń aplikacji (`WorkspaceShell`, `ActivityRail`) nie wie statycznie, jakie pluginy zostaną załadowane — pyta o nie w czasie rzeczywistym przez `pluginRegistry`.
   - Umożliwia to całkowite wyłączenie, podmianę lub niezależny rozwój wybranych podsystemów (np. czatu lub telemetrii) bez modyfikacji kodu powłoki głównej.

---

## 3. Szczegółowy opis aktywnych pluginów

W systemie zarejestrowane są obecnie dwa w pełni odizolowane pluginy:

### A. Plugin Czatu Taktycznego (`modules/chat/`)
- **Cel**: Zapewnienie niezależnego kanału komunikacji tekstowej i wymiany meldunków między operatorem a zespołami w terenie.
- **Architektura**:
  - `chatStore.ts` — Magazyn Zustand utrzymujący listę kanałów taktycznych (np. `#ogólny`, `#sztab`, `#zwiad`), wiadomości, autorefreshe i bufor nadawania.
  - `ChatPanel.tsx` — Interfejs boczny (rejestrujący się w lewym pasku aktywności jako panel `chat`), oferujący przełączanie kanałów, pole wprowadzania wiadomości oraz przycisk „Dołącz współrzędne GPS” (pozwalający jednym kliknięciem przypisać aktualną pozycję kursora lub zaznaczonego obiektu do wiadomości).
  - `index.ts` — Rejestracja w `pluginRegistry.register(chatPlugin)` z zachowaniem pełnej izolacji od reszty modułów rysowania i mapy.

### B. Plugin Serwera GPS / Telemetrii (`modules/gpsServer/` + `/app/api/traccar-webhook/`)
- **Cel**: Uniwersalna integracja z zewnętrznym serwerem śledzenia GPS/telemetrii (np. Traccar Forwarder, OMA, własne API REST) na mapie operacyjnej.
- **Architektura**:
  - `/app/api/traccar-webhook/[uniqueId]/route.ts` — Server-side endpoint obsługujący zapytania webhook z Traccara z weryfikacją sufiksu `_Horyzont_Track`.
  - `/lib/telemetry/traccarCache.ts` — Parser telemetrii dopasowany do logów Vercel (konwersja typów string do number, parsowanie JSON w `attrs`, epoch ms w `time`).
  - `gpsServerStore.ts` — Stan zarządzający konfiguracją serwera, interwałem odpytywania, stanem połączenia oraz listą pozycji urządzeń i floty.
  - `GpsServerPanel.tsx` — Panel boczny z adresem webhooka, konfiguracją interwału pollingu oraz podglądem aktywnych trackerów.
  - `GpsServerMapLayer.tsx` — Niezależna warstwa nakładki mapowej (`MapOverlayComponent`), renderująca pozycje obiektów GPS bezpośrednio na silniku MapLibre GL JS.
  - `index.ts` — Rejestracja w `pluginRegistry.register(gpsServerPlugin)`.

### C. Plugin Lokalizacji Urządzenia (`modules/deviceLocation/`)
- **Cel**: Pobieranie aktualnej pozycji GNSS/GPS urządzenia (w tym offline w telefonie / PWA) i stałe przypisywanie jej do rzeczywistego kursora Obserwatora przy zachowaniu niezależnego trybu Wirtualnego Obserwatora dla Viewshed/LoS.
- **Architektura**:
  - `deviceLocationStore.ts` — Stan sygnału (`off | connecting | good | weak | error`), dokładności oraz preferencji `enabled` w `localStorage`.
  - `DeviceLocationControl.tsx` — Przycisk statusowy `GPS` wstrzykiwany przez gniazdo `HeaderControlComponent` w `TopHeader` (desktop) oraz `MobileSystemActionsPanel` (`SYS` na mobile).
  - `DeviceLocationMapLayer.tsx` — Zarządza `navigator.geolocation.watchPosition`, renderuje okrąg dokładności na mapie i synchronizuje punkt Obserwatora.
  - Pełny opis znajduje się w osobnym dokumencie: `docs/modul-lokalizacji-urzadzenia-gps.md`.

---

## 4. Podsumowanie
Dzięki architekturze wtyczkowej `pluginRegistry` oraz izolacji w folderze `modules/`, aplikacja Horyzont / Horizon łączy stabilność rdzenia mapowo-geodezyjnego z pełną elastycznością dołączania zaawansowanych protokołów zewnętrznych (serwery GPS, lokalizacja urządzenia, czat, mosty radiowe) jako niezależnych paczek kodu.
