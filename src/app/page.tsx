'use client';

import { useState, useEffect, useCallback } from 'react';
import type { DriveFile, FolderContents } from '@/types';
import SearchBar from '@/components/SearchBar';
import FileGrid from '@/components/FileGrid';

/**
 * Home page — displays the root folder contents with search.
 */
export default function HomePage() {
  const [data, setData] = useState<FolderContents | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<DriveFile[] | null>(null);
  const [searching, setSearching] = useState(false);

  // Fetch root folder contents on mount
  useEffect(() => {
    fetchFolder();
  }, []);

  const fetchFolder = async (folderId?: string) => {
    setLoading(true);
    setError(null);
    try {
      const url = folderId
        ? `/api/drive/files?folderId=${folderId}`
        : '/api/drive/files';
      const res = await fetch(url);
      if (!res.ok) throw new Error('Failed to load folder');
      const result = await res.json();
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  // Search handler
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
          `/api/drive/files?query=${encodeURIComponent(query)}`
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
    []
  );

  return (
    <div className="min-h-screen">
      {/* ── Header ────────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 bg-surface-primary/80 backdrop-blur-xl border-b border-surface-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center gap-6">
          {/* Logo */}
          <a href="/" className="flex items-center gap-3 flex-shrink-0">
            <div className="w-9 h-9 bg-gradient-to-br from-accent-primary to-purple-600 rounded-lg flex items-center justify-center shadow-lg shadow-accent-glow/20">
              <span className="text-white text-lg">🎬</span>
            </div>
            <h1 className="text-xl font-bold bg-gradient-to-r from-accent-primary to-purple-400 bg-clip-text text-transparent hidden sm:block">
              Howdy Anime
            </h1>
          </a>

          {/* Search */}
          <div className="flex-1 flex justify-center">
            <SearchBar onSearch={handleSearch} />
          </div>
        </div>
      </header>

      {/* ── Main content ──────────────────────────────────────── */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Error state */}
        {error && (
          <div className="mb-8 p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-center animate-fade-in">
            <p className="font-medium">Failed to load content</p>
            <p className="text-sm mt-1 text-red-400/70">{error}</p>
            <button
              onClick={() => fetchFolder()}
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
            {/* Breadcrumb */}
            {data.breadcrumbs.length > 1 && (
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
                    <a
                      href={
                        crumb.id === data.breadcrumbs[0].id
                          ? '/'
                          : `/folder/${crumb.id}`
                      }
                      className={`transition-colors ${
                        i === data.breadcrumbs.length - 1
                          ? 'text-text-primary font-medium'
                          : 'text-text-secondary hover:text-accent-primary'
                      }`}
                    >
                      {crumb.name}
                    </a>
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
