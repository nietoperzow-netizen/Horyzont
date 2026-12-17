# Powłoka Mobilna i Słownik Nazewnictwa UI — Horyzont / Horizon

Niniejszy dokument opisuje niezależność warstwy interfejsu mobilnego względem widoku desktopowego (sztabowego) oraz wprowadza **ujednolicone nazewnictwo** elementów mobilnego UI, aby dalsza rozbudowa i korekty przebiegały jednoznacznie.

---

## 1. Słownik ujednoliconego nazewnictwa

Aby uniknąć nieporozumień pomiędzy pojęciami „widok”, „komponent” i „moduł”, w projekcie przyjmujemy poniższe terminy:

| Termin roboczy | Nazwa techniczna w kodzie | Rola w aplikacji |
| :--- | :--- | :--- |
| **Powłoka mobilna** *(lub Tryb mobilny)* | `isMobileShell` (`useShellMode` → `'mobile'`, katalog `components/mobile/`) | Cały wariant interfejsu przeznaczony dla smartfonów i małych tabletów z obsługą dotykową. Zastępuje układ desktopowy przy zachowaniu tej samej mapy i logiki. |
| **Powłoka desktopowa** *(lub Tryb sztabowy)* | `!isMobileShell` (`useShellMode` → `'desktop'`) | Standardowy układ z górnym paskiem `TopHeader`, lewym `ActivityRail` i pływającymi oknami paneli. |
| **Lewy pasek mobilny** | `MobileLeftRail` (`components/mobile/MobileLeftRail.tsx`) | Pionowy pasek o szerokości `54 px` po lewej stronie ekranu. Zawiera kotwicę `H`, konfigurowalne sloty `S01..S10`, przycisk `SYS` oraz `OPT`. |
| **Menu systemowe (`SYS`)** | `MobileSystemActionsPanel` (`components/mobile/MobileSystemActionsPanel.tsx`) | Panel przejmujący na mobile funkcje górnego paska desktopowego (`TopHeader`): przełącznik `GPS`, motyw jasny/ciemny, język, instalacja PWA, tryb operacji, eksport i synchronizację. |
| **Szuflada mobilna** *(lewa / prawa)* | `MobileSideDrawerHost` (`components/mobile/MobileSideDrawerHost.tsx`) | Kontener nakładkowy wysuwany z lewej (`mobile_left_drawer`) lub prawej (`mobile_right_drawer`) krawędzi ekranu. Pilnuje zasady jednej otwartej szuflady naraz i zamyka się gestem *swipe* lub przyciskiem strzałki. |
| **Uchwyt prawej krawędzi** | `MobileRightEdgeTrigger` (`components/mobile/MobileRightEdgeTrigger.tsx`) | Strefa przy prawej krawędzi mapy do szybkiego otwarcia prawej szuflady jednym pociągnięciem kciuka lub dotknięciem. |
| **Mobilne menu pierścieniowe** | `MobileRadialContextMenu` (`components/mobile/MobileRadialContextMenu.tsx`) | Dwupoziomowe dotykowe menu kontekstowe nad mapą (pierścień 1: `W1`, pierścień 2: `W2`, warianty: koła, wycinki koła, sześciokąty). |
| **Panele merytoryczne** *(zawartość)* | Moduły w `modules/*` oraz komponenty w `components/*` | Właściwe narzędzia (np. Warstwy, POI, Siatka MGRS, Rysowanie, Widoczność / Viewshed, Profil LoS, Symbole, Przestrzeń robocza, Czat, Serwer GPS). |
| **Panele pływające** | `LayerManagerModule`, `PoiFloatingPanel`, `GridPanel`, `DrawingToolbar`, `LosTray` | Panele unoszące się nad mapą niezależnie od szuflady bocznej; część z nich przyjmuje już parametr `mobileMode={isMobileShell}`. |

---

## 2. Samodzielność Powłoki Mobilnej względem Desktopu

Powłoka mobilna jest odizolowana na poziomie architektury renderowania w `components/WorkspaceShell.tsx` oraz katalogu `components/mobile/`:

1. **Przełączanie trybu (`hooks/use-mobile.ts`, `OptionsModal`)**:
   - Użytkownik może wybrać w **Opcje → Interfejs** tryb `Auto` / `Desktop` / `Mobile`.
   - Flaga `isMobileShell` steruje tym, czy renderowane są komponenty z `components/mobile/`, czy klasyczny układ desktopowy (`TopHeader` + `ActivityRail` + boczny `Drawer`).
2. **Wspólna logika, osobna prezentacja**:
   - Magazyny stanu (Zustand w `lib/store/` i `modules/*`), obliczenia (LoS, Viewshed, MGRS, DEM), synchronizacja (IndexedDB / FS / ZIP / Drive) oraz warstwa mapy MapLibre są **wspólne** dla obu powłok.
   - Dzięki temu **każda zmiana układu, stylu lub sposobu otwierania panelu po stronie `isMobileShell` / `components/mobile/` nie wpływa w żaden sposób na wersję desktopową**.

---

## 3. Aktualne tryby powłoki i progi rozdzielczości (`hooks/use-mobile.ts`)

W aplikacji działają obecnie **dwa aktywne tryby powłoki** (`ActiveShellMode = 'desktop' | 'mobile'`), wybierane ręcznie lub automatycznie w **Opcje → Interfejs** (`Auto` / `Desktop` / `Mobile`):

| Tryb powłoki | Kiedy włącza się w trybie `Auto` | Urządzenia docelowe |
| :--- | :--- | :--- |
| **`mobile`** *(Powłoka mobilna)* | 1. **Pion / wąski ekran:** szerokość `< 768 px`<br>2. **Poziomy ekran dotykowy:** `pointer: coarse` przy wysokości `≤ 560 px` i szerokości `≤ 1024 px`<br>3. **Poziomy kompaktowy ekran:** wysokość `≤ 500 px` i szerokość `≤ 960 px` | Smartfony w pionie i poziomie (np. ~806×360 px) oraz kompaktowe tablety ~8–9" w poziomie w trybie pełnoekranowym/PWA (np. ~893×533 px). |
| **`desktop`** *(Powłoka desktopowa)* | Wszystkie pozostałe rozdzielczości (powyżej progów powyżej, np. `> 1024 px` szerokości lub `> 560 px` wysokości w poziomie) | Monitory sztabowe, laptopy oraz większe tablety (np. 10–12"), na których mieści się pełny układ desktopowy. |

> **Gwarancja bazowej wersji desktopowej:** Wszystkie funkcje biznesowe, obliczenia i dane pochodzą ze wspólnych modułów i magazynów stanu (`modules/*`, `lib/store/`). Modyfikacja Powłoki mobilnej (`isMobileShell` i `components/mobile/*`) może dowolnie zmieniać układ, pozycję i sposób prezentacji paneli na telefonach/kompaktowych tabletach **bez żadnego wpływu na układ i działanie Powłoki desktopowej**.

---

## 4. Jak można przedefiniować wyświetlanie paneli wyłącznie w Powłoce Mobilnej

Sposób prezentacji poszczególnych paneli w trybie mobilnym można modyfikować niezależnie na trzech poziomach:

### Poziom 1: Konfiguracja slotów i stron (`components/mobile/mobileShellConfig.ts`)
- Tabela `MOBILE_RAIL_SLOTS` definiuje listę przycisków `S01..S10` na lewym pasku mobilnym.
- Bez ingerencji w desktop można w niej zmienić:
  - kolejność przycisków na pasku,
  - przypisanie panelu do lewej albo prawej szuflady (`side: 'left' | 'right'`),
  - typ akcji (czy dany przycisk otwiera szufladę, czy przełącza panel pływający nad mapą).

### Poziom 2: Sposób i geometria wyświetlania kontenera (`MobileSideDrawerHost` i powłoka w `WorkspaceShell`)
- Obecnie `MobileSideDrawerHost` otwiera każdy `panelId` w takiej samej szufladzie bocznej (`w-[min(340px,78vw)]` od góry do dołu ekranu).
- Nic nie stoi na przeszkodzie, aby w warstwie mobilnej zdefiniować **reguły prezentacji zależne od `panelId`** (np. mapa konfiguracji per panel):
  - **Szuflada boczna** (lewa lub prawa, węższa albo szersza),
  - **Dolny arkusz (*bottom sheet*)** wysuwany znad dolnej krawędzi ekranu (np. dla szybkich kontrolek lub wyników LoS),
  - **Kompaktowa karta nakładkowa** (niezasłaniająca środka mapy),
  - **Widok pełnoekranowy** dla złożonych list lub formularzy.
- Dotyczy to również **paneli pływających** (Warstwy, POI, Siatka, Rysowanie, Profil LoS): w gałęzi `isMobileShell` można je pozostawić jako lekkie karty nad mapą albo wpiąć w szufladę / dolny arkusz wyłącznie w trybie mobilnym.

### Poziom 3: Wariant wewnętrzny panelu (`mobileMode` / wariant układu)
- Jeśli sam środek panelu wymaga innej ergonomii na ekranie telefonu (np. większe przyciski ≥ 44×44 px, jedna kolumna zamiast dwóch, zwijane sekcje, mniej etykiet tekstowych), można przekazać do niego opcjonalny parametr trybu mobilnego (tak jak robi to już `MapViewport` przez `mobileMode={isMobileShell}`), zachowując dotychczasowy układ na desktopie.

---

## 5. Ściąga do zgłaszania zmian w Powłoce Mobilnej

Podczas kolejnych prac nad interfejsem mobilnym najprościej odwoływać się bezpośrednio do poniższych nazw:

- **„Zmień lewy pasek mobilny”** → kolejność, ikony lub widoczność slotów `S01..S10` w `MobileLeftRail` / `mobileShellConfig.ts`.
- **„Zmień menu systemowe `SYS`”** → akcje i przyciski wewnątrz `MobileSystemActionsPanel`.
- **„Zmień sposób wyświetlania panelu X na mobile”** → zmiana kontenera dla konkretnego panelu (np. szuflada boczna vs dolny arkusz vs kompaktowa karta) wyłącznie w Powłoce Mobilnej.
- **„Zmień układ wewnątrz panelu X na mobile”** → dostosowanie ułożenia kontrolek w samym panelu pod kciuk, bez ruszania wersji desktopowej.
- **„Zmień menu pierścieniowe”** → kształt, podświetlanie, promienie lub kategorie w `MobileRadialContextMenu`.
