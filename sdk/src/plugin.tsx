import React, { useEffect, useState } from 'react';
import type {
  HoryzontDevicePositionSnapshot,
  HoryzontHostSdk,
  HoryzontMapContextSnapshot,
  HoryzontSdkEnvironment,
  HoryzontWindowGlobal,
} from '../types/horyzont-sdk';

const PLUGIN_ID = 'ext-my-plugin' as const;

const COPY = {
  pl: {
    title: 'Moja wtyczka Horyzont',
    observer: 'Aktywny Obserwator',
    gps: 'Pozycja GPS urządzenia',
    noGps: 'Brak sygnału GPS',
    flyObserver: 'Przenieś mapę na Obserwatora',
    testNotify: 'Wyślij test powiadomienia',
    toastText: 'Wtyczka ext-my-plugin działa w trybie runtime.',
  },
  en: {
    title: 'My Horyzont Plugin',
    observer: 'Active Observer',
    gps: 'Device GPS Position',
    noGps: 'No GPS fix',
    flyObserver: 'Fly map to Observer',
    testNotify: 'Send test notification',
    toastText: 'Plugin ext-my-plugin is running in runtime mode.',
  },
};

function MyPluginPanel({ sdk }: { sdk: HoryzontHostSdk }) {
  const [mapCtx, setMapCtx] = useState<HoryzontMapContextSnapshot>(() =>
    sdk.getMapContext()
  );
  const [gps, setGps] = useState<HoryzontDevicePositionSnapshot | null>(() =>
    sdk.getDevicePosition()
  );
  const [env, setEnv] = useState<HoryzontSdkEnvironment>(() =>
    sdk.getEnvironment()
  );

  useEffect(() => {
    const unsubMap = sdk.subscribeMapContext(setMapCtx);
    const unsubGps = sdk.subscribeDevicePosition(setGps);
    const unsubEnv = sdk.subscribeEnvironment(setEnv);
    return () => {
      unsubMap();
      unsubGps();
      unsubEnv();
    };
  }, [sdk]);

  const dict = env.locale === 'en' ? COPY.en : COPY.pl;
  const activeObserver =
    mapCtx.analysisOriginMode === 'virtual'
      ? mapCtx.virtualObserver
      : mapCtx.observer;

  return (
    <div
      style={{
        padding: '12px',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        color: 'var(--text-primary)',
      }}
    >
      <div
        style={{
          border: '1px solid var(--border-subtle)',
          background: 'var(--surface-inset)',
          borderRadius: '6px',
          padding: '10px',
        }}
      >
        <div
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: '10px',
            textTransform: 'uppercase',
            letterSpacing: '0.07em',
            color: 'var(--text-muted)',
            marginBottom: '4px',
          }}
        >
          {dict.observer}
        </div>
        <div
          style={{
            fontFamily: 'var(--font-mono)',
            fontVariantNumeric: 'tabular-nums',
            fontSize: '12px',
          }}
        >
          {activeObserver.lat.toFixed(5)}, {activeObserver.lon.toFixed(5)} ·{' '}
          {Math.round(activeObserver.groundElevationM)} m
        </div>
      </div>

      <div
        style={{
          border: '1px solid var(--border-subtle)',
          background: 'var(--surface-inset)',
          borderRadius: '6px',
          padding: '10px',
        }}
      >
        <div
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: '10px',
            textTransform: 'uppercase',
            letterSpacing: '0.07em',
            color: 'var(--text-muted)',
            marginBottom: '4px',
          }}
        >
          {dict.gps}
        </div>
        <div
          style={{
            fontFamily: 'var(--font-mono)',
            fontVariantNumeric: 'tabular-nums',
            fontSize: '12px',
            color: gps ? 'var(--status-clear)' : 'var(--text-muted)',
          }}
        >
          {gps
            ? `${gps.lat.toFixed(5)}, ${gps.lon.toFixed(5)} · ±${Math.round(gps.accuracyM)} m`
            : dict.noGps}
        </div>
      </div>

      <button
        type="button"
        onClick={() => sdk.flyTo(activeObserver.lat, activeObserver.lon, 14)}
        style={{
          minHeight: '44px',
          borderRadius: '6px',
          border: '1px solid var(--accent-primary)',
          background: 'var(--accent-primary)',
          color: 'var(--accent-primary-fg)',
          fontSize: '12px',
          fontWeight: 500,
          cursor: 'pointer',
        }}
      >
        {dict.flyObserver}
      </button>

      <button
        type="button"
        onClick={() => sdk.notify(dict.toastText, 'success')}
        style={{
          minHeight: '44px',
          borderRadius: '6px',
          border: '1px solid var(--border-subtle)',
          background: 'var(--surface-primary)',
          color: 'var(--text-primary)',
          fontSize: '12px',
          fontWeight: 500,
          cursor: 'pointer',
        }}
      >
        {dict.testNotify}
      </button>
    </div>
  );
}

export function registerMyPlugin(): void {
  if (typeof window === 'undefined') return;
  const sdk = (window as unknown as HoryzontWindowGlobal).__HORYZONT_SDK__;
  if (!sdk) return;

  sdk.registerPlugin({
    id: PLUGIN_ID,
    name: 'My Horyzont Plugin',
    version: '0.1.0',
    title: {
      pl: COPY.pl.title,
      en: COPY.en.title,
    },
    iconName: 'compass',
    order: 120,
    placement: {
      desktop: 'floating',
      mobile: 'right_drawer',
    },
    PanelComponent: MyPluginPanel,
  });
}

registerMyPlugin();
