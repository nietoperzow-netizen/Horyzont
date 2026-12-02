/**
 * Google Drive Client-Side Sync Adapter for Horyzont / Horizon.
 *
 * Designed for static / serverless deployment on Vercel:
 * - Reads NEXT_PUBLIC_GOOGLE_CLIENT_ID from environment variables (no secret keys in client).
 * - Uses Google Identity Services (GIS) token client popup flow directly in the browser.
 * - Stores access tokens purely in RAM memory cache (never in localStorage/cookies).
 * - Manages .horizon root directory inside user-selected target folder (or Google Drive root).
 * - Ensures operations are structured cleanly inside .horizon/operations/<operationId>/.
 * - Integrates with Google Picker API and manual Folder ID / URL input.
 */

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
    await fetch(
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

    await fetch(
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
  }
}

/**
 * Synchronizes workspace files to Google Drive.
 *
 * Requirements:
 * 1. Target destination: inside targetFolderId (or 'root' if not specified).
 * 2. If .horizon does NOT exist in target destination: creates .horizon root folder.
 * 3. If .horizon ALREADY exists in target destination: uses the existing .horizon folder.
 * 4. Files are placed strictly inside .horizon/:
 *    - horizon.config.json
 *    - gis/
 *    - operations/<operationId>/... (layers, media, operation.json)
 */
export async function syncWorkspaceToGoogleDrive(params: {
  operationId: string;
  files: Array<{ relativePath: string; content: string }>;
  targetFolderId?: string;
}): Promise<{ ok: boolean; count: number; error?: string; simulated?: boolean }> {
  const { files, targetFolderId } = params;

  // If in simulated mode or token not real Google token
  if (!cachedAccessToken || cachedAccessToken === 'simulated-token-local') {
    await new Promise((r) => setTimeout(r, 800));
    return {
      ok: true,
      count: files.length,
      simulated: true,
    };
  }

  try {
    const token = cachedAccessToken;
    const parentContainerId = targetFolderId ? parseDriveFolderId(targetFolderId) : 'root';

    // 1. Ensure the root .horizon folder exists in the selected target container
    const horizonRootFolderId = await findOrCreateDriveFolder(
      token,
      '.horizon',
      parentContainerId
    );

    const folderCache: Record<string, string> = {
      '': horizonRootFolderId,
    };

    let syncedCount = 0;

    for (const file of files) {
      const parts = file.relativePath.split('/');
      const fileName = parts.pop()!;
      const dirPath = parts.join('/');

      // Ensure directory tree exists inside .horizon/
      if (!folderCache[dirPath]) {
        let currentParentId = horizonRootFolderId;
        let runningPath = '';
        for (const dirName of parts) {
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
      }

      const targetFolderIdForFile = folderCache[dirPath] || horizonRootFolderId;
      await uploadFileToFolder(token, fileName, file.content, targetFolderIdForFile);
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
