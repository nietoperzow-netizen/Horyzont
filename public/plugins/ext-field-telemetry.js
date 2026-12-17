/* Horyzont External Runtime Plugin Demo: ext-field-telemetry (loaded at runtime without recompiling Horyzont) */
(function registerFieldTelemetryPlugin() {
  if (typeof window === 'undefined') return;
  var sdk = window.__HORYZONT_SDK__;
  if (!sdk || !sdk.React || typeof sdk.registerPlugin !== 'function') {
    return;
  }

  var React = sdk.React;
  var h = React.createElement;
  var PLUGIN_ID = 'ext-field-telemetry';
  var storage = sdk.createStorage(PLUGIN_ID);

  var COPY = {
    pl: {
      title: 'Telemetria polowa (Demo)',
      subtitle: 'Zewnętrzna wtyczka runtime · /public/plugins/',
      mapCenter: 'Centrum mapy',
      observer: 'Obserwator',
      virtualObserver: 'Wirtualny Obserwator',
      deviceGps: 'Pozycja GPS urządzenia',
      gpsInactive: 'Brak aktywnego sygnału GPS',
      centerObserver: 'Centruj na Obserwatorze',
      centerGps: 'Centruj na GPS',
      sendToast: 'Test powiadomienia SDK',
      toastSent: 'Wtyczka ext-field-telemetry działa poprawnie w trybie runtime.',
      noteLabel: 'Notatka polowa (izolowany magazyn SDK)',
      notePlaceholder: 'Wpisz krótką notatkę roboczą...',
      clearNote: 'Wyczyść',
      envLabel: 'Środowisko hosta',
      elevUnit: 'm n.p.m.',
      accUnit: 'm',
    },
    en: {
      title: 'Field Telemetry (Demo)',
      subtitle: 'External runtime plugin · /public/plugins/',
      mapCenter: 'Map center',
      observer: 'Observer',
      virtualObserver: 'Virtual Observer',
      deviceGps: 'Device GPS position',
      gpsInactive: 'No active GPS fix',
      centerObserver: 'Center on Observer',
      centerGps: 'Center on GPS',
      sendToast: 'Test SDK notification',
      toastSent: 'Runtime plugin ext-field-telemetry is active.',
      noteLabel: 'Field note (isolated SDK storage)',
      notePlaceholder: 'Enter a short operational note...',
      clearNote: 'Clear',
      envLabel: 'Host environment',
      elevUnit: 'm ASL',
      accUnit: 'm',
    },
  };

  function formatCoord(val) {
    return typeof val === 'number' && Number.isFinite(val) ? val.toFixed(5) : '—';
  }

  function FieldTelemetryPanel(props) {
    const hostSdk = props.sdk;
    const [mapCtx, setMapCtx] = React.useState(() => hostSdk.getMapContext());
    const [devicePos, setDevicePos] = React.useState(() => hostSdk.getDevicePosition());
    const [env, setEnv] = React.useState(() => hostSdk.getEnvironment());
    const [note, setNote] = React.useState(() => storage.get('field_note', ''));

    React.useEffect(() => {
      const unsubMap = hostSdk.subscribeMapContext(setMapCtx);
      const unsubGps = hostSdk.subscribeDevicePosition(setDevicePos);
      const unsubEnv = hostSdk.subscribeEnvironment(setEnv);
      return () => {
        unsubMap();
        unsubGps();
        unsubEnv();
      };
    }, [hostSdk]);

    var dict = env.locale === 'en' ? COPY.en : COPY.pl;
    var activeObserver =
      mapCtx.analysisOriginMode === 'virtual' ? mapCtx.virtualObserver : mapCtx.observer;
    var observerLabel =
      mapCtx.analysisOriginMode === 'virtual' ? dict.virtualObserver : dict.observer;

    var handleNoteChange = function (ev) {
      var next = ev.target.value;
      setNote(next);
      storage.set('field_note', next);
    };

    var handleClearNote = function () {
      setNote('');
      storage.remove('field_note');
    };

    var cardStyle = {
      border: '1px solid var(--border-subtle)',
      background: 'var(--surface-inset)',
      borderRadius: '6px',
      padding: '10px',
    };

    var labelStyle = {
      fontFamily: 'var(--font-mono)',
      fontSize: '10px',
      textTransform: 'uppercase',
      letterSpacing: '0.07em',
      color: 'var(--text-muted)',
      marginBottom: '4px',
    };

    var valueStyle = {
      fontFamily: 'var(--font-mono)',
      fontVariantNumeric: 'tabular-nums',
      fontSize: '12px',
      color: 'var(--text-primary)',
    };

    var btnSecondaryStyle = {
      minHeight: '44px',
      padding: '8px 10px',
      borderRadius: '6px',
      border: '1px solid var(--border-subtle)',
      background: 'var(--surface-primary)',
      color: 'var(--text-primary)',
      fontSize: '12px',
      fontWeight: 500,
      cursor: 'pointer',
      width: '100%',
      textAlign: 'center',
    };

    var btnPrimaryStyle = {
      minHeight: '44px',
      padding: '8px 10px',
      borderRadius: '6px',
      border: '1px solid var(--accent-primary)',
      background: 'var(--accent-primary)',
      color: 'var(--accent-primary-fg)',
      fontSize: '12px',
      fontWeight: 500,
      cursor: 'pointer',
      width: '100%',
      textAlign: 'center',
    };

    return h(
      'div',
      {
        style: {
          padding: '12px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          color: 'var(--text-primary)',
        },
      },
      h(
        'div',
        {
          style: {
            fontSize: '11px',
            fontFamily: 'var(--font-mono)',
            color: 'var(--text-muted)',
          },
        },
        dict.subtitle
      ),
      // Map Center Card
      h(
        'div',
        { style: cardStyle },
        h('div', { style: labelStyle }, dict.mapCenter),
        h(
          'div',
          { style: valueStyle },
          formatCoord(mapCtx.lat) +
            ', ' +
            formatCoord(mapCtx.lon) +
            ' · ' +
            Math.round(mapCtx.elevM || 0) +
            ' ' +
            dict.elevUnit +
            ' · Z' +
            (typeof mapCtx.zoom === 'number' ? mapCtx.zoom.toFixed(1) : '—')
        )
      ),
      // Observer Card
      h(
        'div',
        { style: cardStyle },
        h('div', { style: labelStyle }, observerLabel),
        h(
          'div',
          { style: valueStyle },
          formatCoord(activeObserver && activeObserver.lat) +
            ', ' +
            formatCoord(activeObserver && activeObserver.lon) +
            ' · ' +
            Math.round((activeObserver && activeObserver.groundElevationM) || 0) +
            ' ' +
            dict.elevUnit
        )
      ),
      // Device GPS Card
      h(
        'div',
        { style: cardStyle },
        h('div', { style: labelStyle }, dict.deviceGps),
        devicePos
          ? h(
              'div',
              {
                style: {
                  fontFamily: 'var(--font-mono)',
                  fontVariantNumeric: 'tabular-nums',
                  fontSize: '12px',
                  color: 'var(--status-clear)',
                },
              },
              formatCoord(devicePos.lat) +
                ', ' +
                formatCoord(devicePos.lon) +
                ' · ±' +
                Math.round(devicePos.accuracyM || 0) +
                dict.accUnit
            )
          : h(
              'div',
              {
                style: {
                  fontSize: '12px',
                  color: 'var(--text-muted)',
                },
              },
              dict.gpsInactive
            )
      ),
      // Quick Map Actions
      h(
        'div',
        {
          style: {
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '8px',
          },
        },
        h(
          'button',
          {
            type: 'button',
            style: btnPrimaryStyle,
            onClick: function () {
              if (activeObserver) {
                hostSdk.flyTo(activeObserver.lat, activeObserver.lon, 14);
              }
            },
          },
          dict.centerObserver
        ),
        h(
          'button',
          {
            type: 'button',
            disabled: !devicePos,
            style: Object.assign({}, btnSecondaryStyle, {
              opacity: devicePos ? 1 : 0.45,
              cursor: devicePos ? 'pointer' : 'not-allowed',
            }),
            onClick: function () {
              if (devicePos) {
                hostSdk.flyTo(devicePos.lat, devicePos.lon, 15);
              }
            },
          },
          dict.centerGps
        )
      ),
      // Isolated SDK Storage Note
      h(
        'div',
        { style: cardStyle },
        h(
          'div',
          {
            style: {
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              marginBottom: '6px',
            },
          },
          h('div', { style: Object.assign({}, labelStyle, { marginBottom: 0 }) }, dict.noteLabel),
          note
            ? h(
                'button',
                {
                  type: 'button',
                  onClick: handleClearNote,
                  style: {
                    fontSize: '11px',
                    fontFamily: 'var(--font-mono)',
                    color: 'var(--text-muted)',
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    padding: '2px 4px',
                  },
                },
                dict.clearNote
              )
            : null
        ),
        h('textarea', {
          rows: 3,
          value: note,
          onChange: handleNoteChange,
          placeholder: dict.notePlaceholder,
          style: {
            width: '100%',
            resize: 'vertical',
            borderRadius: '6px',
            border: '1px solid var(--border-subtle)',
            background: 'var(--surface-primary)',
            color: 'var(--text-primary)',
            padding: '8px',
            fontSize: '12px',
            fontFamily: 'var(--font-sans)',
            boxSizing: 'border-box',
          },
        })
      ),
      // Test Notify + Host Env Footer
      h(
        'button',
        {
          type: 'button',
          style: btnSecondaryStyle,
          onClick: function () {
            hostSdk.notify(dict.toastSent, 'success');
          },
        },
        dict.sendToast
      ),
      h(
        'div',
        {
          style: {
            fontFamily: 'var(--font-mono)',
            fontSize: '10px',
            color: 'var(--text-muted)',
            display: 'flex',
            justifyContent: 'space-between',
            borderTop: '1px solid var(--border-subtle)',
            paddingTop: '8px',
          },
        },
        h('span', null, dict.envLabel),
        h(
          'span',
          null,
          env.shellMode.toUpperCase() +
            ' · ' +
            env.theme.toUpperCase() +
            ' · ' +
            env.locale.toUpperCase() +
            ' · SDK ' +
            hostSdk.sdkVersion
        )
      )
    );
  }

  sdk.registerPlugin({
    id: PLUGIN_ID,
    name: 'Field Telemetry Demo',
    version: '1.0.0',
    title: {
      pl: COPY.pl.title,
      en: COPY.en.title,
    },
    iconName: 'activity',
    order: 110,
    placement: {
      desktop: 'floating',
      mobile: 'right_drawer',
    },
    PanelComponent: FieldTelemetryPanel,
  });
})();
