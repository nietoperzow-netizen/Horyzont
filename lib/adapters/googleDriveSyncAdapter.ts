/**
 * Google Drive Client-Side Sync Adapter for Horyzont / Horizon.
 *
 * Designed for static / serverless deployment on Vercel:
 * - Reads NEXT_PUBLIC_GOOGLE_CLIENT_ID from environment variables (no secret keys in client).
 * - Uses Google Identity Services (GIS) token client popup flow directly in the browser.
 * - Stores access tokens purely in RAM memory cache (never in localStorage/cookies).
 * - Manages .horizon root directory inside user-selected target folder (or Google Drive root).
 * - Supports HQ full workspace sync and Field Join selective single-operation pull/push.
 */

import {
  createDefaultOperationManifest,
  normalizeOperationManifest,
} from '@/lib/operation/operationManifest';
import { normalizeOperationRoster } from '@/lib/operation/roster';
import type {
  RemoteLayerFilePayload,
  RemotePoiFilePayload,
} from '@/lib/operation/syncMerge';
import type {
  OperationManifest,
  OperationRosterDocument,
  WorkspaceMode,
} from '@/lib/types/domain';

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: {
              access_token?: string;
              error?: string;
              error_description?: string;
            }) => void;
            error_callback?: (err: unknown) => void;
          }) => {
            requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
          };
          revoke: (token: string, done?: () => void) => void;
        };
      };
      picker?: {
        ViewId: {
          FOLDERS: string;
        };
        Action: {
          PICKED: string;
          CANCEL: string;
        };
        DocsView: new (viewId?: string) => {
          setIncludeFolders: (include: boolean) => unknown;
          setSelectFolderEnabled: (enabled: boolean) => unknown;
          setMimeTypes: (types: string) => unknown;
        };
        PickerBuilder: new () => {
          addView: (view: unknown) => unknown;
          setOAuthToken: (token: string) => unknown;
          setCallback: (cb: (data: GooglePickerResponse) => void) => unknown;
          build: () => {
            setVisible: (visible: boolean) => void;
          };
        };
      };
    };
    gapi?: {
      load: (module: string, cb: () => void) => void;
    };
  }
}

interface GooglePickerResponse {
  action: string;
  docs?: Array<{
    id: string;
    name: string;
    mimeType: string;
  }>;
}

let cachedAccessToken: string | null = null;
let cachedUserEmail: string | null = null;

export function getGoogleClientId(): string {
  if (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID) {
    return process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID.trim();
  }
  return '';
}

export function isGoogleDriveConfigured(): boolean {
  return Boolean(getGoogleClientId());
}

export function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export function getCachedGoogleUser(): { token: string | null; email: string | null } {
  return {
    token: cachedAccessToken,
    email: cachedUserEmail,
  };
}

/**
 * Extracts Google Drive folder ID from a link or returns trimmed ID
 * Handles:
 * - https://drive.google.com/drive/folders/1AbCdEfGhIjKlMn
 * - https://drive.google.com/drive/u/0/folders/1AbCdEfGhIjKlMn
 * - ?id=1AbCdEfGhIjKlMn
 * - bare ID
 */
export function parseDriveFolderId(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';

  const folderUrlMatch = trimmed.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (folderUrlMatch && folderUrlMatch[1]) {
    return folderUrlMatch[1];
  }

  const idParamMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idParamMatch && idParamMatch[1]) {
    return idParamMatch[1];
  }

  return trimmed;
}

export async function fetchDriveFolderName(folderId: string): Promise<string | null> {
  const cleanId = parseDriveFolderId(folderId);
  if (!cleanId) return null;

  const token = cachedAccessToken;
  if (!token || token === 'simulated-token-local') {
    return `Folder (${cleanId.slice(0, 10)}...)`;
  }
  if (isBrowserOffline()) {
    return null;
  }

  try {
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${cleanId}?fields=name,mimeType`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    if (res.ok) {
      const data = await res.json();
      return (data.name as string) || cleanId;
    }
    return null;
  } catch {
    return null;
  }
}

async function loadGoogleGsiScript(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (window.google?.accounts?.oauth2) return true;

  const existingScript = document.querySelector<HTMLScriptElement>(
    'script[src="https://accounts.google.com/gsi/client"]'
  );
  if (existingScript) {
    return new Promise((resolve) => {
      existingScript.addEventListener('load', () => resolve(true), { once: true });
      existingScript.addEventListener('error', () => resolve(false), { once: true });
    });
  }

  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
}

async function loadGooglePickerApi(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (window.google?.picker) return true;

  if (!window.gapi) {
    const script = document.createElement('script');
    script.src = 'https://apis.google.com/js/api.js';
    script.async = true;
    script.defer = true;
    const loaded = await new Promise<boolean>((resolve) => {
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.head.appendChild(script);
    });
    if (!loaded || !window.gapi) return false;
  }

  return new Promise<boolean>((resolve) => {
    try {
      window.gapi!.load('picker', () => {
        resolve(Boolean(window.google?.picker));
      });
    } catch {
      resolve(false);
    }
  });
}

export async function openGoogleFolderPicker(params: {
  onSelect: (folderId: string, folderName: string) => void;
  onError?: (error: string) => void;
}): Promise<void> {
  const token = cachedAccessToken;
  if (!token || token === 'simulated-token-local') {
    params.onError?.('Wymagane aktywne połączenie z kontem Google.');
    return;
  }

  const loaded = await loadGooglePickerApi();
  if (!loaded || !window.google?.picker) {
    params.onError?.('Nie udało się załadować okna wyboru folderu Google Picker.');
    return;
  }

  try {
    const pickerModule = window.google.picker;
    const view = new pickerModule.DocsView(pickerModule.ViewId.FOLDERS);
    view.setIncludeFolders(true);
    view.setSelectFolderEnabled(true);
    view.setMimeTypes('application/vnd.google-apps.folder');

    const builder = new pickerModule.PickerBuilder();
    builder.addView(view);
    builder.setOAuthToken(token);
    builder.setCallback((data: GooglePickerResponse) => {
      if (data.action === pickerModule.Action.PICKED && data.docs && data.docs.length > 0) {
        const picked = data.docs[0];
        params.onSelect(picked.id, picked.name);
      }
    });

    const picker = builder.build();
    picker.setVisible(true);
  } catch (err) {
    params.onError?.(
      err instanceof Error ? err.message : 'Błąd otwarcia Google Picker.'
    );
  }
}

export async function connectGoogleDrive(): Promise<{
  ok: boolean;
  email?: string;
  simulated?: boolean;
  error?: string;
}> {
  const clientId = getGoogleClientId();

  // If no Client ID configured yet on Vercel, fallback to clean simulated mode
  if (!clientId) {
    cachedAccessToken = 'simulated-token-local';
    cachedUserEmail = 'operator.horizon@gmail.com';
    return {
      ok: true,
      email: cachedUserEmail ?? undefined,
      simulated: true,
    };
  }

  const loaded = await loadGoogleGsiScript();
  if (!loaded || !window.google?.accounts?.oauth2) {
    return {
      ok: false,
      error: 'Nie udało się załadować biblioteki logowania Google (GIS).',
    };
  }

  return new Promise((resolve) => {
    try {
      const client = window.google!.accounts!.oauth2!.initTokenClient({
        client_id: clientId,
        scope: 'https://www.googleapis.com/auth/drive.file',
        callback: async (resp) => {
          if (resp.error || !resp.access_token) {
            resolve({
              ok: false,
              error: resp.error_description || resp.error || 'Autoryzacja anulowana.',
            });
            return;
          }

          cachedAccessToken = resp.access_token;

          // Fetch user profile email
          try {
            const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
              headers: { Authorization: `Bearer ${resp.access_token}` },
            });
            if (userRes.ok) {
              const data = await userRes.json();
              cachedUserEmail = data.email || 'operator@gmail.com';
            } else {
              cachedUserEmail = 'zalogowano@google.com';
            }
          } catch {
            cachedUserEmail = 'zalogowano@google.com';
          }

          resolve({
            ok: true,
            email: cachedUserEmail ?? undefined,
            simulated: false,
          });
        },
        error_callback: (err) => {
          resolve({
            ok: false,
            error: typeof err === 'string' ? err : 'Błąd inicjalizacji okna logowania Google.',
          });
        },
      });

      client.requestAccessToken({ prompt: '' });
    } catch (err) {
      resolve({
        ok: false,
        error: err instanceof Error ? err.message : 'Nieoczekiwany błąd logowania Google.',
      });
    }
  });
}

export function disconnectGoogleDrive(): void {
  if (cachedAccessToken && typeof window !== 'undefined' && window.google?.accounts?.oauth2) {
    try {
      window.google.accounts.oauth2.revoke(cachedAccessToken);
    } catch {
      // Ignore revoke errors
    }
  }
  cachedAccessToken = null;
  cachedUserEmail = null;
}

interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
}

async function findOrCreateDriveFolder(
  token: string,
  folderName: string,
  parentFolderId?: string
): Promise<string> {
  const queryParts = [
    `mimeType = 'application/vnd.google-apps.folder'`,
    `name = '${folderName.replace(/'/g, "\\'")}'`,
    'trashed = false',
  ];
  if (parentFolderId && parentFolderId !== 'root') {
    queryParts.push(`'${parentFolderId}' in parents`);
  } else {
    queryParts.push(`'root' in parents`);
  }

  const query = encodeURIComponent(queryParts.join(' and '));
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name,mimeType)`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  if (searchRes.ok) {
    const data = await searchRes.json();
    if (data.files && data.files.length > 0) {
      return (data.files[0] as DriveFileItem).id;
    }
  }

  // Create folder
  const createPayload: { name: string; mimeType: string; parents?: string[] } = {
    name: folderName,
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentFolderId && parentFolderId !== 'root') {
    createPayload.parents = [parentFolderId];
  }

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(createPayload),
  });

  if (!createRes.ok) {
    throw new Error(`Nie udało się utworzyć folderu na Google Drive: ${folderName}`);
  }

  const created = await createRes.json();
  return created.id as string;
}

async function uploadFileToFolder(
  token: string,
  fileName: string,
  content: string,
  folderId: string
): Promise<void> {
  const mimeType = fileName.endsWith('.geojson')
    ? 'application/geo+json'
    : fileName.endsWith('.md')
      ? 'text/markdown'
      : 'application/json';

  const query = encodeURIComponent(
    `'${folderId}' in parents and name = '${fileName.replace(/'/g, "\\'")}' and trashed = false`
  );
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name)`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  let existingFileId: string | null = null;
  if (searchRes.ok) {
    const searchData = await searchRes.json();
    if (searchData.files && searchData.files.length > 0) {
      existingFileId = searchData.files[0].id;
    }
  }

  if (existingFileId) {
    // Update existing file content
    const patchRes = await fetch(
      `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=media`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': mimeType,
        },
        body: content,
      }
    );
    if (!patchRes.ok) {
      throw new Error(`Google Drive upload failed (${patchRes.status}): ${fileName}`);
    }
  } else {
    // Create new file with multipart body
    const boundary = '-------horizon_drive_upload_boundary';
    const metadata = JSON.stringify({
      name: fileName,
      mimeType,
      parents: [folderId],
    });

    const multipartBody =
      `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${metadata}\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: ${mimeType}\r\n\r\n` +
      `${content}\r\n` +
      `--${boundary}--`;

    const postRes = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body: multipartBody,
      }
    );
    if (!postRes.ok) {
      throw new Error(`Google Drive upload failed (${postRes.status}): ${fileName}`);
    }
  }
}

async function findDriveFolderByName(
  token: string,
  folderName: string,
  parentFolderId?: string
): Promise<string | null> {
  const queryParts = [
    `mimeType = 'application/vnd.google-apps.folder'`,
    `name = '${folderName.replace(/'/g, "\\'")}'`,
    'trashed = false',
  ];
  if (parentFolderId && parentFolderId !== 'root') {
    queryParts.push(`'${parentFolderId}' in parents`);
  } else {
    queryParts.push(`'root' in parents`);
  }

  const query = encodeURIComponent(queryParts.join(' and '));
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name,mimeType)`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  if (!searchRes.ok) return null;
  const data = await searchRes.json();
  if (data.files && data.files.length > 0) {
    return (data.files[0] as DriveFileItem).id;
  }
  return null;
}

async function listDriveChildren(
  token: string,
  parentFolderId: string
): Promise<DriveFileItem[]> {
  const parentRef = parentFolderId && parentFolderId !== 'root' ? parentFolderId : 'root';
  const query = encodeURIComponent(`'${parentRef}' in parents and trashed = false`);
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&pageSize=200&fields=files(id,name,mimeType)`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (!res.ok) return [];
  const data = await res.json();
  return (Array.isArray(data.files) ? data.files : []) as DriveFileItem[];
}

async function downloadDriveFileText(
  token: string,
  fileId: string
): Promise<string | null> {
  try {
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

export interface DiscoveredDriveOperation {
  folderId: string;
  folderName: string;
  operationId: string;
  name: string;
  teamCount: number;
  manifest: OperationManifest | null;
  roster: OperationRosterDocument | null;
  isDirectLink?: boolean;
  layerFiles?: RemoteLayerFilePayload[];
}

async function inspectDriveOperationFolder(
  token: string,
  folderId: string,
  folderName: string,
  isDirectLink = false
): Promise<DiscoveredDriveOperation> {
  const children = await listDriveChildren(token, folderId);
  const opFile = children.find((c) => c.name === 'operation.json');
  const rosterFile = children.find((c) => c.name === 'roster.json');

  let manifest: OperationManifest | null = null;
  let roster: OperationRosterDocument | null = null;

  if (opFile) {
    const rawOp = await downloadDriveFileText(token, opFile.id);
    if (rawOp) {
      try {
        manifest = normalizeOperationManifest(
          JSON.parse(rawOp),
          folderName,
          folderName
        );
      } catch {
        manifest = null;
      }
    }
  }

  if (rosterFile) {
    const rawRoster = await downloadDriveFileText(token, rosterFile.id);
    if (rawRoster) {
      try {
        roster =
          normalizeOperationRoster(
            JSON.parse(rawRoster),
            manifest?.operationId ?? folderName
          ) ?? null;
      } catch {
        roster = null;
      }
    }
  }

  const operationId = manifest?.operationId ?? folderName;
  const name = manifest?.name ?? folderName;
  const teamCount = manifest?.opTeams.length ?? 0;

  return {
    folderId,
    folderName,
    operationId,
    name,
    teamCount,
    manifest,
    roster,
    isDirectLink,
  };
}

/**
 * Discovers operations inside `.horizon/operations/` under the specified folder (or root),
 * or recognizes when the pasted link points directly to an operation folder containing operation.json/layers/.
 */
export async function discoverOperationsOnDrive(
  targetFolderOrLinkId?: string
): Promise<{
  ok: boolean;
  operations: DiscoveredDriveOperation[];
  resolvedHorizonFolderId?: string;
  error?: string;
  simulated?: boolean;
}> {
  if (!cachedAccessToken || cachedAccessToken === 'simulated-token-local') {
    await new Promise((r) => setTimeout(r, 450));
    const sampleManifest = createDefaultOperationManifest(
      'beskid-sadecki',
      'Beskid Sądecki'
    );
    return {
      ok: true,
      simulated: true,
      operations: [
        {
          folderId: 'sim-op-beskid-sadecki',
          folderName: 'beskid-sadecki',
          operationId: sampleManifest.operationId,
          name: sampleManifest.name,
          teamCount: sampleManifest.opTeams.length,
          manifest: sampleManifest,
          roster: null,
        },
      ],
    };
  }

  if (isBrowserOffline()) {
    return {
      ok: false,
      operations: [],
      error: 'Browser is offline.',
    };
  }

  try {
    const token = cachedAccessToken;
    const cleanTargetId = targetFolderOrLinkId
      ? parseDriveFolderId(targetFolderOrLinkId)
      : 'root';

    // 1. Inspect selected folder directly
    const directChildren = await listDriveChildren(token, cleanTargetId);
    const hasOpJsonDirectly = directChildren.some((c) => c.name === 'operation.json');
    const hasLayersDirectly = directChildren.some(
      (c) =>
        c.name === 'layers' &&
        c.mimeType === 'application/vnd.google-apps.folder'
    );

    if (hasOpJsonDirectly || hasLayersDirectly) {
      const directName =
        (await fetchDriveFolderName(cleanTargetId)) || 'operacja';
      const op = await inspectDriveOperationFolder(
        token,
        cleanTargetId,
        directName,
        true
      );
      return {
        ok: true,
        operations: [op],
        simulated: false,
      };
    }

    // 2. Check if selected folder IS `.horizon` or contains `.horizon` or `operations`
    let horizonFolderId: string | null = null;
    let operationsFolderId: string | null = null;

    const directOperationsChild = directChildren.find(
      (c) =>
        c.name === 'operations' &&
        c.mimeType === 'application/vnd.google-apps.folder'
    );
    if (directOperationsChild) {
      horizonFolderId = cleanTargetId;
      operationsFolderId = directOperationsChild.id;
    } else {
      const horizonChild = directChildren.find(
        (c) =>
          c.name === '.horizon' &&
          c.mimeType === 'application/vnd.google-apps.folder'
      );
      if (horizonChild) {
        horizonFolderId = horizonChild.id;
        operationsFolderId = await findDriveFolderByName(
          token,
          'operations',
          horizonChild.id
        );
      }
    }

    if (!operationsFolderId) {
      return {
        ok: true,
        operations: [],
        resolvedHorizonFolderId: horizonFolderId ?? undefined,
        simulated: false,
      };
    }

    const opSubfolders = (await listDriveChildren(token, operationsFolderId)).filter(
      (c) => c.mimeType === 'application/vnd.google-apps.folder'
    );

    const discovered: DiscoveredDriveOperation[] = [];
    for (const folder of opSubfolders) {
      const opInfo = await inspectDriveOperationFolder(
        token,
        folder.id,
        folder.name,
        false
      );
      discovered.push(opInfo);
    }

    return {
      ok: true,
      operations: discovered,
      resolvedHorizonFolderId: horizonFolderId ?? undefined,
      simulated: false,
    };
  } catch (err) {
    return {
      ok: false,
      operations: [],
      error:
        err instanceof Error
          ? err.message
          : 'Nie udało się odczytać listy operacji z Google Drive.',
    };
  }
}

async function collectGeoJsonFromDriveLayers(
  token: string,
  folderId: string,
  relativePrefix: string,
  depth = 0
): Promise<RemoteLayerFilePayload[]> {
  if (depth > 4) return [];
  const children = await listDriveChildren(token, folderId);
  const collected: RemoteLayerFilePayload[] = [];

  for (const child of children) {
    if (child.mimeType === 'application/vnd.google-apps.folder') {
      const nested = await collectGeoJsonFromDriveLayers(
        token,
        child.id,
        `${relativePrefix}/${child.name}`,
        depth + 1
      );
      collected.push(...nested);
    } else if (child.name.toLowerCase().endsWith('.geojson')) {
      const raw = await downloadDriveFileText(token, child.id);
      if (raw) {
        collected.push({
          fileName: child.name,
          relativePath: `${relativePrefix}/${child.name}`,
          raw,
        });
      }
    }
  }

  return collected;
}

async function collectPoiJsonFromDriveDir(
  token: string,
  folderId: string,
  relativePrefix: string,
  depth = 0
): Promise<RemotePoiFilePayload[]> {
  if (depth > 3) return [];
  const children = await listDriveChildren(token, folderId);
  const collected: RemotePoiFilePayload[] = [];

  for (const child of children) {
    if (child.mimeType === 'application/vnd.google-apps.folder') {
      const nested = await collectPoiJsonFromDriveDir(
        token,
        child.id,
        `${relativePrefix}/${child.name}`,
        depth + 1
      );
      collected.push(...nested);
    } else if (child.name.toLowerCase().endsWith('.json')) {
      const raw = await downloadDriveFileText(token, child.id);
      if (raw) {
        collected.push({
          fileName: child.name,
          relativePath: `${relativePrefix}/${child.name}`,
          raw,
        });
      }
    }
  }

  return collected;
}

/**
 * Downloads ONLY a single operation (`operation.json`, optional `roster.json`, `layers/**\/*.geojson`, and optional `poi/**\/*.json`)
 * from Google Drive without modifying global `.horizon` config or sibling operations.
 */
export async function pullOperationFromGoogleDrive(params: {
  operationId: string;
  targetFolderId?: string;
  operationFolderId?: string;
}): Promise<{
  ok: boolean;
  operationId: string;
  operationFolderId?: string;
  manifest: OperationManifest | null;
  roster: OperationRosterDocument | null;
  layerFiles: RemoteLayerFilePayload[];
  poiFiles?: RemotePoiFilePayload[];
  error?: string;
  simulated?: boolean;
}> {
  const { operationId, targetFolderId, operationFolderId } = params;

  if (!cachedAccessToken || cachedAccessToken === 'simulated-token-local') {
    await new Promise((r) => setTimeout(r, 400));
    return {
      ok: true,
      operationId,
      operationFolderId: operationFolderId || `sim-op-${operationId}`,
      manifest: createDefaultOperationManifest(operationId, operationId),
      roster: null,
      layerFiles: [],
      poiFiles: [],
      simulated: true,
    };
  }

  if (isBrowserOffline()) {
    return {
      ok: false,
      operationId,
      manifest: null,
      roster: null,
      layerFiles: [],
      poiFiles: [],
      error: 'Browser is offline.',
    };
  }

  try {
    const token = cachedAccessToken;
    let resolvedOpFolderId = operationFolderId
      ? parseDriveFolderId(operationFolderId)
      : null;

    if (!resolvedOpFolderId) {
      const parentContainerId = targetFolderId
        ? parseDriveFolderId(targetFolderId)
        : 'root';
      const horizonId = await findDriveFolderByName(
        token,
        '.horizon',
        parentContainerId
      );
      const opsId = horizonId
        ? await findDriveFolderByName(token, 'operations', horizonId)
        : await findDriveFolderByName(token, 'operations', parentContainerId);

      if (opsId) {
        resolvedOpFolderId = await findDriveFolderByName(
          token,
          operationId,
          opsId
        );
      }
    }

    if (!resolvedOpFolderId) {
      return {
        ok: false,
        operationId,
        manifest: null,
        roster: null,
        layerFiles: [],
        poiFiles: [],
        error: `Nie znaleziono folderu operacji "${operationId}" na Google Drive.`,
      };
    }

    const children = await listDriveChildren(token, resolvedOpFolderId);
    const opJsonItem = children.find((c) => c.name === 'operation.json');
    const rosterJsonItem = children.find((c) => c.name === 'roster.json');
    const layersDirItem = children.find(
      (c) =>
        c.name === 'layers' &&
        c.mimeType === 'application/vnd.google-apps.folder'
    );
    const poiDirItem = children.find(
      (c) =>
        c.name === 'poi' &&
        c.mimeType === 'application/vnd.google-apps.folder'
    );

    let manifest: OperationManifest | null = null;
    if (opJsonItem) {
      const rawOp = await downloadDriveFileText(token, opJsonItem.id);
      if (rawOp) {
        try {
          manifest = normalizeOperationManifest(
            JSON.parse(rawOp),
            operationId,
            operationId
          );
        } catch {
          manifest = null;
        }
      }
    }

    let roster: OperationRosterDocument | null = null;
    if (rosterJsonItem) {
      const rawRoster = await downloadDriveFileText(token, rosterJsonItem.id);
      if (rawRoster) {
        try {
          roster =
            normalizeOperationRoster(
              JSON.parse(rawRoster),
              manifest?.operationId ?? operationId
            ) ?? null;
        } catch {
          roster = null;
        }
      }
    }

    const layerFiles = layersDirItem
      ? await collectGeoJsonFromDriveLayers(token, layersDirItem.id, 'layers')
      : [];

    const poiFiles = poiDirItem
      ? await collectPoiJsonFromDriveDir(token, poiDirItem.id, 'poi')
      : [];

    return {
      ok: true,
      operationId: manifest?.operationId ?? operationId,
      operationFolderId: resolvedOpFolderId,
      manifest,
      roster,
      layerFiles,
      poiFiles,
      simulated: false,
    };
  } catch (err) {
    return {
      ok: false,
      operationId,
      manifest: null,
      roster: null,
      layerFiles: [],
      poiFiles: [],
      error:
        err instanceof Error
          ? err.message
          : 'Nie udało się pobrać plików operacji z Google Drive.',
    };
  }
}

async function ensureNestedFolderPath(
  token: string,
  rootFolderId: string,
  folderSegments: string[],
  folderCache: Record<string, string>
): Promise<string> {
  let currentParentId = rootFolderId;
  let runningPath = '';
  for (const dirName of folderSegments) {
    if (!dirName) continue;
    runningPath = runningPath ? `${runningPath}/${dirName}` : dirName;
    if (!folderCache[runningPath]) {
      folderCache[runningPath] = await findOrCreateDriveFolder(
        token,
        dirName,
        currentParentId
      );
    }
    currentParentId = folderCache[runningPath];
  }
  return currentParentId;
}

/**
 * Uploads a single modified GeoJSON layer immediately (used by auto-sync on layer commit).
 */
export async function pushSingleLayerToGoogleDrive(params: {
  operationId: string;
  layerRelativePath: string; // e.g. "layers/zwiad/Tomek_Eagle-01_obserwacja.geojson"
  content: string;
  targetFolderId?: string;
  operationFolderId?: string;
}): Promise<{ ok: boolean; error?: string; simulated?: boolean }> {
  const {
    operationId,
    layerRelativePath,
    content,
    targetFolderId,
    operationFolderId,
  } = params;

  if (!cachedAccessToken || cachedAccessToken === 'simulated-token-local') {
    await new Promise((r) => setTimeout(r, 250));
    return { ok: true, simulated: true };
  }

  if (isBrowserOffline()) {
    return { ok: false, error: 'Browser is offline.' };
  }

  try {
    const token = cachedAccessToken;
    const cleanRel = layerRelativePath.replace(/^\/+/, '');
    const parts = cleanRel.split('/').filter(Boolean);
    const fileName = parts.pop();
    if (!fileName) return { ok: false, error: 'Nieprawidłowa ścieżka warstwy.' };

    let baseFolderId: string;
    if (operationFolderId) {
      baseFolderId = parseDriveFolderId(operationFolderId);
    } else {
      const parentContainerId = targetFolderId
        ? parseDriveFolderId(targetFolderId)
        : 'root';
      const horizonRootId = await findOrCreateDriveFolder(
        token,
        '.horizon',
        parentContainerId
      );
      const opsId = await findOrCreateDriveFolder(
        token,
        'operations',
        horizonRootId
      );
      baseFolderId = await findOrCreateDriveFolder(token, operationId, opsId);
    }

    const folderCache: Record<string, string> = { '': baseFolderId };
    const targetDirId = await ensureNestedFolderPath(
      token,
      baseFolderId,
      parts,
      folderCache
    );
    await uploadFileToFolder(token, fileName, content, targetDirId);
    return { ok: true, simulated: false };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Nie udało się wysłać pojedynczej warstwy na Google Drive.',
    };
  }
}

/**
 * Synchronizes workspace files to Google Drive.
 *
 * Mode behavior:
 * - `hq_create`: syncs full `.horizon/` workspace inside targetFolderId (or 'root').
 * - `field_join`: pushes ONLY files listed in `allowedRelativePaths` (operator's own layers),
 *   never touching `.horizon` root configs, `operation.json`, `roster.json`, or sibling operations.
 */
export async function syncWorkspaceToGoogleDrive(params: {
  operationId: string;
  files: Array<{ relativePath: string; content: string }>;
  targetFolderId?: string;
  operationFolderId?: string;
  workspaceMode?: WorkspaceMode;
  allowedRelativePaths?: string[];
}): Promise<{ ok: boolean; count: number; error?: string; simulated?: boolean }> {
  const {
    operationId,
    files,
    targetFolderId,
    operationFolderId,
    workspaceMode = 'hq_create',
    allowedRelativePaths,
  } = params;

  const filesToUpload =
    workspaceMode === 'field_join'
      ? files.filter((f) => {
          if (!allowedRelativePaths) return false;
          return allowedRelativePaths.includes(f.relativePath);
        })
      : files;

  // If in simulated mode or token not real Google token
  if (!cachedAccessToken || cachedAccessToken === 'simulated-token-local') {
    await new Promise((r) => setTimeout(r, 600));
    return {
      ok: true,
      count: filesToUpload.length,
      simulated: true,
    };
  }

  if (isBrowserOffline()) {
    return {
      ok: false,
      count: 0,
      error: 'Browser is offline.',
    };
  }

  try {
    const token = cachedAccessToken;
    let syncedCount = 0;

    if (workspaceMode === 'field_join' && operationFolderId) {
      // Operator joined via direct operation folder (or already resolved op folderId)
      const directOpFolderId = parseDriveFolderId(operationFolderId);
      const opPrefix = `operations/${operationId}/`;
      const folderCache: Record<string, string> = { '': directOpFolderId };

      for (const file of filesToUpload) {
        const innerRel = file.relativePath.startsWith(opPrefix)
          ? file.relativePath.slice(opPrefix.length)
          : file.relativePath;
        const parts = innerRel.split('/').filter(Boolean);
        const fileName = parts.pop();
        if (!fileName) continue;

        const targetDirId = await ensureNestedFolderPath(
          token,
          directOpFolderId,
          parts,
          folderCache
        );
        await uploadFileToFolder(token, fileName, file.content, targetDirId);
        syncedCount++;
      }

      return { ok: true, count: syncedCount, simulated: false };
    }

    const parentContainerId = targetFolderId
      ? parseDriveFolderId(targetFolderId)
      : 'root';

    // Ensure the root `.horizon` folder exists in the selected target container
    const horizonRootFolderId = await findOrCreateDriveFolder(
      token,
      '.horizon',
      parentContainerId
    );

    const folderCache: Record<string, string> = {
      '': horizonRootFolderId,
    };

    for (const file of filesToUpload) {
      const parts = file.relativePath.split('/').filter(Boolean);
      const fileName = parts.pop();
      if (!fileName) continue;

      const targetFolderIdForFile = await ensureNestedFolderPath(
        token,
        horizonRootFolderId,
        parts,
        folderCache
      );
      await uploadFileToFolder(
        token,
        fileName,
        file.content,
        targetFolderIdForFile
      );
      syncedCount++;
    }

    return {
      ok: true,
      count: syncedCount,
      simulated: false,
    };
  } catch (err) {
    return {
      ok: false,
      count: 0,
      error: err instanceof Error ? err.message : 'Błąd zapisu na Google Drive.',
    };
  }
}
