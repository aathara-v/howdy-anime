'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import type { DriveFile } from '@/types';
import VideoPlayer from '@/components/VideoPlayer';
import {
  isVideo,
  categorizeFile,
  getCategoryColor,
  getCategoryIcon,
} from '@/lib/utils';

/**
 * Video watch page — full-screen video player with file details.
 * Supports resume playback, episode navigation (prev/next), and
 * displays video metadata (resolution, size, category).
 */
export default function WatchPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [file, setFile] = useState<DriveFile | null>(null);
  const [siblings, setSiblings] = useState<DriveFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showDetails, setShowDetails] = useState(true);

  // Fetch file details and sibling files for episode navigation
  useEffect(() => {
    if (!id) return;

    const load = async () => {
      setLoading(true);
      setError(null);

      try {
        // Fetch file metadata
        const fileRes = await fetch(`/api/drive/file/${id}`);
        if (!fileRes.ok) throw new Error('Failed to load video');
        const fileData = await fileRes.json();
        setFile(fileData);

        // Fetch sibling files (other videos in the same folder) for prev/next navigation
        if (fileData.parents?.[0]) {
          try {
            const sibRes = await fetch(
              `/api/drive/files?folderId=${fileData.parents[0]}`
            );
            if (sibRes.ok) {
              const sibData = await sibRes.json();
              const videoSiblings = (sibData.files || []).filter(
                (f: DriveFile) => isVideo(f)
              );
              setSiblings(videoSiblings);
            }
          } catch {
            // Non-critical: sibling navigation is a nice-to-have
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load video');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [id]);

  // ── Sibling navigation ───────────────────────────────────────────
  const currentIndex = siblings.findIndex((s) => s.id === id);
  const prevVideo =
    currentIndex > 0 ? siblings[currentIndex - 1] : null;
  const nextVideo =
    currentIndex >= 0 && currentIndex < siblings.length - 1
      ? siblings[currentIndex + 1]
      : null;

  const navigateToVideo = (videoId: string) => {
    router.push(`/watch/${videoId}`);
  };

  // ── Helpers ──────────────────────────────────────────────────────
  const formatSize = (bytes?: string) => {
    if (!bytes) return '';
    const n = Number(bytes);
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    if (n < 1024 * 1024 * 1024)
      return `${(n / (1024 * 1024)).toFixed(1)} MB`;
    return `${(n / (1024 * 1024 * 1024)).toFixed(1)} GB`;
  };

  const getResolution = (f: DriveFile) => {
    const h = f.videoMediaMetadata?.height;
    if (!h) return null;
    if (h >= 2160) return '4K';
    if (h >= 1080) return '1080p';
    if (h >= 720) return '720p';
    if (h >= 480) return '480p';
    return `${h}p`;
  };

  // ── Loading state ────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-3 border-white/20 border-t-accent-primary rounded-full animate-spin" />
          <p className="text-text-secondary text-sm">Loading video...</p>
        </div>
      </div>
    );
  }

  // ── Error state ──────────────────────────────────────────────────
  if (error || !file) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-center">
          <div className="w-20 h-20 mx-auto mb-6 bg-red-500/10 rounded-full flex items-center justify-center">
            <svg
              className="w-10 h-10 text-red-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z"
              />
            </svg>
          </div>
          <h2 className="text-xl font-semibold text-text-primary mb-2">
            Failed to load video
          </h2>
          <p className="text-text-secondary mb-6">
            {error || 'Video not found'}
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-accent-primary hover:bg-accent-hover rounded-lg transition-colors text-white font-medium"
          >
            ← Back to browse
          </Link>
        </div>
      </div>
    );
  }

  const category = categorizeFile(file);
  const resolution = getResolution(file);

  return (
    <div className="min-h-screen bg-black">
      {/* ── Video Player ──────────────────────────────────────── */}
      <div className="w-full h-[60vh] lg:h-[70vh] relative">
        <VideoPlayer
          src={`/api/drive/stream/${id}`}
          title={file.name}
          fileId={id}
          onBack={() => {
            if (file.parents?.[0]) {
              router.push(`/folder/${file.parents[0]}`);
            } else {
              router.push('/');
            }
          }}
          nextVideo={nextVideo ? { id: nextVideo.id, name: nextVideo.name } : null}
          prevVideo={prevVideo ? { id: prevVideo.id, name: prevVideo.name } : null}
          onNext={nextVideo ? () => navigateToVideo(nextVideo.id) : undefined}
          onPrev={prevVideo ? () => navigateToVideo(prevVideo.id) : undefined}
        />
      </div>

      {/* ── Video details panel ───────────────────────────────── */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Toggle details button (mobile) */}
        <button
          onClick={() => setShowDetails(!showDetails)}
          className="lg:hidden flex items-center gap-2 mb-4 text-sm text-text-secondary hover:text-text-primary transition-colors"
        >
          <svg
            className={`w-4 h-4 transition-transform ${
              showDetails ? 'rotate-90' : ''
            }`}
            fill="currentColor"
            viewBox="0 0 24 24"
          >
            <path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z" />
          </svg>
          {showDetails ? 'Hide' : 'Show'} details
        </button>

        <div
          className={`transition-all duration-300 ${
            showDetails ? 'block' : 'hidden lg:block'
          }`}
        >
          {/* Title */}
          <h1 className="text-2xl lg:text-3xl font-bold text-text-primary mb-4">
            {file.name}
          </h1>

          {/* Meta badges */}
          <div className="flex flex-wrap items-center gap-3 mb-6">
            <span
              className={`px-3 py-1 text-sm rounded-full border ${getCategoryColor(category)}`}
            >
              {getCategoryIcon(category)}{' '}
              {category === 'series'
                ? 'Series'
                : category === 'movie'
                  ? 'Movie'
                  : 'Video'}
            </span>
            {resolution && (
              <span className="px-3 py-1 text-sm rounded-full bg-white/10 text-white/80 border border-white/10">
                {resolution}
              </span>
            )}
            {file.size && (
              <span className="px-3 py-1 text-sm rounded-full bg-white/10 text-white/80 border border-white/10">
                {formatSize(file.size)}
              </span>
            )}
            {file.videoMediaMetadata?.durationMillis && (
              <span className="px-3 py-1 text-sm rounded-full bg-white/10 text-white/80 border border-white/10">
                {formatDuration(file.videoMediaMetadata.durationMillis)}
              </span>
            )}
          </div>

          {/* File info */}
          <div className="bg-surface-card border border-surface-border rounded-xl p-5">
            <h2 className="text-sm font-semibold text-text-secondary uppercase tracking-wider mb-4">
              File information
            </h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-text-muted mb-1">Format</dt>
                <dd className="text-text-primary font-medium">
                  {file.mimeType?.split('/').pop()?.toUpperCase() || 'Unknown'}
                </dd>
              </div>
              {file.videoMediaMetadata?.width &&
                file.videoMediaMetadata?.height && (
                  <div>
                    <dt className="text-text-muted mb-1">Resolution</dt>
                    <dd className="text-text-primary font-medium">
                      {file.videoMediaMetadata.width} ×{' '}
                      {file.videoMediaMetadata.height}
                    </dd>
                  </div>
                )}
              {file.createdTime && (
                <div>
                  <dt className="text-text-muted mb-1">Added</dt>
                  <dd className="text-text-primary font-medium">
                    {new Date(file.createdTime).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </dd>
                </div>
              )}
              {file.size && (
                <div>
                  <dt className="text-text-muted mb-1">File size</dt>
                  <dd className="text-text-primary font-medium">
                    {formatSize(file.size)}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          {/* Episode navigation (if siblings exist) */}
          {siblings.length > 1 && (
            <div className="mt-8">
              <h2 className="text-sm font-semibold text-text-secondary uppercase tracking-wider mb-4">
                Episodes ({siblings.length})
              </h2>
              <div className="grid gap-2 max-h-80 overflow-y-auto pr-2">
                {siblings.map((sibling, idx) => (
                  <Link
                    key={sibling.id}
                    href={`/watch/${sibling.id}`}
                    className={`flex items-center gap-4 p-3 rounded-lg transition-all ${
                      sibling.id === id
                        ? 'bg-accent-primary/20 border border-accent-primary/30 text-accent-primary'
                        : 'bg-surface-card border border-surface-border hover:bg-surface-hover text-text-primary'
                    }`}
                  >
                    <span className="text-sm font-mono text-text-muted w-8 text-right">
                      {idx + 1}
                    </span>
                    <span className="text-sm truncate flex-1">
                      {sibling.name}
                    </span>
                    {sibling.videoMediaMetadata?.durationMillis && (
                      <span className="text-xs text-text-muted tabular-nums">
                        {formatDuration(
                          sibling.videoMediaMetadata.durationMillis
                        )}
                      </span>
                    )}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function formatDuration(millis: string): string {
  const totalSeconds = Math.floor(Number(millis) / 1000);
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  if (h > 0)
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}
