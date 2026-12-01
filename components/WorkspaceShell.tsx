'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { APP_BRAND } from '@/lib/config/appBrand';
import { useI18n } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { browserStorageAdapter } from '@/lib/adapters/browserStorageAdapter';
import { simulatedHubAdapter } from '@/lib/adapters/simulatedHubAdapter';
import { messageTransportRegistry } from '@/lib/adapters/messageTransportAdapters';
import { compactRadioAdapter } from '@/lib/adapters/compactRadioAdapter';
import { sharedElevationProvider } from '@/lib/elevation/elevationProvider';
import {
  computeLineOfSightProfile,
  computeViewshed,
} from '@/lib/visibility/visibilityEngine';
import {
  parseStateBundle,
  serializeStateBundle,
  triggerTextDownload,
} from '@/lib/formats/jsonBundle';
import { generateOperationalMarkdown } from '@/lib/formats/markdownGenerator';
import { createDefaultStateBundle } from '@/lib/seed/defaultScenario';
import type {
  AppStateBundle,
  DeliveryChannel,
  FieldReport,
  LosProfileResult,
  MapObject,
  ReportPriority,
  SyncQueueItem,
  ViewshedResult,
  VisibilityConfig,
} from '@/lib/types/domain';
import { TopHeader } from './TopHeader';
import { ActivityRail } from './ActivityRail';
import { MapViewport, type MapPickMode } from './MapViewport';
import { LosProfilePanel } from './LosProfilePanel';
import { VisibilityPanel } from './VisibilityPanel';
import { ObjectsPanel } from './ObjectsPanel';
import { ReportsPanel } from './ReportsPanel';
import { SyncDataPanel } from './SyncDataPanel';
import { ChangelogModal } from './ChangelogModal';
import {
  getPanelsForSlot,
  type SidebarPanelId,
} from './panels/panelRegistry';

const LEFT_RAIL_PANELS = getPanelsForSlot('left_rail');

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}`;
}

function utf8Bytes(str: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str).length;
  }
  return str.length;
}

export function WorkspaceShell() {
  const { locale } = useI18n();
  const { theme } = useTheme();

  const [bundle, setBundle] = useState<AppStateBundle>(() =>
    createDefaultStateBundle()
  );
  const [hydrated, setHydrated] = useState(false);

  const [activeTab, setActiveTab] = useState<SidebarPanelId>('visibility');
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [losTrayOpen, setLosTrayOpen] = useState(true);
  const [pickMode, setPickMode] = useState<MapPickMode>('idle');
  const [basemapOverride, setBasemapOverride] = useState<{
    forTheme: 'light' | 'dark';
    mode: 'osm' | 'dark';
  } | null>(null);

  const basemapMode: 'osm' | 'dark' =
    basemapOverride && basemapOverride.forTheme === theme
      ? basemapOverride.mode
      : theme === 'dark'
        ? 'dark'
        : 'osm';

  const setBasemapMode = useCallback(
    (mode: 'osm' | 'dark') => {
      setBasemapOverride({ forTheme: theme, mode });
    },
    [theme]
  );

  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(
    'obj-po-jaworzyna'
  );
  const [draftObjectCoords, setDraftObjectCoords] = useState<{
    lat: number;
    lon: number;
    groundElevationM: number;
  } | null>(null);
  const [flyToTarget, setFlyToTarget] = useState<{
    lat: number;
    lon: number;
    ts: number;
  } | null>(null);

  const [observerGroundM, setObserverGroundM] = useState<number>(1094);
  const [viewshedResult, setViewshedResult] = useState<ViewshedResult | null>(null);
  const [losProfile, setLosProfile] = useState<LosProfileResult | null>(null);
  const [isComputing, setIsComputing] = useState(false);
  const [computeProgress, setComputeProgress] = useState(0);
  const [changelogOpen, setChangelogOpen] = useState(false);

  const viewshedAbortRef = useRef<AbortController | null>(null);

  // Load persisted state from browser IndexedDB / localStorage on mount
  useEffect(() => {
    let active = true;
    browserStorageAdapter.loadState().then((saved) => {
      if (!active) return;
      if (saved) {
        setBundle(saved);
        simulatedHubAdapter.setOnlineMode(saved.networkMode === 'online_hub');
      }
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist state changes after hydration
  useEffect(() => {
    if (!hydrated) return;
    browserStorageAdapter.saveState(bundle);
  }, [bundle, hydrated]);

  const { observerLat, observerLon } = bundle.visibilityConfig;

  // Refresh observer ground elevation whenever observer coordinates change
  useEffect(() => {
    let active = true;
    sharedElevationProvider.getElevation(observerLat, observerLon).then((sample) => {
      if (active) {
        setObserverGroundM(sample.elevationM);
      }
    });
    return () => {
      active = false;
    };
  }, [observerLat, observerLon]);

  const pendingQueueCount = bundle.outbox.filter(
    (q) => q.status === 'pending'
  ).length;

  const enqueueOrSync = useCallback(
    (
      entityType: SyncQueueItem['entityType'],
      entityId: string,
      channel: DeliveryChannel,
      summary: string,
      payloadJson: string
    ): { queueItem: SyncQueueItem; syncStatus: MapObject['syncStatus'] } => {
      const isOnline = simulatedHubAdapter.isOnline();
      const status: SyncQueueItem['status'] = isOnline ? 'delivered' : 'pending';
      const syncStatus: MapObject['syncStatus'] = isOnline
        ? 'synced_hub'
        : channel === 'radio_lora_vhf'
          ? 'queued_radio'
          : 'queued_offgrid';

      const queueItem: SyncQueueItem = {
        id: makeId('q'),
        entityType,
        entityId,
        channel,
        summary,
        payloadJson,
        byteSize: utf8Bytes(payloadJson),
        createdAt: new Date().toISOString(),
        attempts: isOnline ? 1 : 0,
        status,
      };
      return { queueItem, syncStatus };
    },
    []
  );

  const handleToggleNetworkMode = useCallback(() => {
    setBundle((prev) => {
      const nextMode = prev.networkMode === 'online_hub' ? 'offgrid' : 'online_hub';
      simulatedHubAdapter.setOnlineMode(nextMode === 'online_hub');
      return {
        ...prev,
        networkMode: nextMode,
      };
    });
  }, []);

  const handleFlushQueue = useCallback(async () => {
    if (!simulatedHubAdapter.isOnline()) return;
    const result = await simulatedHubAdapter.flushQueue(bundle.outbox);
    if (result.acceptedCount === 0) return;

    const syncedSet = new Set(result.syncedItemIds);
    setBundle((prev) => ({
      ...prev,
      outbox: prev.outbox.map((item) =>
        syncedSet.has(item.id)
          ? { ...item, status: 'delivered', attempts: item.attempts + 1 }
          : item
      ),
      objects: prev.objects.map((obj) =>
        obj.syncStatus !== 'synced_hub' ? { ...obj, syncStatus: 'synced_hub' } : obj
      ),
      reports: prev.reports.map((rep) =>
        rep.syncStatus !== 'synced_hub' ? { ...rep, syncStatus: 'synced_hub' } : rep
      ),
    }));
  }, [bundle.outbox]);

  const handleClearDelivered = useCallback(() => {
    setBundle((prev) => ({
      ...prev,
      outbox: prev.outbox.filter((item) => item.status === 'pending'),
    }));
  }, []);

  const handleChangeVisibilityConfig = useCallback(
    (patch: Partial<VisibilityConfig>) => {
      setBundle((prev) => ({
        ...prev,
        visibilityConfig: { ...prev.visibilityConfig, ...patch },
      }));
    },
    []
  );

  const handleComputeViewshed = useCallback(async () => {
    viewshedAbortRef.current?.abort();
    const controller = new AbortController();
    viewshedAbortRef.current = controller;

    setIsComputing(true);
    setComputeProgress(0);
    try {
      const result = await computeViewshed(
        sharedElevationProvider,
        bundle.visibilityConfig,
        (pct) => setComputeProgress(pct),
        controller.signal
      );
      setViewshedResult(result);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        console.error('Viewshed calculation failed', err);
      }
    } finally {
      setIsComputing(false);
    }
  }, [bundle.visibilityConfig]);

  const handleClearAnalysis = useCallback(() => {
    viewshedAbortRef.current?.abort();
    setViewshedResult(null);
    setLosProfile(null);
  }, []);

  const runLosCheck = useCallback(
    async (toLat: number, toLon: number) => {
      const vc = bundle.visibilityConfig;
      const profile = await computeLineOfSightProfile(sharedElevationProvider, {
        fromLat: vc.observerLat,
        fromLon: vc.observerLon,
        toLat,
        toLon,
        humanHeightM: vc.observerHumanHeightM,
        postureOffsetM: vc.postureOffsetM,
        targetHeightM: vc.targetHeightM,
        earthCurvature: vc.earthCurvature,
      });
      setLosProfile(profile);
      setLosTrayOpen(true);
    },
    [bundle.visibilityConfig]
  );

  const handlePickObserver = useCallback(
    (lat: number, lon: number, elevM: number) => {
      setObserverGroundM(elevM);
      setBundle((prev) => ({
        ...prev,
        visibilityConfig: {
          ...prev.visibilityConfig,
          observerObjectId: null,
          observerLat: lat,
          observerLon: lon,
        },
      }));
      setPickMode('idle');
      setActiveTab('visibility');
      setDrawerOpen(true);
    },
    []
  );

  const handlePickTarget = useCallback(
    async (lat: number, lon: number) => {
      await runLosCheck(lat, lon);
      setPickMode('idle');
    },
    [runLosCheck]
  );

  const handlePickNewObjectCoords = useCallback(
    (lat: number, lon: number, elevM: number) => {
      setDraftObjectCoords({ lat, lon, groundElevationM: elevM });
      setPickMode('idle');
      setActiveTab('objects');
      setDrawerOpen(true);
    },
    []
  );

  const handleSaveObject = useCallback(
    (
      data: Omit<MapObject, 'id' | 'updatedAt' | 'syncStatus' | 'authorId'>,
      existingId?: string
    ) => {
      const id = existingId ?? makeId('obj');
      const now = new Date().toISOString();

      setBundle((prev) => {
        const draftObj: MapObject = {
          ...data,
          id,
          authorId: prev.activeOperatorId,
          updatedAt: now,
          syncStatus: 'local_only',
        };
        const compact = compactRadioAdapter.encodeObject(draftObj);
        const { queueItem, syncStatus } = enqueueOrSync(
          'object_upsert',
          id,
          prev.activeChannel,
          `${data.name} (${data.lat.toFixed(4)}, ${data.lon.toFixed(4)})`,
          compact.json
        );
        const finalObj: MapObject = { ...draftObj, syncStatus };
        const exists = prev.objects.some((o) => o.id === id);
        return {
          ...prev,
          objects: exists
            ? prev.objects.map((o) => (o.id === id ? finalObj : o))
            : [finalObj, ...prev.objects],
          outbox: [queueItem, ...prev.outbox],
        };
      });

      setSelectedObjectId(id);
    },
    [enqueueOrSync]
  );

  const handleDeleteObject = useCallback(
    (id: string) => {
      setBundle((prev) => {
        const target = prev.objects.find((o) => o.id === id);
        const { queueItem } = enqueueOrSync(
          'object_delete',
          id,
          prev.activeChannel,
          target ? target.name : id,
          JSON.stringify({ t: 'del', id })
        );
        return {
          ...prev,
          objects: prev.objects.filter((o) => o.id !== id),
          outbox: [queueItem, ...prev.outbox],
        };
      });
      if (selectedObjectId === id) {
        setSelectedObjectId(null);
      }
    },
    [enqueueOrSync, selectedObjectId]
  );

  const handleSendReport = useCallback(
    async (input: {
      priority: ReportPriority;
      text: string;
      linkedObjectId: string | null;
      attachObserverCoords: boolean;
      channel: DeliveryChannel;
    }) => {
      const id = makeId('rep');
      const linkedObj = input.linkedObjectId
        ? bundle.objects.find((o) => o.id === input.linkedObjectId)
        : null;

      const lat = linkedObj
        ? linkedObj.lat
        : input.attachObserverCoords
          ? bundle.visibilityConfig.observerLat
          : null;
      const lon = linkedObj
        ? linkedObj.lon
        : input.attachObserverCoords
          ? bundle.visibilityConfig.observerLon
          : null;

      const draftReport: FieldReport = {
        id,
        authorId: bundle.activeOperatorId,
        priority: input.priority,
        text: input.text,
        linkedObjectId: input.linkedObjectId,
        lat,
        lon,
        targetChannel: input.channel,
        createdAt: new Date().toISOString(),
        syncStatus: 'local_only',
      };

      const channelConfig =
        bundle.channelConfigs.find((c) => c.channel === input.channel) ??
        bundle.channelConfigs[0];

      const adapter = messageTransportRegistry[input.channel];
      const envelope = adapter.prepareEnvelope(draftReport, channelConfig);
      await adapter.dispatch(envelope, simulatedHubAdapter.isOnline());

      const { queueItem, syncStatus } = enqueueOrSync(
        'report_create',
        id,
        input.channel,
        `${draftReport.authorId}: ${draftReport.text.slice(0, 48)}`,
        envelope.hubPayloadJson
      );

      const finalReport: FieldReport = { ...draftReport, syncStatus };

      setBundle((prev) => ({
        ...prev,
        activeChannel: input.channel,
        reports: [finalReport, ...prev.reports],
        outbox: [queueItem, ...prev.outbox],
      }));
    },
    [bundle.activeOperatorId, bundle.channelConfigs, bundle.objects, bundle.visibilityConfig, enqueueOrSync]
  );

  const handleExportJson = useCallback(() => {
    const content = serializeStateBundle(bundle);
    triggerTextDownload(
      `${APP_BRAND.technicalId}-v${bundle.appVersion}-${new Date().toISOString().slice(0, 10)}.json`,
      content,
      'application/json'
    );
  }, [bundle]);

  const handleImportJson = useCallback((raw: string): { ok: boolean } => {
    try {
      const parsed = parseStateBundle(raw);
      setBundle(parsed);
      simulatedHubAdapter.setOnlineMode(parsed.networkMode === 'online_hub');
      setViewshedResult(null);
      setLosProfile(null);
      return { ok: true };
    } catch {
      return { ok: false };
    }
  }, []);

  const handleDownloadMarkdown = useCallback(() => {
    const md = generateOperationalMarkdown(
      bundle,
      viewshedResult,
      locale,
      new Date().toISOString()
    );
    triggerTextDownload(
      `${APP_BRAND.technicalId}-report-${new Date().toISOString().slice(0, 10)}.md`,
      md,
      'text/markdown'
    );
  }, [bundle, viewshedResult, locale]);

  const handleResetDemo = useCallback(async () => {
    await browserStorageAdapter.clearState();
    const fresh = createDefaultStateBundle();
    simulatedHubAdapter.setOnlineMode(true);
    setBundle(fresh);
    setViewshedResult(null);
    setLosProfile(null);
    setSelectedObjectId('obj-po-jaworzyna');
    setFlyToTarget({
      lat: fresh.visibilityConfig.observerLat,
      lon: fresh.visibilityConfig.observerLon,
      ts: Date.now(),
    });
  }, []);

  const handleSelectPanelFromRail = useCallback(
    (panelId: SidebarPanelId) => {
      if (drawerOpen && activeTab === panelId) {
        setDrawerOpen(false);
      } else {
        setActiveTab(panelId);
        setDrawerOpen(true);
      }
    },
    [drawerOpen, activeTab]
  );

  const renderSidebarPanel = (panelId: SidebarPanelId) => {
    switch (panelId) {
      case 'visibility':
        return (
          <VisibilityPanel
            config={bundle.visibilityConfig}
            objects={bundle.objects}
            observerGroundElevationM={observerGroundM}
            viewshedResult={viewshedResult}
            isComputing={isComputing}
            progressPercent={computeProgress}
            onChangeConfig={handleChangeVisibilityConfig}
            onComputeViewshed={handleComputeViewshed}
            onClearAnalysis={handleClearAnalysis}
            onStartPickObserver={() => setPickMode('pick_observer')}
          />
        );
      case 'objects':
        return (
          <ObjectsPanel
            objects={bundle.objects}
            selectedObjectId={selectedObjectId}
            draftCoords={draftObjectCoords}
            onClearDraftCoords={() => setDraftObjectCoords(null)}
            onStartPickObjectOnMap={() => setPickMode('pick_object')}
            onSaveObject={handleSaveObject}
            onDeleteObject={handleDeleteObject}
            onUseAsObserver={(obj) => {
              handleChangeVisibilityConfig({
                observerObjectId: obj.id,
                observerLat: obj.lat,
                observerLon: obj.lon,
                postureOffsetM: obj.heightOffsetM,
              });
              setSelectedObjectId(obj.id);
              setActiveTab('visibility');
              setDrawerOpen(true);
            }}
            onCheckLosToObject={(obj) => {
              setSelectedObjectId(obj.id);
              runLosCheck(obj.lat, obj.lon);
            }}
            onCenterOnObject={(obj) => {
              setSelectedObjectId(obj.id);
              setFlyToTarget({ lat: obj.lat, lon: obj.lon, ts: Date.now() });
            }}
          />
        );
      case 'reports':
        return (
          <ReportsPanel
            reports={bundle.reports}
            objects={bundle.objects}
            operators={bundle.operators}
            activeChannel={bundle.activeChannel}
            observerLat={bundle.visibilityConfig.observerLat}
            observerLon={bundle.visibilityConfig.observerLon}
            onSendReport={handleSendReport}
            onCenterOnCoords={(lat, lon) =>
              setFlyToTarget({ lat, lon, ts: Date.now() })
            }
          />
        );
      case 'sync':
        return (
          <SyncDataPanel
            bundle={bundle}
            viewshedResult={viewshedResult}
            networkMode={bundle.networkMode}
            onFlushQueue={handleFlushQueue}
            onClearDelivered={handleClearDelivered}
            onUpdateChannelConfig={(channel, endpointHint) =>
              setBundle((prev) => ({
                ...prev,
                channelConfigs: prev.channelConfigs.map((c) =>
                  c.channel === channel ? { ...c, endpointHint } : c
                ),
              }))
            }
            onExportJson={handleExportJson}
            onImportJson={handleImportJson}
            onDownloadMarkdown={handleDownloadMarkdown}
            onResetDemo={handleResetDemo}
          />
        );
    }
  };

  return (
    <div className="h-screen w-screen overflow-hidden bg-[var(--canvas-bg)] text-[var(--text-primary)] flex flex-col">
      <TopHeader
        networkMode={bundle.networkMode}
        onToggleNetworkMode={handleToggleNetworkMode}
        pendingQueueCount={pendingQueueCount}
        operators={bundle.operators}
        activeOperatorId={bundle.activeOperatorId}
        onChangeOperator={(id) =>
          setBundle((prev) => ({ ...prev, activeOperatorId: id }))
        }
        onExportJson={handleExportJson}
        onOpenChangelog={() => setChangelogOpen(true)}
      />

      <main className="flex-1 min-h-0 flex flex-row">
        {/* Leftmost Narrow Vertical Activity Icon Rail */}
        <ActivityRail
          panels={LEFT_RAIL_PANELS}
          activePanel={activeTab}
          drawerOpen={drawerOpen}
          onSelectPanel={handleSelectPanelFromRail}
          onToggleDrawer={() => setDrawerOpen((open) => !open)}
          pickMode={pickMode}
          onChangePickMode={setPickMode}
          basemapMode={basemapMode}
          onToggleBasemap={() =>
            setBasemapMode(basemapMode === 'osm' ? 'dark' : 'osm')
          }
          onCenterArea={() =>
            setFlyToTarget({
              lat: bundle.visibilityConfig.observerLat,
              lon: bundle.visibilityConfig.observerLon,
              ts: Date.now(),
            })
          }
          losTrayOpen={losTrayOpen}
          onToggleLosTray={() => setLosTrayOpen((open) => !open)}
        />

        {/* Workspace Content Area: Optional Side Panel Drawer + Map Stage */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col lg:flex-row">
          {drawerOpen && (
            <aside
              data-slot-id="left_rail"
              className="w-full lg:w-[390px] xl:w-[410px] shrink-0 border-b lg:border-b-0 lg:border-r border-[var(--border-subtle)] bg-[var(--surface-primary)] flex flex-col min-h-0 max-h-[45vh] lg:max-h-none"
            >
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
                className="flex-1 min-h-0 flex flex-col"
              >
                {renderSidebarPanel(activeTab)}
              </motion.div>
            </aside>
          )}

          {/* Right Workspace Column: main_stage + bottom_tray */}
          <section className="flex-1 min-w-0 min-h-0 flex flex-col">
            <div data-slot-id="main_stage" className="flex-1 min-h-0 flex flex-col">
              <MapViewport
                objects={bundle.objects}
                visibilityConfig={bundle.visibilityConfig}
                viewshedResult={viewshedResult}
                losProfile={losProfile}
                pickMode={pickMode}
                onChangePickMode={setPickMode}
                basemapMode={basemapMode}
                onChangeBasemapMode={setBasemapMode}
                onPickObserver={handlePickObserver}
                onPickTarget={handlePickTarget}
                onPickNewObjectCoords={handlePickNewObjectCoords}
                onSelectObject={(obj) => {
                  setSelectedObjectId(obj.id);
                  setActiveTab('objects');
                  setDrawerOpen(true);
                }}
                flyToTarget={flyToTarget}
              />
            </div>

            {losTrayOpen && (
              <div
                data-slot-id="bottom_tray"
                className="h-[188px] shrink-0 border-t border-[var(--border-subtle)]"
              >
                <LosProfilePanel profile={losProfile} />
              </div>
            )}
          </section>
        </div>
      </main>

      <ChangelogModal open={changelogOpen} onClose={() => setChangelogOpen(false)} />
    </div>
  );
}
