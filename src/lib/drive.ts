import { google } from 'googleapis';
import type { DriveFile, FolderContents, Breadcrumb } from '@/types';

/**
 * Creates an authenticated Google Drive API client using service account credentials.
 * Service account credentials are read from environment variables.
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
  const drive = getDriveClient();
  const targetFolderId = folderId || process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID;

  if (!targetFolderId) {
    throw new Error('No folder ID provided and GOOGLE_DRIVE_ROOT_FOLDER_ID is not set');
  }

  // Fetch all items in the folder (videos + subfolders), sorted alphabetically
  const response = await drive.files.list({
    q: `'${targetFolderId}' in parents and trashed=false and (${videoMimeTypeQuery()} or mimeType='application/vnd.google-apps.folder')`,
    fields: FILE_FIELDS,
    orderBy: 'name',
    pageSize: 1000,
    supportsAllDrives: true,
    includeItemsFromAllDrives: true,
  });

  const files: DriveFile[] = (response.data.files || []) as DriveFile[];

  // Fetch the current folder's metadata for the breadcrumb trail
  const folderMeta = await drive.files.get({
    fileId: targetFolderId,
    fields: 'id,name,parents',
    supportsAllDrives: true,
  });

  const currentFolder = {
    id: targetFolderId,
    name: folderMeta.data.name || 'Root',
    parents: folderMeta.data.parents || [],
  };

  // Build breadcrumb path by walking up the parent chain
  const breadcrumbs: Breadcrumb[] = [];
  const ROOT_ID = process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID;

  // Add "Home" crumb pointing to the configured root folder
  if (ROOT_ID) {
    breadcrumbs.unshift({ id: ROOT_ID, name: 'Home' });
  }

  // If we're in a subfolder, walk parents up to (but not including) the root
  if (folderId && folderId !== ROOT_ID && currentFolder.parents?.length) {
    const parentId = currentFolder.parents[0];

    // Only add the current folder as a breadcrumb if it's not the root
    breadcrumbs.push({ id: targetFolderId, name: currentFolder.name });

    // Walk up the parent chain until we reach the root or hit the API limit
    let currentParentId = parentId;
    const seen = new Set<string>([targetFolderId]);
    let depth = 0;

    while (currentParentId && currentParentId !== ROOT_ID && depth < 20) {
      if (seen.has(currentParentId)) break;
      seen.add(currentParentId);

      try {
        const parentMeta = await drive.files.get({
          fileId: currentParentId,
          fields: 'id,name,parents',
          supportsAllDrives: true,
        });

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
  }

  return { files, currentFolder, breadcrumbs };
}

/**
 * Fetches detailed metadata for a single file by ID.
 */
export async function getFileDetails(fileId: string): Promise<DriveFile> {
  const drive = getDriveClient();

  const response = await drive.files.get({
    fileId,
    fields: FILE_DETAIL_FIELDS,
    supportsAllDrives: true,
  });

  return response.data as DriveFile;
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
  const drive = getDriveClient();

  // Build the search query: match by name + video MIME types + optional folder scope
  let q = `name contains '${query.replace(/'/g, "\\'")}' and trashed=false and (${videoMimeTypeQuery()})`;

  if (folderId) {
    q += ` and '${folderId}' in parents`;
  }

  const response = await drive.files.list({
    q,
    fields: FILE_FIELDS,
    orderBy: 'name',
    pageSize: 100,
    supportsAllDrives: true,
    includeItemsFromAllDrives: true,
  });

  return (response.data.files || []) as DriveFile[];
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
) {
  const drive = getDriveClient();

  // First, get the file metadata to know the total size and MIME type
  const fileMeta = await drive.files.get({
    fileId,
    fields: 'size,mimeType,name',
    supportsAllDrives: true,
  });

  const totalSize = Number(fileMeta.data.size || 0);
  const contentType = fileMeta.data.mimeType || 'video/mp4';

  // Build request headers for Range support
  const headers: Record<string, string> = {};
  if (range) {
    headers.Range = range;
  }

  // Request the file content as a stream
  const response = await drive.files.get(
    {
      fileId,
      alt: 'media',
      supportsAllDrives: true,
    },
    {
      responseType: 'stream',
      headers,
    }
  );

  return {
    stream: response.data as unknown as NodeJS.ReadableStream,
    totalSize,
    contentType,
  };
}

/**
 * Fetches a file's thumbnail as a readable stream.
 * Returns null if no thumbnail is available.
 */
export async function getThumbnailStream(
  fileId: string
): Promise<{ stream: NodeJS.ReadableStream; contentType: string } | null> {
  const drive = getDriveClient();

  const fileMeta = await drive.files.get({
    fileId,
    fields: 'thumbnailLink,hasThumbnail,mimeType',
    supportsAllDrives: true,
  });

  const thumbnailLink = fileMeta.data.thumbnailLink;

  if (!thumbnailLink) {
    return null;
  }

  // Fetch the thumbnail image via HTTP
  const response = await fetch(thumbnailLink);

  if (!response.ok) {
    return null;
  }

  const contentType = response.headers.get('content-type') || 'image/jpeg';

  // Convert the Web ReadableStream to a Node.js ReadableStream
  const reader = response.body?.getReader();
  if (!reader) return null;

  const { Readable } = await import('stream');
  const nodeStream = new Readable({
    async read() {
      const { done, value } = await reader.read();
      if (done) {
        this.push(null);
      } else {
        this.push(Buffer.from(value));
      }
    },
  });

  return { stream: nodeStream, contentType };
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
