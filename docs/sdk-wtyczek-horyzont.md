# Dokumentacja SDK Wtyczek Horyzont / Horizon Plugin SDK

Niniejszy dokument stanowi specyfikację techniczną zestawu narzędzi dla programistów (**SDK**) oraz sztucznej inteligencji (agentów programistycznych), przeznaczonego do tworzenia niezależnych, zewnętrznych wtyczek dla systemu świadomości sytuacyjnej Horyzont / Horizon.

---

## 1. Architektura i Zasada Działania

Wtyczki zewnętrzne w systemie Horyzont opierają się na konwencji **Hot-Plug / Runtime Loading**:
1. Wtyczka jest osobnym projektem React + TypeScript.
2. Kompilowana jest do pojedynczego pliku w formacie ES Module (`.js`).
3. Ładowana jest dynamicznie przez aplikację główną na podstawie pliku konfiguracyjnego `plugins.json`.
4. Rejestruje się w rdzeniu za pomocą centralnego rejestru wtyczek (`pluginRegistry`).

---

## 2. Kontrakt Wtyczki (`HorizonPlugin`)

Każda wtyczka musi eksportować obiekt implementujący interfejs `HorizonPlugin`:

```ts
import type { ComponentType } from 'react';
import type { AppModuleId } from '@/lib/store/appStore';
import type { WorkspaceSlotId } from '@/components/panels/panelRegistry';

export interface HorizonPlugin {
  readonly id: AppModuleId;          // Unikalny identyfikator modułu (np. 'myCustomPlugin')
  readonly name: string;             // Nazwa techniczna wtyczki
  readonly version: string;          // Wersja wtyczki (np. '1.0.0')
  
  panelId?: string;                  // Opcjonalny identyfikator panelu bocznego
  slot?: WorkspaceSlotId;            // Gniazdo na pasku narzędzi
  order?: number;                    // Kolejność sortowania
  titleI18nKey?: string;             // Klucz tłumaczenia etykiety
  
  PanelComponent?: ComponentType;    // Główny komponent panelu bocznego
  MapOverlayComponent?: ComponentType<{
    map: any;                        // Instancja mapy MapLibre GL
    mapLoaded: boolean;
    basemapMode: 'osm' | 'dark';
    suppressInteractions?: boolean;
    isOffgrid?: boolean;
  }>;                                // Komponent warstwy mapowej
  BottomTrayComponent?: ComponentType;
  HeaderControlComponent?: ComponentType<{
    variant: 'header' | 'mobileMenu';
    onAction?: () => void;
  }>;                                // Kontrolka w nagłówku / menu mobilnym SYS
  
  init?: () => void;                 // Wywoływane przy załadowaniu wtyczki
  destroy?: () => void;              // Wywoływane przy wyłączeniu wtyczki
}
```

---

## 3. Zasady Stylowania (Design System)

Wtyczki **nie mogą** ładować własnych arkuszy CSS z kolorami ani czcionkami. Muszą w 100% korzystać z globalnego systemu zmiennych CSS aplikacji:
- **Tła i powierzchnie**: `var(--canvas-bg)`, `var(--surface-primary)`, `var(--surface-elevated)`, `var(--surface-inset)`
- **Obramowania**: `var(--border-subtle)`, `var(--border-hover)`, `var(--border-strong)`
- **Tekst**: `var(--text-primary)`, `var(--text-secondary)`, `var(--text-muted)`
- **Akcenty i statusy**: `var(--accent-primary)`, `var(--status-clear)`, `var(--status-warning)`, `var(--status-blocked)`
- **Ikony**: Wyłącznie z biblioteki `lucide-react`.
- **Interakcja mobilna**: Przyciski dotykowe o minimalnych wymiarach `44×44 px` na urządzeniach mobilnych.

---

## 4. Jak pracować z Agentem Programowania (Prompt Engineering dla Wtyczek)

Chcąc stworzyć nową wtyczkę przy pomocy AI (np. w Google AI Studio, Cursor lub Claude), możesz posłużyć się poniższym wzorcem promptu:

### Gotowy szablon promptu dla Agenta:
> „Jesteś programistą rozwijającym wtyczki do systemu Horyzont (React + TypeScript + Tailwind CSS). Napisz dla mnie nową wtyczkę [NAZWA_WTYCZKI], która spełnia następujące wymagania:
> 1. Implementuje interfejs `HorizonPlugin` z `id: '[twoje_id]'`.
> 2. Posiada panel boczny (`PanelComponent`) oraz opcjonalną warstwę na mapie (`MapOverlayComponent`).
> 3. Korzysta wyłącznie ze zmiennych CSS aplikacji (`var(--canvas-bg)`, `var(--text-primary)`, itp.) oraz ikon z `lucide-react`.
> 4. Do zarządzania stanem używa lokalnego stanu React lub pobiera pozycję/kursory ze wspólnego store (jeśli potrzebne).
> 5. Kod ma być w pełni samowystarczalny w jednym katalogu `modules/[twoje_id]/`.”
