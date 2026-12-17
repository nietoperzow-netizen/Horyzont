'use client';

import React, { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type * as maplibregl from 'maplibre-gl';
import {
  AlertCircle,
  Download,
  Eye,
  EyeOff,
  Link2,
  Maximize2,
  Square,
  Trash2,
  Upload,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { PanelFrame } from '@/components/panels/PanelFrame';
import { useI18n } from '@/lib/i18n';
import { browserPmtilesStorage } from '@/lib/pmtiles/browserStorageAdapter';
import {
  downloadFragmentAsPmtiles,
  downloadRemotePmtilesPack,
  estimateFragmentStats,
  importLocalPmtilesFile,
  MAX_FRAGMENT_TILES,
  normalizeBounds,
  ZOOM_PRESETS,
  type ZoomPreset,
} from '@/lib/pmtiles/tileFragmentDownloader';
import type { PmtilesBounds, PmtilesSourceMode } from '@/lib/pmtiles/types';
import { usePmtilesStore } from './pmtilesStore';

interface PmtilesFloatingPanelProps {
  open: boolean;
  onClose: () => void;
  map: maplibregl.Map | null;
  portalHost?: HTMLElement | null;
  embedded?: boolean;
}

function formatMb(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  return mb < 0.1 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${mb.toFixed(1)} MB`;
}

export function PmtilesFloatingPanel({
  open,
  onClose,
  map,
  portalHost = null,
  embedded = false,
}: PmtilesFloatingPanelProps) {
  const { t } = useI18n();
  const mode = usePmtilesStore((s) => s.mode);
  const packs = usePmtilesStore((s) => s.packs);
  const roiDrawActive = usePmtilesStore((s) => s.roiDrawActive);
  const selectedBounds = usePmtilesStore((s) => s.selectedBounds);
  const downloadProgress = usePmtilesStore((s) => s.downloadProgress);
  const errorMsg = usePmtilesStore((s) => s.errorMsg);

  const setMode = usePmtilesStore((s) => s.setMode);
  const setRoiDrawActive = usePmtilesStore((s) => s.setRoiDrawActive);
  const setSelectedBounds = usePmtilesStore((s) => s.setSelectedBounds);
  const setDownloadProgress = usePmtilesStore((s) => s.setDownloadProgress);
  const setErrorMsg = usePmtilesStore((s) => s.setErrorMsg);
  const refreshPacks = usePmtilesStore((s) => s.refreshPacks);
  const togglePackEnabled = usePmtilesStore((s) => s.togglePackEnabled);
  const deletePack = usePmtilesStore((s) => s.deletePack);

  const [regionName, setRegionName] = useState('');
  const [presetId, setPresetId] = useState<ZoomPreset['id']>('tactical');
  const [includeBasemap, setIncludeBasemap] = useState(true);
  const [includeDem, setIncludeDem] = useState(true);
  const [remoteModeOpen, setRemoteModeOpen] = useState(false);
  const [remoteUrl, setRemoteUrl] = useState('');
  const [extractBoundsOnly, setExtractBoundsOnly] = useState(true);

  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activePreset = useMemo(
    () => ZOOM_PRESETS.find((p) => p.id === presetId) ?? ZOOM_PRESETS[1],
    [presetId]
  );

  const estimate = useMemo(() => {
    if (!selectedBounds) return null;
    return estimateFragmentStats({
      bounds: selectedBounds,
      minZoom: activePreset.minZoom,
      maxZoom: activePreset.maxZoom,
      includeBasemap,
      includeDem,
    });
  }, [selectedBounds, activePreset, includeBasemap, includeDem]);

  const handleUseViewport = () => {
    if (!map) return;
    const b = map.getBounds();
    setSelectedBounds(
      normalizeBounds({
        minLon: b.getWest(),
        minLat: b.getSouth(),
        maxLon: b.getEast(),
        maxLat: b.getNorth(),
      })
    );
    setRoiDrawActive(false);
    setErrorMsg(null);
  };

  const handleDownloadFragment = async () => {
    let targetBounds: PmtilesBounds | null = selectedBounds;
    if (!targetBounds && map) {
      const b = map.getBounds();
      targetBounds = normalizeBounds({
        minLon: b.getWest(),
        minLat: b.getSouth(),
        maxLon: b.getEast(),
        maxLat: b.getNorth(),
      });
      setSelectedBounds(targetBounds);
    }
    if (!targetBounds || (!includeBasemap && !includeDem)) return;

    const controller = new AbortController();
    abortRef.current = controller;
    setErrorMsg(null);

    try {
      await downloadFragmentAsPmtiles({
        name: regionName,
        bounds: targetBounds,
        minZoom: activePreset.minZoom,
        maxZoom: activePreset.maxZoom,
        includeBasemap,
        includeDem,
        signal: controller.signal,
        onProgress: (p) => setDownloadProgress(p),
      });
      await refreshPacks();
      setRegionName('');
      if (mode === 'online') {
        setMode('hybrid');
      }
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setErrorMsg(t('pmtiles.downloadError'));
      }
    } finally {
      abortRef.current = null;
      setDownloadProgress(null);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    try {
      await importLocalPmtilesFile(file);
      await refreshPacks();
      if (mode === 'online') {
        setMode('hybrid');
      }
    } catch {
      setErrorMsg(t('pmtiles.invalidFileError'));
    }
  };

  const handleRemoteFetch = async () => {
    if (!remoteUrl.trim()) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setErrorMsg(null);
    try {
      await downloadRemotePmtilesPack({
        url: remoteUrl,
        name: regionName || undefined,
        bounds: selectedBounds,
        minZoom: activePreset.minZoom,
        maxZoom: activePreset.maxZoom,
        extractBoundsOnly: extractBoundsOnly && selectedBounds !== null,
        signal: controller.signal,
        onProgress: (p) => setDownloadProgress(p),
      });
      await refreshPacks();
      setRemoteUrl('');
      setRemoteModeOpen(false);
      if (mode === 'online') {
        setMode('hybrid');
      }
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setErrorMsg(t('pmtiles.downloadError'));
      }
    } finally {
      abortRef.current = null;
      setDownloadProgress(null);
    }
  };

  const handleExportPack = async (id: string, name: string) => {
    const bytes = await browserPmtilesStorage.exportBytes(id);
    if (!bytes) return;
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const blob = new Blob([copy], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name.replace(/[^a-zA-Z0-9._-]+/g, '_')}.pmtiles`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (!open) return null;

  const modes: Array<{ id: PmtilesSourceMode; label: string }> = [
    { id: 'online', label: t('pmtiles.modes.online') },
    { id: 'hybrid', label: t('pmtiles.modes.hybrid') },
    { id: 'offline', label: t('pmtiles.modes.offline') },
  ];

  const tooManyTiles = Boolean(
    estimate &&
      (estimate.basemapTiles > MAX_FRAGMENT_TILES ||
        estimate.demTiles > MAX_FRAGMENT_TILES)
  );
  const isBusy = downloadProgress !== null;

  const panelNode = (
    <div
      className={
        embedded
          ? 'relative h-full min-h-0 w-full flex flex-col'
          : 'pointer-events-auto absolute bottom-3 left-3 right-3 sm:left-auto sm:right-[96px] sm:top-3 sm:bottom-auto sm:w-[344px] z-30 max-h-[68vh] sm:max-h-[calc(100%-24px)] flex flex-col'
      }
    >
      <PanelFrame
        panelId="pmtiles-offline"
        variant={embedded ? 'docked' : 'floating'}
        title={t('pmtiles.title')}
        subtitle={`${packs.length} ${t('pmtiles.packsUnit')}`}
        headerIcon={
          mode === 'offline' ? (
            <WifiOff className="w-3.5 h-3.5 text-[var(--semantic-amber)]" />
          ) : (
            <Wifi className="w-3.5 h-3.5" />
          )
        }
        onClose={embedded ? undefined : onClose}
        closeLabel={t('app.closeLabel')}
        bodyClassName="p-3 space-y-3 overflow-y-auto"
      >
        {/* Source mode selector */}
        <section className="space-y-1.5">
          <div className="text-[10px] font-mono uppercase tracking-[0.06em] text-[var(--text-muted)]">
            {t('pmtiles.modeLabel')}
          </div>
          <div className="grid grid-cols-3 gap-1 p-0.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)]">
            {modes.map((m) => {
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`min-h-[44px] md:min-h-[34px] px-2 rounded-[4px] text-[11px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] leading-snug text-[var(--text-muted)]">
            {t(`pmtiles.modeHints.${mode}`)}
          </p>
        </section>

        {/* Regional fragment downloader */}
        <section className="p-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] space-y-2.5">
          <div className="text-[10px] font-mono uppercase tracking-[0.06em] text-[var(--text-muted)]">
            {t('pmtiles.fragmentSectionTitle')}
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={handleUseViewport}
              className="min-h-[44px] md:min-h-[36px] px-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] text-[11px] font-medium text-[var(--text-primary)] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t('pmtiles.useViewportBtn')}</span>
            </button>
            <button
              type="button"
              onClick={() => setRoiDrawActive(!roiDrawActive)}
              aria-pressed={roiDrawActive}
              className={`min-h-[44px] md:min-h-[36px] px-2.5 rounded-[6px] border text-[11px] font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                roiDrawActive
                  ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                  : 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)]'
              }`}
            >
              <Square className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t('pmtiles.drawRegionBtn')}</span>
            </button>
          </div>

          <input
            type="text"
            value={regionName}
            onChange={(e) => setRegionName(e.target.value)}
            placeholder={t('pmtiles.regionNamePlaceholder')}
            className="w-full min-h-[44px] md:min-h-[34px] px-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)]"
          />

          <div className="grid grid-cols-3 gap-1">
            {ZOOM_PRESETS.map((p) => {
              const active = presetId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPresetId(p.id)}
                  className={`min-h-[44px] md:min-h-[32px] px-1.5 rounded-[6px] border font-mono tabular-nums text-[11px] cursor-pointer transition-colors ${
                    active
                      ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-semibold'
                      : 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  z{p.minZoom}–{p.maxZoom}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 text-[11px] text-[var(--text-primary)]">
            <label className="flex items-center gap-2 min-h-[44px] md:min-h-[28px] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeBasemap}
                onChange={(e) => setIncludeBasemap(e.target.checked)}
                className="w-4 h-4 accent-[var(--accent-primary)]"
              />
              <span>{t('pmtiles.includeBasemap')}</span>
            </label>
            <label className="flex items-center gap-2 min-h-[44px] md:min-h-[28px] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeDem}
                onChange={(e) => setIncludeDem(e.target.checked)}
                className="w-4 h-4 accent-[var(--accent-primary)]"
              />
              <span>{t('pmtiles.includeDem')}</span>
            </label>
          </div>

          {estimate && (
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[var(--text-secondary)] border-t border-[var(--border-subtle)] pt-2">
              <span>
                {estimate.totalTiles} {t('pmtiles.tilesUnit')} · ~{estimate.estimatedMb} MB
              </span>
              {tooManyTiles && (
                <span className="text-[var(--semantic-red)]">
                  {t('pmtiles.limitExceeded')}
                </span>
              )}
            </div>
          )}

          {isBusy && downloadProgress ? (
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[var(--text-primary)]">
                <span>
                  {downloadProgress.stage === 'dem'
                    ? t('pmtiles.downloadingDem')
                    : downloadProgress.stage === 'remote'
                      ? t('pmtiles.downloadingRemote')
                      : t('pmtiles.downloadingBasemap')}
                </span>
                <span>
                  {downloadProgress.done}/{downloadProgress.total}
                </span>
              </div>
              <div className="w-full h-1.5 rounded-[4px] bg-[var(--surface-primary)] overflow-hidden">
                <div
                  className="h-full bg-[var(--accent-primary)] transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round(
                        (downloadProgress.done / Math.max(1, downloadProgress.total)) *
                          100
                      )
                    )}%`,
                  }}
                />
              </div>
              <button
                type="button"
                onClick={() => abortRef.current?.abort()}
                className="w-full min-h-[44px] md:min-h-[34px] px-3 rounded-[6px] border border-[var(--semantic-red)] text-[var(--semantic-red)] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>{t('pmtiles.cancelDownloadBtn')}</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={(!includeBasemap && !includeDem) || tooManyTiles}
              onClick={handleDownloadFragment}
              className="w-full min-h-[44px] md:min-h-[36px] px-3 rounded-[6px] bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] disabled:opacity-45 text-xs font-medium flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t('pmtiles.downloadFragmentBtn')}</span>
            </button>
          )}
        </section>

        {/* Local .pmtiles import & remote URL / subset */}
        <section className="space-y-2">
          <div className="text-[10px] font-mono uppercase tracking-[0.06em] text-[var(--text-muted)]">
            {t('pmtiles.importSectionTitle')}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] md:min-h-[36px] px-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] text-[11px] font-medium text-[var(--text-primary)] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
            >
              <Upload className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t('pmtiles.importFileBtn')}</span>
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => setRemoteModeOpen((v) => !v)}
              aria-expanded={remoteModeOpen}
              className="min-h-[44px] md:min-h-[36px] px-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] text-[11px] font-medium text-[var(--text-primary)] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
            >
              <Link2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t('pmtiles.fromUrlBtn')}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pmtiles"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>

          {remoteModeOpen && (
            <div className="p-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] space-y-2">
              <input
                type="url"
                value={remoteUrl}
                onChange={(e) => setRemoteUrl(e.target.value)}
                placeholder="https://.../region.pmtiles"
                className="w-full min-h-[44px] md:min-h-[34px] px-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-xs font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-strong)]"
              />
              {selectedBounds && (
                <label className="flex items-center gap-2 min-h-[44px] md:min-h-[28px] text-[11px] text-[var(--text-secondary)] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={extractBoundsOnly}
                    onChange={(e) => setExtractBoundsOnly(e.target.checked)}
                    className="w-4 h-4 accent-[var(--accent-primary)]"
                  />
                  <span>{t('pmtiles.extractSelectedBoundsOnly')}</span>
                </label>
              )}
              <button
                type="button"
                disabled={!remoteUrl.trim() || isBusy}
                onClick={handleRemoteFetch}
                className="w-full min-h-[44px] md:min-h-[34px] px-3 rounded-[6px] bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] disabled:opacity-45 text-xs font-medium cursor-pointer"
              >
                {t('pmtiles.downloadRemoteBtn')}
              </button>
            </div>
          )}
        </section>

        {errorMsg && (
          <div className="p-2 rounded-[6px] border border-[var(--semantic-red)]/50 bg-[var(--semantic-red)]/10 text-[11px] text-[var(--semantic-red)] flex items-center gap-2">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Saved read-only packs catalog */}
        <section className="space-y-1.5">
          <div className="text-[10px] font-mono uppercase tracking-[0.06em] text-[var(--text-muted)]">
            {t('pmtiles.savedPacksTitle')}
          </div>
          {packs.length === 0 ? (
            <p className="text-[11px] text-[var(--text-muted)] p-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)]">
              {t('pmtiles.emptyPacksHint')}
            </p>
          ) : (
            <div className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] divide-y divide-[var(--border-subtle)] overflow-hidden">
              {packs.map((pack) => (
                <div
                  key={pack.id}
                  className="px-2.5 py-2 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                      {pack.name}
                    </div>
                    <div className="text-[10px] font-mono tabular-nums text-[var(--text-muted)] truncate">
                      {pack.kind === 'dem'
                        ? t('pmtiles.kindDem')
                        : pack.tileFormat === 'mvt'
                          ? t('pmtiles.formatVector')
                          : t('pmtiles.kindBasemap')}{' '}
                      · z{pack.minZoom}–{pack.maxZoom} · {formatMb(pack.sizeBytes)}
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => togglePackEnabled(pack.id)}
                      aria-label={t('pmtiles.togglePackAria')}
                      className="min-w-[44px] min-h-[44px] md:min-w-[32px] md:min-h-[32px] rounded-[6px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer"
                    >
                      {pack.enabled ? (
                        <Eye className="w-3.5 h-3.5 text-[var(--semantic-green)]" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportPack(pack.id, pack.name)}
                      aria-label={t('pmtiles.exportPackAria')}
                      className="min-w-[44px] min-h-[44px] md:min-w-[32px] md:min-h-[32px] rounded-[6px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deletePack(pack.id)}
                      aria-label={t('pmtiles.deletePackAria')}
                      className="min-w-[44px] min-h-[44px] md:min-w-[32px] md:min-h-[32px] rounded-[6px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--semantic-red)] hover:bg-[var(--surface-hover)] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </PanelFrame>
    </div>
  );

  if (portalHost) {
    return createPortal(panelNode, portalHost);
  }
  return panelNode;
}
