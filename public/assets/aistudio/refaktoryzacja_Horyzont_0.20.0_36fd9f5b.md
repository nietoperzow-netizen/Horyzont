# Prompt refaktoryzacyjny – Horyzont

**Cel:** Wzmocnij modularność aplikacji zgodnie z promptem systemowym projektu, wykorzystując istniejące mechanizmy (`components/panels/panelRegistry.ts`, `lib/map/contextMenuTypes.ts`, `lib/adapters/`) i dodając brakujące ogniwa. Pracuj etapami – po każdym etapie aplikacja musi się budować i działać. **Najpierw przedstaw mi plan refaktoryzacji z podziałem na etapy i czekaj na akceptację.** Nie pisz kodu, dopóki nie zatwierdzę planu. Po każdym etapie zgłoś wynik i zaproponuj następny krok – nie przechodź dalej bez mojej zgody.

## Zasady modularności

Każdy element aplikacji to samodzielny moduł w `src/modules/<nazwa>/` z publicznym API (komponent + hook + typy) i ukrytą implementacją. **Zakaz importów między modułami** – komunikacja wyłącznie przez wspólny store lub `CustomEvent`. Dozwolone importy to `core`, `ui` i `lib/` (warstwy współdzielone). Każdy moduł opakowany w `ErrorBoundary` – awaria jednego nie może psuć reszty aplikacji.

Rozróżniaj **moduły stanowe** (mają własne dane, zapis i synchronizację – np. rysowanie, zarządzanie warstwami, planowany czat) od **modułów obliczeniowych/ulotnych** (nic nie zapisują, tylko pobierają kontekst mapy przez zdarzenia i renderują własną warstwę wizualną – np. pogoda, obliczanie line of sight, planowany Traccar). Nie zmuszaj modułów obliczeniowych do tego samego interfejsu co stanowe – wystarczy im wspólny kontrakt „subskrybuj kontekst mapy → renderuj warstwę".

## Menu kontekstowe – kluczowe wymaganie

**Menu kontekstowe mapy ma zawsze wyświetlać akcje wynikające z aktualnie używanego modułu / funkcji aplikacji.** Obecnie `MapContextMenu` przyjmuje gotowe sekcje przez propsy, co wymusza, żeby `MapViewport` znał wszystkie moduły – to trzeba odwrócić.

Utwórz `ui/contextMenuRegistry.ts` na wzór `panelRegistry.ts` z metodami `register(moduleId, actions)`, `unregister(moduleId)`, `setActive(moduleId)` i `getActiveActions()`. Moduły rejestrują swoje akcje przy montowaniu, a `MapViewport` przy otwarciu menu **pyta rejestr** o akcje aktywnego modułu – nie importuje żadnego modułu. `MapContextMenu` pozostaje „głupim" komponentem renderującym to, co dostanie. Aktywny moduł trzymaj w jednym store, nie duplikuj w propsach. Przykład: aktywny moduł rysowania → menu pokazuje akcje rysowania; aktywny czat → „Wyślij tę lokalizację na czat"; aktywny Traccar → akcje lokalizacji Traccar; żaden aktywny → tylko akcje stałe z `core`.

## Współdzielony store

Wprowadź jeden lekki store (np. Zustand) w `lib/store/appStore.ts` z co najmniej: `activeModule`, `setActiveModule`, `objects`, `layers`, `mapContext`. Celem jest eliminacja props-drillingu widocznego w `MapDrawingModule`. Nie migruj wszystkiego naraz – nowe moduły (czat, Traccar) korzystają wyłącznie ze store'a; istniejące komponenty migruj stopniowo, zachowując ich publiczne API tak długo, jak to konieczne.

## Etapy – propozycja

**Etap 0** – inwentarz i plan (bez kodu). Zweryfikuj w kodzie listę modułów i istniejące importy między nimi, przedstaw plan z podziałem na etapy, czekaj na akceptację.

**Etap 1** – dodaj `contextMenuRegistry`, `appStore` i `ErrorBoundary` oraz podłącz rejestr do `MapViewport`. Nie zmieniaj logiki istniejących modułów – aplikacja ma wyglądać i działać identycznie jak przed refaktoryzacją.

**Etap 2** – wydziel moduły obliczeniowe/ulotne (pogoda, line of sight) – najmniej ryzykowne, bo nie zapisują danych.

**Etap 3** – wydziel moduły stanowe (rysowanie, warstwy), migrując ich stan do store'a tylko wtedy, gdy nie wymaga to zmiany publicznego API.

**Etap 4** – warstwa infrastrukturalna (sync, transport) – wydziel `syncService` i `transportService` z jasnym API lub pozostaw w `lib/`, jeśli są współdzielone przez wiele modułów.

**Etap 5** – szkielety modułów planowanych (czat, Traccar) z poprawnie zarejestrowanymi akcjami w `contextMenuRegistry` i subskrypcją zdarzeń mapy, bez pełnej logiki – celem jest sprawdzenie przełączania menu między modułami.

**Etap 6** – dokumentacja kontraktów w `docs/architecture.md` (zdarzenia, formaty danych, mapa zależności), aktualizacja `CHANGELOG.md` i `lib/version.ts`.

## Bezpieczeństwo refaktoryzacji

Nie przepisuj aplikacji naraz – jeden etap, jedna zmiana, jeden commit. Nie zmieniaj publicznego API istniejących komponentów bez uzgodnienia; nowe warstwy dodawaj obok, nie zamiast. Nie usuwaj kodu „przy okazji" – zapisuj TODO i zgłaszaj. Nie wymyślaj nowych kontraktów zdarzeń, jeśli podobny już istnieje. Jeśli etap wymaga złamania zasady modularności – zatrzymaj się i zapytaj. Po każdym etapie uruchom build i testy dostępne w AI Studio; jeśli pojawią się błędy – cofnij zmianę i zaproponuj inne podejście. Zawsze aktualizuj wersję i `CHANGELOG.md` zgodnie z promptem systemowym.