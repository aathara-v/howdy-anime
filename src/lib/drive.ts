import { Readable } from 'stream';
import { google } from 'googleapis';
import type { DriveFile, FolderContents, Breadcrumb } from '@/types';

type AuthMode = 'service_account' | 'public_api_key';

interface FileListResponse {
  files?: DriveFile[];
}

interface FileMetaResponse extends DriveFile {
  parents?: string[];
}

interface ThumbnailResult {
  stream: NodeJS.ReadableStream | ReadableStream<Uint8Array>;
  contentType: string;
}

interface VideoStreamResult {
  stream: NodeJS.ReadableStream | ReadableStream<Uint8Array>;
  totalSize: number;
  contentType: string;
  status: number;
  contentLength?: string;
  contentRange?: string;
}

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3/files';

function webStreamToNodeStream(
  stream: ReadableStream<Uint8Array>
): NodeJS.ReadableStream {
  const reader = stream.getReader();

  return new Readable({
    async read() {
      const { done, value } = await reader.read();
      if (done) {
        this.push(null);
        return;
      }

      this.push(Buffer.from(value));
    },
  });
}

/** Common fields requested from the Drive API for file listings */
const FILE_FIELDS =
  'files(id,name,mimeType,size,thumbnailLink,createdTime,modifiedTime,parents,hasThumbnail,videoMediaMetadata,imageMediaMetadata)';

/** Metadata fields for a single file */
const FILE_DETAIL_FIELDS =
  'id,name,mimeType,size,thumbnailLink,createdTime,modifiedTime,parents,hasThumbnail,videoMediaMetadata,imageMediaMetadata,description';

/** MIME types considered video files */
const VIDEO_MIME_TYPES = [
  'video/mp4',
  'video/webm',
  'video/ogg',
  'video/x-matroska',
  'video/quicktime',
  'video/x-msvideo',
  'video/x-ms-wmv',
  'video/mpeg',
];

function hasServiceAccountCredentials(): boolean {
  return Boolean(
    process.env.GOOGLE_PROJECT_ID &&
      process.env.GOOGLE_PRIVATE_KEY_ID &&
      process.env.GOOGLE_PRIVATE_KEY &&
      process.env.GOOGLE_CLIENT_EMAIL &&
      process.env.GOOGLE_CLIENT_ID
  );
}

function hasPublicApiKey(): boolean {
  return Boolean(process.env.GOOGLE_DRIVE_API_KEY);
}

function getAuthMode(): AuthMode {
  if (hasServiceAccountCredentials()) {
    return 'service_account';
  }

  if (hasPublicApiKey()) {
    return 'public_api_key';
  }

  throw new Error(
    'Missing Google Drive credentials. Configure either service account env vars or GOOGLE_DRIVE_API_KEY.'
  );
}

/**
 * Creates an authenticated Google Drive API client using service account credentials.
 */
function getDriveClient() {
  const auth = new google.auth.GoogleAuth({
    credentials: {
      type: 'service_account',
      project_id: process.env.GOOGLE_PROJECT_ID,
      private_key_id: process.env.GOOGLE_PRIVATE_KEY_ID,
      private_key: process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
      client_email: process.env.GOOGLE_CLIENT_EMAIL,
      client_id: process.env.GOOGLE_CLIENT_ID,
    },
    scopes: ['https://www.googleapis.com/auth/drive.readonly'],
  });

  return google.drive({ version: 'v3', auth });
}

function getRootFolderId(folderId?: string | null): string {
  const targetFolderId = folderId || process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID;

  if (!targetFolderId) {
    throw new Error('No folder ID provided and GOOGLE_DRIVE_ROOT_FOLDER_ID is not set');
  }

  return targetFolderId;
}

function getApiKey(): string {
  const apiKey = process.env.GOOGLE_DRIVE_API_KEY;

  if (!apiKey) {
    throw new Error('GOOGLE_DRIVE_API_KEY is not configured');
  }

  return apiKey;
}

async function driveRestRequest(
  path: string,
  params: Record<string, string | number | boolean | undefined> = {},
  init: RequestInit = {}
): Promise<Response> {
  const url = new URL(`${DRIVE_API_BASE}${path}`);

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  }

  url.searchParams.set('key', getApiKey());

  const response = await fetch(url, init);

  if (!response.ok) {
    let message = `Google Drive API request failed with status ${response.status}`;

    try {
      const body = (await response.json()) as {
        error?: { message?: string };
      };
      message = body.error?.message || message;
    } catch {
      const text = await response.text().catch(() => '');
      if (text) {
        message = text;
      }
    }

    throw new Error(message);
  }

  return response;
}

async function driveRestJson<T>(
  path: string,
  params: Record<string, string | number | boolean | undefined> = {}
): Promise<T> {
  const response = await driveRestRequest(path, params);
  return (await response.json()) as T;
}

async function listFilesWithApiKey(folderId: string): Promise<DriveFile[]> {
  const response = await driveRestJson<FileListResponse>('', {
    q: `'${folderId}' in parents and trashed=false and (${videoMimeTypeQuery()} or mimeType='application/vnd.google-apps.folder')`,
    fields: FILE_FIELDS,
    orderBy: 'name',
    pageSize: 1000,
    supportsAllDrives: true,
    includeItemsFromAllDrives: true,
  });

  return response.files || [];
}

async function getFileMetaWithApiKey(
  fileId: string,
  fields: string
): Promise<FileMetaResponse> {
  return driveRestJson<FileMetaResponse>(`/${encodeURIComponent(fileId)}`, {
    fields,
    supportsAllDrives: true,
  });
}

async function buildBreadcrumbs(
  targetFolderId: string,
  currentFolder: { id: string; name: string; parents?: string[] },
  folderId?: string | null
): Promise<Breadcrumb[]> {
  const breadcrumbs: Breadcrumb[] = [];
  const ROOT_ID = process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID;

  if (ROOT_ID) {
    breadcrumbs.unshift({ id: ROOT_ID, name: 'Home' });
  }

  if (!folderId || folderId === ROOT_ID || !currentFolder.parents?.length) {
    return breadcrumbs;
  }

  const mode = getAuthMode();
  const parentId = currentFolder.parents[0];

  breadcrumbs.push({ id: targetFolderId, name: currentFolder.name });

  let currentParentId = parentId;
  const seen = new Set<string>([targetFolderId]);
  let depth = 0;

  while (currentParentId && currentParentId !== ROOT_ID && depth < 20) {
    if (seen.has(currentParentId)) break;
    seen.add(currentParentId);

    try {
      const parentMeta =
        mode === 'service_account'
          ? await getDriveClient().files.get({
              fileId: currentParentId,
              fields: 'id,name,parents',
              supportsAllDrives: true,
            })
          : {
              data: await getFileMetaWithApiKey(
                currentParentId,
                'id,name,parents'
              ),
            };

      breadcrumbs.splice(breadcrumbs.length - 1, 0, {
        id: currentParentId,
        name: parentMeta.data.name || 'Untitled',
      });

      currentParentId = parentMeta.data.parents?.[0] || '';
      depth++;
    } catch {
      break;
    }
  }

  return breadcrumbs;
}

/**
 * Returns a Drive API query clause that matches video files by MIME type.
 */
function videoMimeTypeQuery(): string {
  return VIDEO_MIME_TYPES.map((t) => `mimeType='${t}'`).join(' or ');
}

/**
 * Lists the contents of a Google Drive folder.
 * Returns files (videos and subfolders) along with breadcrumb navigation data.
 *
 * @param folderId - The Google Drive folder ID to list. Defaults to the root folder from env.
 */
export async function listFolderContents(
  folderId?: string | null
): Promise<FolderContents> {
  const mode = getAuthMode();
  const targetFolderId = getRootFolderId(folderId);

  const [files, folderMeta] =
    mode === 'service_account'
      ? await Promise.all([
          getDriveClient().files
            .list({
              q: `'${targetFolderId}' in parents and trashed=false and (${videoMimeTypeQuery()} or mimeType='application/vnd.google-apps.folder')`,
              fields: FILE_FIELDS,
              orderBy: 'name',
              pageSize: 1000,
              supportsAllDrives: true,
              includeItemsFromAllDrives: true,
            })
            .then((response) => (response.data.files || []) as DriveFile[]),
          getDriveClient().files.get({
            fileId: targetFolderId,
            fields: 'id,name,parents',
            supportsAllDrives: true,
          }),
        ])
      : await Promise.all([
          listFilesWithApiKey(targetFolderId),
          getFileMetaWithApiKey(targetFolderId, 'id,name,parents').then(
            (data) => ({ data })
          ),
        ]);

  const currentFolder = {
    id: targetFolderId,
    name: folderMeta.data.name || 'Root',
    parents: folderMeta.data.parents || [],
  };

  const breadcrumbs = await buildBreadcrumbs(targetFolderId, currentFolder, folderId);

  return { files, currentFolder, breadcrumbs };
}

/**
 * Fetches detailed metadata for a single file by ID.
 */
export async function getFileDetails(fileId: string): Promise<DriveFile> {
  if (getAuthMode() === 'service_account') {
    const response = await getDriveClient().files.get({
      fileId,
      fields: FILE_DETAIL_FIELDS,
      supportsAllDrives: true,
    });

    return response.data as DriveFile;
  }

  return getFileMetaWithApiKey(fileId, FILE_DETAIL_FIELDS);
}

/**
 * Searches for video files by name across the entire accessible Drive.
 *
 * @param query - The search string to match against file names.
 * @param folderId - Optional folder scope. When provided, only searches within that folder.
 */
export async function searchFiles(
  query: string,
  folderId?: string
): Promise<DriveFile[]> {
  let q = `name contains '${query.replace(/'/g, "\\'")}' and trashed=false and (${videoMimeTypeQuery()})`;

  if (folderId) {
    q += ` and '${folderId}' in parents`;
  }

  if (getAuthMode() === 'service_account') {
    const response = await getDriveClient().files.list({
      q,
      fields: FILE_FIELDS,
      orderBy: 'name',
      pageSize: 100,
      supportsAllDrives: true,
      includeItemsFromAllDrives: true,
    });

    return (response.data.files || []) as DriveFile[];
  }

  const response = await driveRestJson<FileListResponse>('', {
    q,
    fields: FILE_FIELDS,
    orderBy: 'name',
    pageSize: 100,
    supportsAllDrives: true,
    includeItemsFromAllDrives: true,
  });

  return response.files || [];
}

/**
 * Returns a readable stream for a video file, supporting HTTP Range requests
 * for efficient seeking and partial content delivery.
 *
 * @param fileId  - The Google Drive file ID.
 * @param range   - Optional byte range header value (e.g. "bytes=0-1048575").
 * @returns An object with the stream, content length, total size, content type, and HTTP status.
 */
export async function getVideoStream(
  fileId: string,
  range?: string | null
) : Promise<VideoStreamResult> {
  const mode = getAuthMode();

  if (mode === 'service_account') {
    const drive = getDriveClient();
    const fileMeta = await drive.files.get({
      fileId,
      fields: 'size,mimeType,name',
      supportsAllDrives: true,
    });

    const response = await drive.files.get(
      {
        fileId,
        alt: 'media',
        supportsAllDrives: true,
      },
      {
        responseType: 'stream',
        headers: range ? { Range: range } : undefined,
      }
    );

    return {
      stream: response.data as unknown as NodeJS.ReadableStream,
      totalSize: Number(fileMeta.data.size || 0),
      contentType:
        String(response.headers['content-type'] || fileMeta.data.mimeType || 'video/mp4'),
      status: response.status || (range ? 206 : 200),
      contentLength: response.headers['content-length']
        ? String(response.headers['content-length'])
        : undefined,
      contentRange: response.headers['content-range']
        ? String(response.headers['content-range'])
        : undefined,
    };
  }

  const fileMeta = await getFileMetaWithApiKey(fileId, 'size,mimeType,name');
  const response = await driveRestRequest(
    `/${encodeURIComponent(fileId)}`,
    {
      alt: 'media',
      supportsAllDrives: true,
    },
    {
      headers: range ? { Range: range } : undefined,
    }
  );

  if (!response.body) {
    throw new Error('Google Drive returned an empty video stream');
  }

  return {
    stream: response.body,
    totalSize: Number(fileMeta.size || 0),
    contentType: response.headers.get('content-type') || fileMeta.mimeType || 'video/mp4',
    status: response.status || (range ? 206 : 200),
    contentLength: response.headers.get('content-length') || undefined,
    contentRange: response.headers.get('content-range') || undefined,
  };
}

/**
 * Fetches a file's thumbnail as a readable stream.
 * Returns null if no thumbnail is available.
 */
export async function getThumbnailStream(
  fileId: string
) : Promise<ThumbnailResult | null> {
  const fileMeta =
    getAuthMode() === 'service_account'
      ? await getDriveClient().files.get({
          fileId,
          fields: 'thumbnailLink,hasThumbnail,mimeType',
          supportsAllDrives: true,
        })
      : { data: await getFileMetaWithApiKey(fileId, 'thumbnailLink,hasThumbnail,mimeType') };

  const thumbnailLink = fileMeta.data.thumbnailLink;

  if (!thumbnailLink) {
    return null;
  }

  const response = await fetch(thumbnailLink);

  if (!response.ok || !response.body) {
    return null;
  }

  const contentType = response.headers.get('content-type') || 'image/jpeg';

  if (getAuthMode() === 'service_account') {
    const nodeStream = webStreamToNodeStream(response.body);
    return { stream: nodeStream, contentType };
  }

  return { stream: response.body, contentType };
}

/**
 * Formats a duration in milliseconds to a human-readable string (H:MM:SS or MM:SS).
 */
export function formatDuration(millis: string | undefined): string {
  if (!millis) return '0:00';
  const totalSeconds = Math.floor(Number(millis) / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Formats a file size in bytes to a human-readable string (KB, MB, GB).
 */
export function formatFileSize(bytes: string | undefined): string {
  if (!bytes) return '';
  const size = Number(bytes);
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  if (size < 1024 * 1024 * 1024)
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  return `${(size / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}
