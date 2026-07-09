'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useState } from 'react';
import type { DriveFile } from '@/types';
import {
  isVideo,
  isFolder,
  categorizeFile,
  getCategoryColor,
  getCategoryIcon,
  getThumbnailUrl,
} from '@/lib/utils';

interface FileGridProps {
  files: DriveFile[];
  folderId?: string;
  showCategories?: boolean;
}

/**
 * Renders a grid of video cards and folder cards.
 * Videos link to the watch page; folders link to the folder browse page.
 * When showCategories is true, files are grouped by category (series, movies, other).
 */
export default function FileGrid({
  files,
  folderId,
  showCategories = true,
}: FileGridProps) {
  if (files.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center animate-fade-in">
        <div className="w-20 h-20 mb-6 bg-surface-card rounded-full flex items-center justify-center">
          <svg
            className="w-10 h-10 text-text-muted"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M7 4v16M17 4v16M3 8h4m10 0h4M3 12h18M3 16h4m10 0h4M4 20h16a1 1 0 001-1V5a1 1 0 00-1-1H4a1 1 0 00-1 1v14a1 1 0 001 1z"
            />
          </svg>
        </div>
        <h3 className="text-xl font-semibold text-text-primary mb-2">
          No content found
        </h3>
        <p className="text-text-secondary max-w-sm">
          This folder is empty or no videos match your search.
        </p>
      </div>
    );
  }

  const folders = files.filter(isFolder);
  const videos = files.filter(isVideo);

  if (!showCategories) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
        {folders.map((folder) => (
          <FolderCard key={folder.id} folder={folder} />
        ))}
        {videos.map((video) => (
          <VideoCard key={video.id} video={video} />
        ))}
      </div>
    );
  }

  const series = videos.filter((v) => categorizeFile(v) === 'series');
  const movies = videos.filter((v) => categorizeFile(v) === 'movie');
  const other = videos.filter((v) => categorizeFile(v) === 'other');

  return (
    <div className="space-y-10">
      {/* Folders section */}
      {folders.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold text-text-primary mb-4 flex items-center gap-2">
            <span className="text-xl">📁</span> Folders
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {folders.map((folder) => (
              <FolderCard key={folder.id} folder={folder} />
            ))}
          </div>
        </section>
      )}

      {/* Series section */}
      {series.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold text-text-primary mb-4 flex items-center gap-2">
            <span className="text-xl">{getCategoryIcon('series')}</span>{' '}
            Series
            <span className="text-sm font-normal text-text-muted">
              ({series.length})
            </span>
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {series.map((video) => (
              <VideoCard key={video.id} video={video} />
            ))}
          </div>
        </section>
      )}

      {/* Movies section */}
      {movies.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold text-text-primary mb-4 flex items-center gap-2">
            <span className="text-xl">{getCategoryIcon('movie')}</span> Movies
            <span className="text-sm font-normal text-text-muted">
              ({movies.length})
            </span>
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {movies.map((video) => (
              <VideoCard key={video.id} video={video} />
            ))}
          </div>
        </section>
      )}

      {/* Other videos */}
      {other.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold text-text-primary mb-4 flex items-center gap-2">
            <span className="text-xl">{getCategoryIcon('other')}</span> Videos
            <span className="text-sm font-normal text-text-muted">
              ({other.length})
            </span>
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {other.map((video) => (
              <VideoCard key={video.id} video={video} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/* ── Folder Card ─────────────────────────────────────────────────── */
function FolderCard({ folder }: { folder: DriveFile }) {
  return (
    <Link
      href={`/folder/${folder.id}`}
      className="group card-glow bg-surface-card border border-surface-border rounded-xl overflow-hidden transition-all"
    >
      <div className="aspect-video bg-surface-hover flex items-center justify-center">
        <svg
          className="w-12 h-12 text-accent-primary/60 group-hover:text-accent-primary transition-colors"
          fill="currentColor"
          viewBox="0 0 24 24"
        >
          <path d="M10 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z" />
        </svg>
      </div>
      <div className="p-3">
        <h3 className="text-sm font-medium text-text-primary truncate group-hover:text-accent-primary transition-colors">
          {folder.name}
        </h3>
      </div>
    </Link>
  );
}

/* ── Video Card ──────────────────────────────────────────────────── */
function VideoCard({ video }: { video: DriveFile }) {
  const [imgError, setImgError] = useState(false);
  const thumbnailUrl = getThumbnailUrl(video);
  const category = categorizeFile(video);
  const duration = video.videoMediaMetadata?.durationMillis;
  const durationStr = formatDuration(duration);
  const resolution = getResolution(video);

  return (
    <Link
      href={`/watch/${video.id}`}
      className="group card-glow bg-surface-card border border-surface-border rounded-xl overflow-hidden transition-all"
    >
      {/* Thumbnail */}
      <div className="relative aspect-video bg-surface-hover overflow-hidden">
        {thumbnailUrl && !imgError ? (
          <Image
            src={thumbnailUrl}
            alt={video.name}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 16vw"
            className="object-cover group-hover:scale-105 transition-transform duration-500"
            unoptimized
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <svg
              className="w-10 h-10 text-text-muted/30"
              fill="currentColor"
              viewBox="0 0 24 24"
            >
              <path d="M18 4l2 4h-3l-2-4h-2l2 4h-3l-2-4H8l2 4H7L5 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V4h-4z" />
            </svg>
          </div>
        )}

        {/* Play overlay */}
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center">
          <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity scale-75 group-hover:scale-100">
            <svg
              className="w-6 h-6 text-white ml-0.5"
              fill="currentColor"
              viewBox="0 0 24 24"
            >
              <path d="M8 5v14l11-7z" />
            </svg>
          </div>
        </div>

        {/* Duration badge */}
        {durationStr && (
          <div className="absolute bottom-2 right-2 px-1.5 py-0.5 bg-black/80 text-white text-xs rounded font-medium tabular-nums">
            {durationStr}
          </div>
        )}

        {/* Category badge */}
        <div className="absolute top-2 left-2">
          <span
            className={`px-2 py-0.5 text-xs rounded-full border ${getCategoryColor(category)}`}
          >
            {category === 'series' ? 'Series' : category === 'movie' ? 'Movie' : 'Video'}
          </span>
        </div>

        {/* Resolution badge */}
        {resolution && (
          <div className="absolute top-2 right-2 px-1.5 py-0.5 bg-black/70 text-white/80 text-xs rounded font-medium">
            {resolution}
          </div>
        )}
      </div>

      {/* Info */}
      <div className="p-3">
        <h3 className="text-sm font-medium text-text-primary truncate group-hover:text-accent-primary transition-colors">
          {video.name}
        </h3>
        {video.size && (
          <p className="text-xs text-text-muted mt-1">
            {formatFileSize(video.size)}
          </p>
        )}
      </div>
    </Link>
  );
}

/* ── Helpers ─────────────────────────────────────────────────────── */
function formatDuration(millis: string | undefined): string {
  if (!millis) return '';
  const totalSeconds = Math.floor(Number(millis) / 1000);
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  if (h > 0)
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatFileSize(bytes: string | undefined): string {
  if (!bytes) return '';
  const size = Number(bytes);
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  if (size < 1024 * 1024 * 1024)
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  return `${(size / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

function getResolution(video: DriveFile): string | null {
  const meta = video.videoMediaMetadata;
  if (!meta?.height) return null;
  if (meta.height >= 2160) return '4K';
  if (meta.height >= 1080) return '1080p';
  if (meta.height >= 720) return '720p';
  if (meta.height >= 480) return '480p';
  return `${meta.height}p`;
}
