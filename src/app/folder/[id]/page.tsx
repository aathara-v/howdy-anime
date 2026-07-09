'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import type { DriveFile, FolderContents } from '@/types';
import SearchBar from '@/components/SearchBar';
import FileGrid from '@/components/FileGrid';

/**
 * Folder browse page — displays the contents of a specific Google Drive folder.
 * Supports searching within the folder and breadcrumb navigation.
 */
export default function FolderPage() {
  const { id } = useParams<{ id: string }>();

  const [data, setData] = useState<FolderContents | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<DriveFile[] | null>(null);
  const [searching, setSearching] = useState(false);

  // Fetch folder contents when the ID changes
  useEffect(() => {
    fetchFolder(id);
  }, [id]);

  const fetchFolder = async (folderId: string) => {
    setLoading(true);
    setError(null);
    setSearchQuery('');
    setSearchResults(null);
    try {
      const res = await fetch(`/api/drive/files?folderId=${folderId}`);
      if (!res.ok) throw new Error('Failed to load folder');
      const result = await res.json();
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  // Search within this folder
  const handleSearch = useCallback(
    async (query: string) => {
      setSearchQuery(query);

      if (!query) {
        setSearchResults(null);
        return;
      }

      setSearching(true);
      try {
        const res = await fetch(
          `/api/drive/files?folderId=${id}&query=${encodeURIComponent(query)}`
        );
        if (!res.ok) throw new Error('Search failed');
        const result = await res.json();
        setSearchResults(result.files || []);
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    },
    [id]
  );

  return (
    <div className="min-h-screen">
      {/* ── Header ────────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 bg-surface-primary/80 backdrop-blur-xl border-b border-surface-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center gap-6">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-3 flex-shrink-0">
            <div className="w-9 h-9 bg-gradient-to-br from-accent-primary to-purple-600 rounded-lg flex items-center justify-center shadow-lg shadow-accent-glow/20">
              <span className="text-white text-lg">🎬</span>
            </div>
            <h1 className="text-xl font-bold bg-gradient-to-r from-accent-primary to-purple-400 bg-clip-text text-transparent hidden sm:block">
              Howdy Anime
            </h1>
          </Link>

          {/* Search */}
          <div className="flex-1 flex justify-center">
            <SearchBar
              onSearch={handleSearch}
              placeholder={`Search in ${data?.currentFolder.name || 'folder'}...`}
            />
          </div>
        </div>
      </header>

      {/* ── Main content ──────────────────────────────────────── */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Error state */}
        {error && (
          <div className="mb-8 p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-center animate-fade-in">
            <p className="font-medium">Failed to load folder</p>
            <p className="text-sm mt-1 text-red-400/70">{error}</p>
            <button
              onClick={() => fetchFolder(id)}
              className="mt-3 px-4 py-1.5 bg-red-500/20 hover:bg-red-500/30 rounded-lg text-sm transition-colors"
            >
              Try again
            </button>
          </div>
        )}

        {/* Loading skeleton */}
        {loading && !data && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="aspect-video shimmer rounded-xl mb-3" />
                <div className="h-4 shimmer rounded w-3/4 mb-2" />
                <div className="h-3 shimmer rounded w-1/2" />
              </div>
            ))}
          </div>
        )}

        {/* Search results */}
        {searchResults !== null && (
          <div className="animate-fade-in">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-semibold text-text-primary">
                Search results for{' '}
                <span className="text-accent-primary">
                  &ldquo;{searchQuery}&rdquo;
                </span>
              </h2>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSearchResults(null);
                }}
                className="text-sm text-text-secondary hover:text-text-primary transition-colors"
              >
                Clear search
              </button>
            </div>

            {searching ? (
              <div className="flex justify-center py-12">
                <div className="w-8 h-8 border-2 border-accent-primary/30 border-t-accent-primary rounded-full animate-spin" />
              </div>
            ) : (
              <FileGrid files={searchResults} showCategories={false} />
            )}
          </div>
        )}

        {/* Folder contents */}
        {searchResults === null && data && (
          <div className="animate-fade-in">
            {/* Breadcrumb navigation */}
            {data.breadcrumbs.length > 0 && (
              <nav className="flex items-center gap-2 mb-6 text-sm flex-wrap">
                {data.breadcrumbs.map((crumb, i) => (
                  <span key={crumb.id} className="flex items-center gap-2">
                    {i > 0 && (
                      <svg
                        className="w-4 h-4 text-text-muted"
                        fill="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z" />
                      </svg>
                    )}
                    <Link
                      href={
                        i === 0 ? '/' : `/folder/${crumb.id}`
                      }
                      className={`transition-colors ${
                        i === data.breadcrumbs.length - 1
                          ? 'text-text-primary font-medium'
                          : 'text-text-secondary hover:text-accent-primary'
                      }`}
                    >
                      {crumb.name}
                    </Link>
                  </span>
                ))}
              </nav>
            )}

            <FileGrid files={data.files} folderId={data.currentFolder.id} />
          </div>
        )}
      </main>

      {/* ── Footer ────────────────────────────────────────────── */}
      <footer className="border-t border-surface-border py-6 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center text-sm text-text-muted">
          Howdy Anime — Stream your collection
        </div>
      </footer>
    </div>
  );
}
