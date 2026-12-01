'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  FileCode2,
  FileJson2,
  FileText,
  Folder,
  FolderOpen,
  Lock,
  RefreshCw,
  Save,
  X,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { triggerTextDownload } from '@/lib/formats/jsonBundle';
import type { VirtualWorkspaceNode } from '@/lib/workspace/virtualWorkspace';
import { PanelFrame } from './panels/PanelFrame';

interface WorkspaceTreePanelProps {
  rootNode: VirtualWorkspaceNode;
  operationId: string;
  diskPickerSupported: boolean;
  connectedFolderName: string | null;
  lastDiskSyncAt: string | null;
  onConnectFolder: () => Promise<void>;
  onSaveToDisk: () => Promise<{ ok: boolean; count?: number }>;
  onLoadLayersFromDisk: () => Promise<{ ok: boolean; count: number }>;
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
  diskPickerSupported,
  connectedFolderName,
  lastDiskSyncAt,
  onConnectFolder,
  onSaveToDisk,
  onLoadLayersFromDisk,
  onClosePanel,
}: WorkspaceTreePanelProps) {
  const { t } = useI18n();
  const [selectedFileId, setSelectedFileId] = useState<string>('file-horizon-config');
  const [mobileView, setMobileView] = useState<'tree' | 'preview'>('tree');
  const [collapsedDirs, setCollapsedDirs] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [diskNotice, setDiskNotice] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const [isSyncingDisk, setIsSyncingDisk] = useState(false);

  const selectedFile = useMemo(
    () => findFileById(rootNode, selectedFileId) ?? findFileById(rootNode, 'file-horizon-config'),
    [rootNode, selectedFileId]
  );

  const toggleDir = (dirId: string) => {
    setCollapsedDirs((prev) => ({ ...prev, [dirId]: !prev[dirId] }));
  };

  const handleSelectFile = (node: VirtualWorkspaceNode) => {
    if (node.kind !== 'file') return;
    setSelectedFileId(node.id);
    setMobileView('preview');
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
    const isSelected = !isFolder && selectedFile?.id === node.id;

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

              <span className="font-mono text-[10px] text-[var(--text-subtle)] shrink-0 tabular-nums">
                {node.id === 'root-horizon'
                  ? t('workspace.liveBadge')
                  : node.isEmpty
                    ? t('workspace.emptyBadge')
                    : !node.isActiveEditZone && node.metaLabel
                      ? node.metaLabel
                      : ''}
              </span>
            </button>

            {!isCollapsed && node.children && node.children.length > 0 && (
              <div className="ml-3 pl-4 border-l border-[var(--border-subtle)] space-y-0.5 mt-0.5">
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
            className={`pointer-events-none absolute -left-[22.5px] top-1/2 -translate-y-1/2 w-3 h-4 flex items-center justify-center ${surfaceBgClass}`}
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
          {node.metaLabel && (
            <span className="font-mono text-[10px] text-[var(--text-subtle)] tabular-nums shrink-0">
              {node.metaLabel}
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
      {/* Disk Folder Sync Controls */}
      <div className="shrink-0 px-3.5 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--canvas-bg)] space-y-2">
        {diskPickerSupported ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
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
        ) : (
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

      {/* Responsive Split (Desktop: Tree + Live Read-Only Preview; Mobile: Toggle View) */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
        {/* Tree Column */}
        <div
          className={`${
            mobileView === 'tree' ? 'flex' : 'hidden lg:flex'
          } flex-col w-full lg:w-[295px] shrink-0 lg:border-r border-[var(--border-subtle)] bg-[var(--surface-primary)] min-h-0 overflow-y-auto p-3`}
        >
          {renderTreeNode(rootNode)}
        </div>

        {/* Live Read-Only File Preview Column */}
        <div
          className={`${
            mobileView === 'preview' ? 'flex' : 'hidden lg:flex'
          } flex-1 min-w-0 min-h-0 flex-col bg-[var(--surface-inset)]`}
        >
          {selectedFile ? (
            <>
              <div className="shrink-0 px-3 py-2 border-b border-[var(--border-subtle)] bg-[var(--surface-primary)] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileView('tree')}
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
        </div>
      </div>
    </PanelFrame>
  );
}
