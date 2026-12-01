# Architektura modułowa — Horyzont / Horizon SAMS (v0.1.2)

`Horizon SAMS` (`Horyzont`) jest bazą systemu wymiany informacji i danych przestrzennych dla grupy ~30 użytkowników połączonych z lokalnym serwerem (hubem), zaprojektowaną z wyraźnym oddzieleniem warstwy UI od logiki domenowej i transportu.

## 1. Granice przeglądarki vs lokalny Hub (Raspberry Pi)

Przeglądarka internetowa ze względów bezpieczeństwa:
- **nie zapisuje dowolnie plików** na dysku serwera ani nie uruchamia lokalnej bazy SQLite po stronie klienta,
- **nie otwiera surowych portów szeregowych** bez zgody użytkownika (WebSerial) ani nie łączy się bezpośrednio z natywnym protokołem Signal.

Dlatego w wersji `0.1.0` cała trwałość po stronie klienta działa w **pamięci przeglądarki** (`IndexedDB` / `localStorage` + `Cache API`), natomiast wszystkie operacje sieciowe i dyskowe przechodzą przez jawne interfejsy portów (`lib/ports/`).

## 2. Porty i adaptery

- **`ElevationProvider`** (`lib/elevation/`):
  - `TerrariumElevationProvider`: pobiera kafelki Terrarium PNG (`256x256`), dekoduje wysokość `H = (R * 256 + G + B / 256) - 32768` i buforuje je w pamięci oraz Cache API.
  - `SyntheticElevationProvider`: deterministyczny model awaryjny przy braku sieci i braku cache dla wybranego rejonu.
- **`StateStorePort`** (`lib/ports/storagePort.ts`):
  - `BrowserStorageAdapter`: zapis i odczyt obiektów, meldunków, konfiguracji i kolejki `Outbox` w przeglądarce.
  - *Docelowo (Raspberry Pi)*: adapter REST/HTTP zapisujący pliki `.json` i `.md` na dysku huba oraz rekordy w SQLite.
- **`HubSyncPort`** (`lib/ports/syncPort.ts`):
  - `SimulatedHubAdapter`: wirtualny hub dla ~30 operatorów pozwalający testować przejścia `Online` ↔ `Offgrid` oraz opróżnianie kolejki zmian.
  - *Docelowo (Raspberry Pi)*: synchronizacja deltowa po LAN/Wi-Fi (WebSocket / SSE / REST).
- **`MessageTransportPort`** (`lib/ports/messageTransportPort.ts`):
  - Ujednolica wysyłkę meldunków przez wymienne kanały:
    1. **Własna metoda (`hub_custom`)**: lekki protokół JSON na lokalnym hubie (WebSocket/HTTP).
    2. **Mostek Signal (`signal_bridge`)**: wywołanie serwerowe na hubie (np. kontener `signal-cli-rest-api`) przekazujące meldunki i współrzędne do grupy Signal.
    3. **Komunikator self-hosted (`self_hosted`)**: adapter pod lokalny serwer Matrix (Conduit/Synapse), MQTT lub XMPP w sieci LAN.
- **`RadioTransportPort`** (`lib/ports/radioPort.ts`):
  - `CompactJsonRadioAdapter`: buduje zwarte ramki JSON (`v`, `t`, `id`, `src`, `p`) bez szyfrowania warstwy RF, mierząc rozmiar w bajtach pod kątem progów LoRa (~200 B).

## 3. Moduł widoczności (`lib/visibility/`)

Moduł `visibilityEngine.ts` nie importuje Reacta ani MapLibre GL JS. Przyjmuje wyłącznie abstrakcyjny `ElevationProvider` i parametry geometryczne (`observerHumanHeightM`, `postureOffsetM`, `targetHeightM`, `radiusM`, sektor/azymut), dzięki czemu można go w dowolnym momencie przenieść do `Web Worker` lub uruchamiać po stronie serwera Node.js na Raspberry Pi.
