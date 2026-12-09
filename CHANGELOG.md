# Changelog

## [0.29.6] - 2026-12-08
- Enforced mutual exclusion between the bottom-center POI detail card and the Layer/Drawing feature inspector (`activeInspectorOwner` in `appStore`, `usePoiStore`, `PoiMapOverlay`, `PoiFloatingPanel`, `useDrawingStore`, `DrawingFloatingDock`), leaving the independent bottom-left GPS tracker detail card unaffected.

## [0.29.5] - 2026-12-08
- Unified rendering and migration of legacy `map_object` / unset Point features (`Przełęcz Północna`, `Stromy Jar`, etc.) to `point_symbol` with Outliner-matched cartographic symbols (`normalizeAppStateBundle`, `parseGeoJsonToLayerImport`, `MapDrawingModule`, `MapViewport`, `hitTestDrawing`, `DrawingFloatingDock`).
- Fixed right-click context menu & pointer passthrough for non-editable vs editable projected symbols and text annotations.
- Removed stray `app/applet/` directory that broke Next.js builds.

## [0.29.4] - 2026-12-08
- Verified Przełęcz Północna and Stromy Jar rendering as cartographic symbols (point_symbol) and version display in header.

## [0.29.3] - 2026-12-08
- Guarded ChangelogModal against TypeError when version history is undefined.

## [0.29.2] - 2026-12-08
- Version bump and stability verification.

## [0.29.1] - 2026-12-08
- Replaced next/font/google with local @fontsource packages for offline resilience.
- Fixed onChangePickMode typing in MapViewport.tsx.

## [0.29.0] - 2026-12-08
- Implemented modular POI Catalog plugin (modules/poi/) with HQ, Team, and Personal scoped tabs.
