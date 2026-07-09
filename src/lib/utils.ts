import type { DriveFile } from '@/types';

/**
 * Returns true if the file is a video based on its MIME type.
 */
export function isVideo(file: DriveFile): boolean {
  return file.mimeType?.startsWith('video/') ?? false;
}

/**
 * Returns true if the file is a folder.
 */
export function isFolder(file: DriveFile): boolean {
  return file.mimeType === 'application/vnd.google-apps.folder';
}

/**
 * Extracts the file extension from a filename.
 */
export function getFileExtension(name: string): string {
  const parts = name.split('.');
  return parts.length > 1 ? parts.pop()!.toUpperCase() : '';
}

/**
 * Categorizes a video file based on its name for display purposes.
 * Returns "movie", "series", or "other".
 */
export function categorizeFile(file: DriveFile): 'movie' | 'series' | 'other' {
  const name = file.name.toLowerCase();
  const seriesPatterns = [
    /s\d+e\d+/i,     // S01E01
    /season\s*\d+/i,  // Season 1
    /ep\s*\d+/i,      // EP01
    /episode\s*\d+/i,  // Episode 1
    /\[\d+\]/i,       // [01]
    /-\s*\d{2,}\s*-/i, // - 01 -
  ];

  for (const pattern of seriesPatterns) {
    if (pattern.test(name)) return 'series';
  }

  // Files with year in parentheses are likely movies
  if (/\(\d{4}\)/.test(name)) return 'movie';

  return 'other';
}

/**
 * Groups files into categories for display in sections.
 */
export function categorizeFiles(files: DriveFile[]) {
  const folders = files.filter(isFolder);
  const videos = files.filter(isVideo);
  const series = videos.filter((f) => categorizeFile(f) === 'series');
  const movies = videos.filter((f) => categorizeFile(f) === 'movie');
  const other = videos.filter((f) => categorizeFile(f) === 'other');

  return { folders, videos, series, movies, other };
}

/**
 * Generates a thumbnail URL for a file via the API proxy.
 * Falls back to a Drive-generated thumbnail URL if no proxy is available.
 */
export function getThumbnailUrl(file: DriveFile): string {
  if (file.hasThumbnail && file.thumbnailLink) {
    return `/api/drive/thumbnail/${file.id}`;
  }
  return '';
}

/**
 * Returns a CSS color class for a category badge.
 */
export function getCategoryColor(
  category: 'movie' | 'series' | 'other'
): string {
  switch (category) {
    case 'movie':
      return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
    case 'series':
      return 'bg-purple-500/20 text-purple-400 border-purple-500/30';
    default:
      return 'bg-gray-500/20 text-gray-400 border-gray-500/30';
  }
}

/**
 * Returns an emoji icon for a category.
 */
export function getCategoryIcon(category: 'movie' | 'series' | 'other'): string {
  switch (category) {
    case 'movie':
      return '🎬';
    case 'series':
      return '📺';
    default:
      return '🎥';
  }
}
