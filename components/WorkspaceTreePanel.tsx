'use client';

import React, { useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileCode2,
  FileJson2,
  FileText,
  Folder,
  FolderCog,
  FolderOpen,
  Lock,
  RefreshCw,
  RotateCcw,
  Save,
  Upload,
  X,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { triggerTextDownload } from '@/lib/formats/jsonBundle';
import { syncService } from '@/lib/sync';
import type { WorkspaceMode } from '@/lib/types/domain';
import type { VirtualWorkspaceNode } from '@/lib/workspace/virtualWorkspace';
import { PanelFrame } from './panels/PanelFrame';

interface WorkspaceTreePanelProps {
  rootNode: VirtualWorkspaceNode;
  operationId: string;
  workspaceMode?: WorkspaceMode;
  diskPickerSupported: boolean;
  connectedFolderName: string | null;
  lastDiskSyncAt: string | null;
  onConnectFolder: () => Promise<void>;
  onSaveToDisk: () => Promise<{ ok: boolean; count?: number }>;
  onLoadLayersFromDisk: () => Promise<{ ok: boolean; count: number }>;
  onOpenHqConfig: () => void;
  onImportJson?: (raw: string) => { ok: boolean };
  onResetDemo?: () => void;
  onClosePanel?: () => void;
}

function findFileById(
  node: VirtualWorkspaceNode,
  targetId: string
): VirtualWorkspaceNode | null {
  if (node.id === targetId && node.kind === 'file') return node;
  if (node.children) {
    for (const child of node.children) {
      const found = findFileById(child, targetId);
      if (found) return found;
    }
  }
  return null;
}

export function WorkspaceTreePanel({
  rootNode,
  operationId,
  workspaceMode = 'hq_create',
  diskPickerSupported,
  connectedFolderName,
  lastDiskSyncAt,
  onConnectFolder,
  onSaveToDisk,
  onLoadLayersFromDisk,
  onOpenHqConfig,
  onImportJson,
  onResetDemo,
  onClosePanel,
}: WorkspaceTreePanelProps) {
  const { t } = useI18n();
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [collapsedDirs, setCollapsedDirs] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [diskNotice, setDiskNotice] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const [isSyncingDisk, setIsSyncingDisk] = useState(false);
  const [isExportingZip, setIsExportingZip] = useState(false);
  const importJsonInputRef = useRef<HTMLInputElement | null>(null);

  const handleImportJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onImportJson) return;
    try {
      const text = await file.text();
      const res = onImportJson(text);
      setDiskNotice({
        kind: res.ok ? 'success' : 'error',
        text: res.ok ? t('workspace.importJsonSuccess') : t('workspace.importJsonError'),
      });
    } catch {
      setDiskNotice({ kind: 'error', text: t('workspace.importJsonError') });
    }
  };

  const handleDownloadZip = async () => {
    setIsExportingZip(true);
    try {
      await syncService.zip.exportWorkspace(rootNode, operationId);
      setDiskNotice({
        kind: 'success',
        text: t('workspace.downloadZipSuccess'),
      });
    } catch {
      setDiskNotice({
        kind: 'error',
        text: t('workspace.diskSyncError'),
      });
    } finally {
      setIsExportingZip(false);
    }
  };

  const selectedFile = useMemo(() => {
    if (!selectedFileId) return null;
    return (
      findFileById(rootNode, selectedFileId) ??
      findFileById(rootNode, 'file-horizon-config')
    );
  }, [rootNode, selectedFileId]);

  const toggleDir = (dirId: string) => {
    setCollapsedDirs((prev) => ({ ...prev, [dirId]: !prev[dirId] }));
  };

  const handleSelectFile = (node: VirtualWorkspaceNode) => {
    if (node.kind !== 'file') return;
    setSelectedFileId(node.id);
    setPreviewOpen(true);
  };

  const handleTogglePreviewDrawer = () => {
    if (previewOpen) {
      setPreviewOpen(false);
    } else {
      if (!selectedFileId) {
        setSelectedFileId('file-horizon-config');
      }
      setPreviewOpen(true);
    }
  };

  const handleCopy = async () => {
    if (!selectedFile?.content || typeof navigator === 'undefined') return;
    try {
      await navigator.clipboard.writeText(selectedFile.content);
      setCopiedId(selectedFile.id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard write unavailable in restricted context
    }
  };

  const handleDownloadFile = () => {
    if (!selectedFile?.content) return;
    triggerTextDownload(
      selectedFile.name,
      selectedFile.content,
      selectedFile.mimeType ?? 'application/json'
    );
  };

  const handleSaveDisk = async () => {
    setIsSyncingDisk(true);
    try {
      const res = await onSaveToDisk();
      setDiskNotice({
        kind: res.ok ? 'success' : 'error',
        text: res.ok ? t('workspace.diskSyncSuccess') : t('workspace.diskSyncError'),
      });
    } finally {
      setIsSyncingDisk(false);
    }
  };

  const handleLoadDisk = async () => {
    setIsSyncingDisk(true);
    try {
      const res = await onLoadLayersFromDisk();
      if (!res.ok) {
        setDiskNotice({ kind: 'error', text: t('workspace.diskSyncError') });
      } else if (res.count === 0) {
        setDiskNotice({ kind: 'error', text: t('workspace.diskLoadEmpty') });
      } else {
        setDiskNotice({
          kind: 'success',
          text: `${t('workspace.diskLoadSuccess')} (${res.count})`,
        });
      }
    } finally {
      setIsSyncingDisk(false);
    }
  };

  const renderFileIcon = (node: VirtualWorkspaceNode) => {
    const dimClass = node.readonly ? 'opacity-55' : '';
    if (node.name.endsWith('.md')) {
      return (
        <FileText
          className={`w-3.5 h-3.5 shrink-0 text-[var(--status-clear)] ${dimClass}`}
        />
      );
    }
    if (node.name.endsWith('.geojson')) {
      return (
        <FileCode2
          className={`w-3.5 h-3.5 shrink-0 text-[var(--accent-cyan)] ${dimClass}`}
        />
      );
    }
    return (
      <FileJson2
        className={`w-3.5 h-3.5 shrink-0 text-[var(--text-muted)] ${dimClass}`}
      />
    );
  };

  const renderTreeNode = (
    node: VirtualWorkspaceNode,
    surfaceBgClass = 'bg-[var(--surface-primary)]'
  ): React.ReactNode => {
    const isFolder = node.kind === 'folder';
    const isCollapsed = Boolean(collapsedDirs[node.id]);
    const isSelected = !isFolder && previewOpen && selectedFile?.id === node.id;

    if (isFolder) {
      const childSurfaceBgClass = node.isActiveEditZone
        ? 'bg-[var(--canvas-bg)]'
        : surfaceBgClass;

      return (
        <div key={node.id} className={node.isActiveEditZone ? 'my-1.5' : ''}>
          <div
            className={
              node.isActiveEditZone
                ? 'border border-[var(--border-strong)] rounded-[6px] p-2 bg-[var(--canvas-bg)]'
                : ''
            }
          >
            {node.isActiveEditZone && (
              <div className="flex items-center justify-between gap-2 px-1.5 pb-1 text-[10px] font-mono font-medium uppercase tracking-[0.06em] text-[var(--text-primary)]">
                <span className="truncate">{t('workspace.activeEditZone')}</span>
                {node.metaLabel && (
                  <span className="text-[var(--text-muted)] tabular-nums shrink-0">
                    {node.metaLabel}
                  </span>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => toggleDir(node.id)}
              className="w-full min-h-[44px] md:min-h-0 md:py-1.5 px-1.5 rounded-[6px] flex items-center justify-between gap-2 text-left hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-1.5 min-w-0">
                {!node.isEmpty ? (
                  isCollapsed ? (
                    <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
                  )
                ) : (
                  <span className="w-3.5 shrink-0" aria-hidden="true" />
                )}
                {isCollapsed || node.isEmpty ? (
                  <Folder className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" />
                ) : (
                  <FolderOpen className="w-3.5 h-3.5 shrink-0 text-[var(--text-primary)]" />
                )}
                <span
                  className={`font-mono text-xs truncate ${
                    node.readonly || node.isEmpty
                      ? 'text-[var(--text-subtle)]'
                      : 'text-[var(--text-primary)] font-medium'
                  }`}
                >
                  {node.name}
                </span>
              </span>

              <span className="font-mono text-[10px] text-[var(--text-subtle)] shrink-0 tabular-nums flex items-center gap-1.5">
                {node.syncDirection && (
                  <span
                    className={
                      node.syncDirection === 'upload'
                        ? 'text-[var(--status-clear)]'
                        : 'text-[var(--text-subtle)]'
                    }
                  >
                    {node.syncDirection === 'upload'
                      ? t('workspace.uploadTag')
                      : t('workspace.downloadTag')}
                  </span>
                )}
                <span>
                  {node.id === 'root-horizon'
                    ? t('workspace.liveBadge')
                    : node.isEmpty
                      ? t('workspace.emptyBadge')
                      : !node.isActiveEditZone && node.metaLabel
                        ? node.metaLabel
                        : ''}
                </span>
              </span>
            </button>

            {!isCollapsed && node.children && node.children.length > 0 && (
              <div className="ml-2.5 pl-3.5 border-l border-[var(--border-subtle)] space-y-0.5 mt-0.5">
                {node.children.map((child) =>
                  renderTreeNode(child, childSurfaceBgClass)
                )}
              </div>
            )}
          </div>
        </div>
      );
    }

    return (
      <div key={node.id} className="relative">
        {node.readonly && (
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -left-[20.5px] top-1/2 -translate-y-1/2 w-3 h-4 flex items-center justify-center ${surfaceBgClass}`}
          >
            <Lock className="w-2.5 h-2.5 text-[var(--text-subtle)]" />
          </span>
        )}
        <button
          type="button"
          onClick={() => handleSelectFile(node)}
          className={`w-full min-h-[44px] md:min-h-0 md:py-1.5 px-2 rounded-[6px] flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
            isSelected
              ? 'bg-[var(--surface-hover)] font-medium'
              : 'hover:bg-[var(--surface-hover)]/70'
          }`}
        >
          <span className="flex items-center gap-1.5 min-w-0">
            {renderFileIcon(node)}
            <span
              className={`font-mono text-xs truncate ${
                node.readonly
                  ? isSelected
                    ? 'text-[var(--text-muted)]'
                    : 'text-[var(--text-subtle)]'
                  : 'text-[var(--text-primary)]'
              }`}
            >
              {node.name}
            </span>
          </span>
          {(node.syncStatus || node.syncDirection || node.metaLabel) && (
            <span className="font-mono text-[10px] tabular-nums shrink-0 flex items-center gap-1.5">
              {node.immutable && (
                <span className="text-[var(--text-subtle)]">HQ</span>
              )}
              {node.syncDirection && (!node.immutable || workspaceMode === 'hq_create') && (
                <span
                  className={
                    node.syncDirection === 'upload'
                      ? 'text-[var(--status-clear)]'
                      : 'text-[var(--text-subtle)]'
                  }
                >
                  {node.syncDirection === 'upload'
                    ? t('workspace.uploadTag')
                    : t('workspace.downloadTag')}
                </span>
              )}
              {node.syncStatus && (
                <span
                  className={
                    node.syncStatus === 'draft' || node.syncStatus === 'synced'
                      ? 'text-[var(--status-clear)]'
                      : node.syncStatus === 'modified'
                        ? 'text-[var(--status-warning)]'
                        : 'text-[var(--text-subtle)]'
                  }
                >
                  {node.syncStatus === 'draft'
                    ? t('workspace.statusDraft')
                    : node.syncStatus === 'modified'
                      ? t('workspace.statusModified')
                      : node.syncStatus === 'synced'
                        ? t('workspace.statusSynced')
                        : t('workspace.statusLocal')}
                </span>
              )}
              {node.metaLabel && (
                <span className="text-[var(--text-subtle)]">{node.metaLabel}</span>
              )}
            </span>
          )}
        </button>
      </div>
    );
  };

  return (
    <PanelFrame
      panelId="workspace"
      title={t('workspace.title')}
      scrollable={false}
      bodyClassName="flex-1 min-h-0 flex flex-col"
      headerRight={
        <div className="flex items-center gap-2">
          <span className="hidden sm:inline font-mono text-[11px] text-[var(--text-muted)]">
            {t('workspace.activeSpacePrefix')}: {operationId}/
          </span>
          {onClosePanel && (
            <button
              type="button"
              onClick={onClosePanel}
              title={t('app.closeLabel')}
              aria-label={t('app.closeLabel')}
              className="min-w-[40px] min-h-[40px] md:min-w-0 md:min-h-0 md:w-7 md:h-7 rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      }
    >
      {/* Disk Folder Sync & HQ Structure Controls */}
      <div className="shrink-0 px-3.5 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--canvas-bg)] space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {workspaceMode === 'hq_create' && (
              <button
                type="button"
                onClick={onOpenHqConfig}
                className="min-h-[40px] md:min-h-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface-primary)] hover:bg-[var(--surface-hover)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
              >
                <FolderCog className="w-3.5 h-3.5" />
                <span>{t('workspace.hqConfigBtn')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={isExportingZip}
              className="min-h-[40px] md:min-h-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface-primary)] hover:bg-[var(--surface-hover)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
            >
              <Download className={`w-3.5 h-3.5 ${isExportingZip ? 'animate-bounce' : ''}`} />
              <span>{t('workspace.downloadZipBtn')}</span>
            </button>

            {diskPickerSupported && (
              <>
                <button
                  type="button"
                  onClick={onConnectFolder}
                  disabled={isSyncingDisk}
                  className="min-h-[40px] md:min-h-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] text-xs text-[var(--text-primary)] cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  <span>{t('workspace.connectFolderBtn')}</span>
                </button>
                {connectedFolderName && (
                  <>
                    <button
                      type="button"
                      onClick={handleSaveDisk}
                      disabled={isSyncingDisk}
                      className="min-h-[40px] md:min-h-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-xs cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{t('workspace.saveFolderBtn')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleLoadDisk}
                      disabled={isSyncingDisk}
                      className="min-h-[40px] md:min-h-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] text-xs text-[var(--text-primary)] cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{t('workspace.loadFolderBtn')}</span>
                    </button>
                  </>
                )}
              </>
            )}

            {onImportJson && (
              <>
                <input
                  ref={importJsonInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportJsonFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => importJsonInputRef.current?.click()}
                  className="min-h-[40px] md:min-h-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] text-xs text-[var(--text-primary)] cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{t('workspace.importJsonBtn')}</span>
                </button>
              </>
            )}

            {onResetDemo && (
              <button
                type="button"
                onClick={onResetDemo}
                className="min-h-[40px] md:min-h-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('workspace.resetScenarioBtn')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={async () => {
                try {
                  await syncService.browserState.clear();
                  if (typeof window !== 'undefined') {
                    window.localStorage.clear();
                    if ('indexedDB' in window && window.indexedDB.databases) {
                      const dbs = await window.indexedDB.databases();
                      for (const db of dbs) {
                        if (db.name) window.indexedDB.deleteDatabase(db.name);
                      }
                    }
                  }
                  setDiskNotice({
                    kind: 'success',
                    text: t('workspace.resetBrowserStateSuccess'),
                  });
                  setTimeout(() => {
                    if (typeof window !== 'undefined') {
                      window.location.reload();
                    }
                  }, 400);
                } catch {
                  setDiskNotice({
                    kind: 'error',
                    text: t('workspace.diskSyncError'),
                  });
                }
              }}
              className="min-h-[44px] md:min-h-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] border border-[var(--status-blocked)]/40 bg-[var(--status-blocked)]/10 hover:bg-[var(--status-blocked)]/20 text-xs font-medium text-[var(--status-blocked)] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t('workspace.resetBrowserStateBtn')}</span>
            </button>
          </div>

          {connectedFolderName && (
            <div className="text-[11px] font-mono text-[var(--text-muted)] flex items-center gap-1.5 tabular-nums">
              <span>
                {t('workspace.connectedFolderLabel')}: {connectedFolderName}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {t('workspace.lastSyncLabel')}:{' '}
                {lastDiskSyncAt
                  ? lastDiskSyncAt.slice(11, 19)
                  : t('workspace.notSyncedYet')}
              </span>
            </div>
          )}
        </div>

        {!diskPickerSupported && (
          <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
            {t('workspace.diskUnsupportedHint')}
          </p>
        )}

        {diskNotice && (
          <div
            className={`text-[11px] font-mono ${
              diskNotice.kind === 'error'
                ? 'text-[var(--status-blocked)]'
                : 'text-[var(--status-clear)]'
            }`}
          >
            {diskNotice.text}
          </div>
        )}
      </div>

      {/* Tree Column + Slide-out File Preview Drawer */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
        {/* Tree Column */}
        <div
          className={`${
            previewOpen ? 'hidden lg:flex' : 'flex'
          } flex-col w-full flex-1 min-w-0 bg-[var(--surface-primary)] min-h-0 overflow-y-auto p-3.5`}
        >
          {renderTreeNode(rootNode)}
        </div>

        {/* Desktop Right-Edge Hint Arrow when Preview Drawer is Collapsed */}
        {!previewOpen && (
          <button
            type="button"
            onClick={handleTogglePreviewDrawer}
            title={t('workspace.openPreviewHint')}
            aria-label={t('workspace.openPreviewHint')}
            className="hidden lg:flex absolute top-1/2 -right-6 -translate-y-1/2 w-6 h-16 rounded-r-[6px] border border-l-0 border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] items-center justify-center shadow-[var(--ring-card)] z-30 transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        )}

        {/* Slide-Out Live Read-Only File Preview Drawer */}
        {previewOpen && (
          <motion.div
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="flex-1 min-w-0 min-h-0 flex flex-col bg-[var(--surface-inset)] lg:absolute lg:top-0 lg:bottom-0 lg:left-full lg:w-[460px] xl:w-[540px] lg:max-w-[calc(100vw-540px)] z-30 lg:border-r border-[var(--border-subtle)] lg:shadow-[var(--shadow-popover)]"
          >
            {/* Desktop Right-Edge Collapse Handle */}
            <button
              type="button"
              onClick={handleTogglePreviewDrawer}
              title={t('workspace.closePreviewHint')}
              aria-label={t('workspace.closePreviewHint')}
              className="hidden lg:flex absolute top-1/2 -right-6 -translate-y-1/2 w-6 h-16 rounded-r-[6px] border border-l-0 border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] items-center justify-center shadow-[var(--ring-card)] z-30 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {selectedFile ? (
              <>
                <div className="shrink-0 px-3 py-2 border-b border-[var(--border-subtle)] bg-[var(--surface-primary)] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => setPreviewOpen(false)}
                      className="lg:hidden min-h-[44px] px-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] text-xs text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>{t('workspace.backToTreeBtn')}</span>
                    </button>
                    <span className="font-mono text-xs text-[var(--text-primary)] truncate">
                      {selectedFile.path}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="flex items-center gap-1 font-mono text-[11px] text-[var(--text-muted)]">
                      <Lock className="w-3 h-3" />
                      <span>{t('workspace.readonlyBadge')}</span>
                    </span>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="min-h-[36px] md:min-h-0 flex items-center gap-1 px-2 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] text-[11px] font-mono text-[var(--text-primary)] cursor-pointer"
                    >
                      {copiedId === selectedFile.id ? (
                        <Check className="w-3 h-3 text-[var(--status-clear)]" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>
                        {copiedId === selectedFile.id
                          ? t('workspace.copiedBtn')
                          : t('workspace.copyBtn')}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadFile}
                      className="min-h-[36px] md:min-h-0 flex items-center gap-1 px-2 py-1 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-[11px] font-mono cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      <span>{t('workspace.downloadFileBtn')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewOpen(false)}
                      title={t('workspace.closePreviewHint')}
                      aria-label={t('workspace.closePreviewHint')}
                      className="hidden lg:flex w-7 h-7 rounded-[6px] items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex-1 min-h-0 overflow-auto p-3.5">
                  <pre className="font-mono text-[11px] leading-relaxed text-[var(--text-secondary)] whitespace-pre select-text tabular-nums">
                    {selectedFile.content}
                  </pre>
                </div>
              </>
            ) : (
              <div className="p-6 text-xs text-[var(--text-muted)] text-center">
                {t('workspace.selectFileHint')}
              </div>
            )}
          </motion.div>
        )}
      </div>
    </PanelFrame>
  );
}
