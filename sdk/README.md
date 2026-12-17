# Horyzont Runtime Plugin SDK Starter (`/sdk/`)

Samodzielna paczka startowa do budowania **zewnętrznych wtyczek runtime** dla aplikacji Horyzont — **bez kompilowania głównej aplikacji** i bez importowania plików z `@/lib/` lub `@/components/`.

## Struktura paczki

- `types/horyzont-sdk.d.ts` — pełny kontrakt TypeScript dla `window.__HORYZONT_SDK__`
- `styles/horyzont-tokens.css` — oficjalne zmienne CSS motywu jasnego i ciemnego Horyzontu
- `src/plugin.tsx` — szablon wtyczki TypeScript / React
- `scripts/build-plugin.mjs` — skrypt `esbuild` budujący pojedynczy plik IIFE `.js` (współdzielący Reacta z hostem Horyzontu)
- `emulator.html` — lekki podgląd-emulator Horyzontu (tryb Jasny/Ciemny, PL/EN, Desktop `left_drawer`/`floating`/`bottom_tray` oraz Mobile `left_drawer`/`right_drawer`, symulowany Obserwator i GPS)

## Szybki start (np. w osobnej sesji AI Studio)

1. Skopiuj folder `sdk/` do nowego projektu lub otwórz go w osobnej sesji.
2. Zainstaluj zależności budowania:
   ```bash
   npm install
   ```
3. Napisz wtyczkę w `src/plugin.tsx` (pamiętaj o prefiksie ID `ext-...`, np. `ext-moje-narzedzie`).
4. Zbuduj pojedynczy plik runtime `.js`:
   ```bash
   npm run build
   ```
   Wynik pojawi się w `dist/ext-my-plugin.js`.
5. Przetestuj wtyczkę w `emulator.html` (wybierz plik `.js` w polu ładowania lub otwórz przez serwer HTTP z `?plugin=./dist/ext-my-plugin.js`).
6. Aby zainstalować w Horyzoncie **bez przebudowywania głównej aplikacji**:
   - skopiuj gotowy plik `.js` do `public/plugins/ext-my-plugin.js`,
   - dopisz wpis w `public/plugins/plugins.json`:
     ```json
     {
       "plugins": [
         { "id": "ext-my-plugin", "url": "/plugins/ext-my-plugin.js", "enabled": true }
       ]
     }
     ```
   - odśwież stronę Horyzontu.

Pełna dokumentacja stref UI i API znajduje się w głównym repozytorium: `docs/sdk-wtyczek-horyzont.md`.
