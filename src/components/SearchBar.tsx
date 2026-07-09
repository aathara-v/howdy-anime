'use client';

import { useState, useRef, useEffect } from 'react';

interface SearchBarProps {
  onSearch: (query: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
}

/**
 * Search bar with debounced input and clear button.
 * Pressing Enter triggers an immediate search.
 */
export default function SearchBar({
  onSearch,
  placeholder = 'Search videos...',
  autoFocus,
}: SearchBarProps) {
  const [query, setQuery] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Debounce the search: wait 300ms after the user stops typing
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    // Don't search on empty input
    if (!query.trim()) {
      onSearch('');
      return;
    }

    debounceRef.current = setTimeout(() => {
      onSearch(query.trim());
    }, 300);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, onSearch]);

  // Keyboard shortcut: Ctrl/Cmd+K to focus
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  return (
    <div
      className={`relative w-full max-w-xl transition-all duration-200 ${
        isFocused ? 'max-w-2xl' : ''
      }`}
    >
      {/* Search icon */}
      <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none">
        <svg
          className="w-5 h-5 text-text-muted"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>
      </div>

      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            // Cancel debounce and search immediately
            if (debounceRef.current) clearTimeout(debounceRef.current);
            onSearch(query.trim());
          }
          if (e.key === 'Escape') {
            setQuery('');
            inputRef.current?.blur();
          }
        }}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className={`w-full pl-12 pr-10 py-3 bg-surface-card border rounded-xl text-text-primary placeholder:text-text-muted text-sm transition-all outline-none ${
          isFocused
            ? 'border-accent-primary ring-2 ring-accent-glow shadow-lg shadow-accent-glow/10'
            : 'border-surface-border hover:border-surface-hover'
        }`}
      />

      {/* Clear button or keyboard hint */}
      <div className="absolute right-3 top-1/2 -translate-y-1/2">
        {query ? (
          <button
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            className="p-1 text-text-muted hover:text-text-primary transition-colors"
          >
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
              <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
            </svg>
          </button>
        ) : (
          <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 bg-surface-hover border border-surface-border rounded text-xs text-text-muted font-mono">
            ⌘K
          </kbd>
        )}
      </div>
    </div>
  );
}
