# Changelog

## [0.37.0] - 2026-12-14
- Removed all `visibilityConfig` / `visibilityDefaults` persistence from project JSON bundles (`lib/types/domain.ts`, `lib/seed/defaultScenario.ts`, `lib/formats/jsonBundle.ts`, `lib/workspace/virtualWorkspace.ts`, `components/WorkspaceShell.tsx`) so Viewshed and LoS remain purely ephemeral runtime map overlays with zero `.geojson` or `.json` footprint.
- Moved MapLibre sources and layers (`viewshed-visible`, `viewshed-outline`, `observer-point`, `los-line`, `target-point`) out of core `components/MapViewport.tsx` into `VisibilityMapLayer.tsx` and `LosMapLayer.tsx` with basemap theme painting and clean teardown on unmount (`clearViewshed` / `clearLos`, layer/source removal, pickMode reset).
- Registered `visibilityPlugin` (`modules/visibility/index.ts`) and `losPlugin` (`modules/los/index.ts`, with `BottomTrayComponent` in `lib/plugins/pluginRegistry.ts`), removed direct visibility/LoS overlay & tray imports and `onPickObserver`/`onPickTarget` props from `WorkspaceShell.tsx` and `MapViewport.tsx`, and gated UI entry points in `ObservationToolsPanel.tsx` and `ActivityRail.tsx` via `disabledModules`.

## [0.36.3] - 2026-12-14
- Removed the floating `SyncStatusBadge` map overlay (`components/SyncStatusBadge.tsx`, `MapViewport.tsx`, `WorkspaceShell.tsx`) and unused `sync.badgeTitle` i18n key (`pl.json`, `en.json`).
- Wired live `syncConfig` and browser connectivity (`isOffline`) directly into `TopHeader.tsx`: the Cloud sync icon now lights up in semantic Terminal Green (`--status-clear`) when Google Drive is connected, spins while syncing, and reports live sync status in its tooltip.

## [0.36.2] - 2026-12-14
- Centered `OperatorIdentityModal.tsx` by removing the legacy `placement="top-right"` override so it matches all other application dialogs.

## [0.36.1] - 2026-12-14
- Replaced the `Export JSON` button in `TopHeader.tsx` with a compact floppy-disk icon button (`Save`) displaying the localized `"Save project state"` / `"Zapisz stan projektu"` tooltip (`pl.json`, `en.json`) with `>=44px` mobile touch target.

## [0.36.0] - 2026-12-14
- Completely cleared all initial demo/seed data from `lib/seed/defaultScenario.ts`, `lib/operation/operationManifest.ts`, `lib/adapters/googleDriveSyncAdapter.ts`, `lib/store/appStore.ts`, `modules/visibility/useVisibilityStore.ts`, and `modules/chat/chatStore.ts` so the application starts with zero layers (`layers: []`), zero map objects/markers (`objects: []`), zero reports, zero demo operators, and no preselected object.
- Bumped browser state storage keys to `active_bundle_v2` / `state_fallback_v2` in `lib/adapters/browserStorageAdapter.ts` and automatically purged legacy `v1` snapshots on load/clear so cached demo layers never leak back across reloads.
- Hardened empty-layer handling across `lib/formats/jsonBundle.ts` (safe zero-layer normalization and orphan object filtering without legacy seed layer IDs), `components/WorkspaceShell.tsx` (allowing layer deletion down to 0 and clearing selection in `handleResetDemo`), and `modules/layers/LayerManagerModule.tsx` (`layers.noLayersEmpty` in `pl.json`/`en.json`).

## [0.35.0] - 2026-12-14
- Completely removed the misleading simulated Hub connection toggle (`Połączony z Hubem` / `Tryb Offgrid`) from `TopHeader.tsx` and `WorkspaceShell.tsx`, replacing simulated network state checks in `WorkspaceShell.tsx`, `SyncStatusBadge.tsx`, and `syncService.ts` with reactive browser connectivity detection (`lib/sync/useBrowserOnline.ts`) and normalizing legacy `networkMode` in `jsonBundle.ts`.
- Extracted the user profile / callsign dialog out of `TopHeader.tsx` into a dedicated `components/OperatorIdentityModal.tsx` component (consistent with `OperationModeModal.tsx` and `SyncConfigModal.tsx`), decoupling `TopHeader.tsx` from manifest/identity domain logic.
- Replaced the HQ / Operation mode, Storage / Sync, and Set Username top-bar controls in `TopHeader.tsx` with compact monochrome icon buttons (`Compass`, `Cloud`, `User`) with accessible tooltips, `aria-pressed` active states, and `>=44px` mobile touch targets; removed obsolete header i18n keys (`pl.json`, `en.json`).

## [0.34.1] - 2026-12-14
- Fixed unclickable weather trigger buttons in `WeatherModule.tsx` (`pointer-events-auto` on `triggerButtons` portal inside `MapViewport`'s `pointer-events-none` top-right column) and raised `MapViewport.tsx` HUD overlays from `z-10` to `z-20` above `MapDrawingModule` (`z-[12]`).
- Moved `z-[5]` exclusively onto the weather `<canvas>` so weather rasters stay beneath drawings while the weather palette, drawing canvas, and resize/move handles render above `MapDrawingModule`.
- Registered `weatherPlugin` into `pluginRegistry` (`modules/weather/index.ts`), removed the direct `WeatherModule` import from `WorkspaceShell.tsx`, added `disabledModules` runtime gating in `useAppStore` (`lib/store/appStore.ts`), added clean unmount abort/`dragPan` restoration in `WeatherModule.tsx`, and added a runtime module toggle in `DevToolsFloatingPanel.tsx` (`pl.json`, `en.json`).

## [0.34.0] - 2026-12-14
- Added Variant B ("Pinned Crest" / *Pineska-Pieczęć*) hybrid map marker (`ui/PoiSymbolCrest.tsx`) for `point_symbol` objects linked to a POI: circular medallion with bottom pointer tip anchored at `[lon, lat]`, dashed outer halo arc, embedded `SymbolGlyph` retaining layer color, high-priority/favorite states, and live draft preview (`MapDrawingModule.tsx`, `lib/poi/poiCatalog.ts`).
- Suppressed redundant dashed `POI` highlight rings for POI-linked `point_symbol` markers in `PoiMapOverlay.tsx` and wired non-editing map clicks on Pinned Crest POIs directly to the POI inspector card.

## [0.33.6] - 2026-12-09
- Removed scope badges (`HQ` / team tag) beside standalone POI icons on the map and removed scope labels from the map POI inspector subtitle (`PoiMapOverlay.tsx`) so HQ-assigned points are not distinguished on the map.
- Tightened `canEditPoiScope` (`lib/poi/poiCatalog.ts`), draft scope defaults (`usePoiStore.ts`), and `PoiFloatingPanel.tsx` (+ `pl.json`/`en.json`) so HQ-assigned POIs are locked (read-only with lock indicator) in the POI panel for anyone outside the HQ group (`opTeamId === 'hq'` in `hq_create` mode).

## [0.33.5] - 2026-12-09
- Removed the redundant bottom drawer collapse/expand toggle button (`onToggleDrawer`) from `ActivityRail.tsx`, its prop wiring in `WorkspaceShell.tsx`, and unused `rail.toggleDrawerClose`/`rail.toggleDrawerOpen` i18n keys.

## [0.33.4] - 2026-12-09
- Added `xs` size variant (`h-[44px] md:h-8`) to `SegmentedControl.tsx` and applied it to the top-right basemap switcher in `MapViewport.tsx` so its height matches the `+` zoom-in button pixel-for-pixel.

## [0.33.3] - 2026-12-09
- Removed redundant observer pick, LoS target pick, and basemap toggle buttons from `ActivityRail.tsx` and cleaned up unused props in `WorkspaceShell.tsx`.
- Removed top-left observer pick and LoS target pick overlay buttons from `MapViewport.tsx`, and moved the `SegmentedControl` basemap switcher (`Map` / `Dark`) to the top-right corner directly to the left of the `+` zoom-in button.

## [0.33.2] - 2026-12-09
- Aligned `WorkspaceTreePanel` header with all other docked sidebar panels (`ObservationToolsPanel`, `SymbolLibraryPanel`, `ChatPanel`, `GpsServerPanel`) by removing `headerRight` and `onClose` from `PanelFrame`, keeping the action button bar below unchanged.

## [0.33.1] - 2026-12-09
- Updated standalone POI map markers (`PoiMapOverlay.tsx`) to render the Lucide `MapPin` icon scaled for map visibility (`w-7 h-7`) and tip-anchored at `[lon, lat]`, preserving selected, high-priority, and draggable-draft styling.
- Removed the priority `<select>` from the POI editor and the priority filter bar / text labels from the POI list (`PoiFloatingPanel.tsx`, `usePoiStore.ts`), adding Favorite (`Star`) and High-Priority (`AlertTriangle` `!`) toggle icon buttons immediately left of Cancel beneath operational notes (`pl.json`, `en.json`).

## [0.33.0] - 2026-12-09
- Fixed MapLibre marker positioning offset and header overlap (`GpsServerMapLayer.tsx`, `PoiMapOverlay.tsx`, `MapViewport.tsx`, `WorkspaceShell.tsx`, `TopHeader.tsx`): preserved `.maplibregl-marker` classes via `classList` instead of overwriting `rootEl.className`, positioned labels/badges out of flow so pins sit pixel-centered on `[lon, lat]`, and isolated/clipped `main_stage` and `map_stage` beneath `TopHeader`.
- Expanded Developer Options (`devToolsStore.ts`, `DevToolsFloatingPanel.tsx`, `GpsServerMapLayer.tsx`) to support up to 4 simultaneous `GPS MOCKUP` trackers (`#1`–`#4`) with slot switching, add/remove actions, and per-slot coordinate picking, centering, and heading rotation.

## [0.32.0] - 2026-12-09
- Added live map preview marker for standalone POI drafts prior to saving, with cursor+LPM (and touch) drag-to-move for both new and edited standalone POIs synced in real time with the POI editor coordinates (`PoiMapOverlay.tsx`, `PoiFloatingPanel.tsx`).
- Fixed click propagation deselection on point symbols, text annotations (`MapDrawingModule.tsx`), and media frames (`MediaFrameCarousel.tsx`).
- Preserved selected `dev_mock_*` GPS tracker cards when toggling the Traccar receiver off (`gpsServerStore.ts`), suppressed POI & GPS marker pointer events during active map pick modes (`pluginRegistry.ts`, `WorkspaceShell.tsx`, `GpsServerMapLayer.tsx`, `PoiMapOverlay.tsx`), enabled read-only inspection via right-click context menu on locked/non-edited layer objects, and fixed DevTools Escape priority, stale focus reference, pick-mode cleanup on close, and mobile top anchoring (`DevToolsFloatingPanel.tsx`).

## [0.31.0] - 2026-12-09
- Added isolated Developer Options floating palette (`modules/devTools/DevToolsFloatingPanel.tsx`, `devToolsStore.ts`) triggered by a `DEV` button next to the version number in `TopHeader` (and `Ctrl+Shift+D`) without modifying existing side panels.
- Added client-only `GPS MOCKUP TRACKER` toggle with map click coordinate picking (`pick_dev_mock_gps`), snap-to-map-center, focus, and heading rotation merged solely at the map display layer (`GpsServerMapLayer.tsx`).

## [0.30.1] - 2026-12-09
- Fixed ESLint / React Compiler rules (`react-hooks/refs`, `react-hooks/immutability`, `react-hooks/set-state-in-effect`) in `lib/map/mapInteractions.ts`, `modules/drawing/MapDrawingModule.tsx`, and `ui/ModalDialog.tsx` so `next build`, `eslint .`, and dev server startup pass cleanly.

## [0.30.0] - 2026-12-09
- Implemented centralized map interaction registry (`lib/map/mapInteractions.ts`): prioritized `Escape` cancellation ladder (`useEscapeAction`), empty-map left-click deselection preserving active draft layer edits, read-only inspection of objects on locked or non-edited layers, and vertical multi-tracker GPS inspector card stack (`Ctrl+Click` / `Cmd+Click`) with full telemetry preserved.
- Unified modal shells (`ModalDialog`), floating & docked panels (`PanelFrame`), map inspector cards (`MapInspectorCard`), and shared micro-controls (`IconCloseButton`, `StatusNotice`, `SegmentedControl`, `ColorSwatchPicker`, `ScaleModeToggle`), and deduplicated `ActivityRail`.
- Resolved `SyncStatusBadge` vs `MapViewport` coordinate collision, fixed invalid CSS tokens/utility classes (`--accent-text`, `py-0.2`, hardcoded fallback), fixed mobile touch targets (`>=44px`), and completed PL/EN i18n parity.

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
