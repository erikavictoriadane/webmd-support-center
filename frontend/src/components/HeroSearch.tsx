import { useId } from 'react';

interface HeroSearchProps {
  title: string;
  subtitle: string;
  placeholder: string;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  totalCount: number;
  filteredCount: number;
  isLoading: boolean;
}

export function HeroSearch({
  title,
  subtitle,
  placeholder,
  searchQuery,
  onSearchChange,
  totalCount,
  filteredCount,
  isLoading,
}: HeroSearchProps) {
  const searchId = useId();

  return (
    <header className="sc-hero">
      <div className="sc-hero-copy">
        <h1 className="sc-hero-title">{title}</h1>
        {subtitle && <p className="sc-hero-subtitle">{subtitle}</p>}
      </div>

      <div className="sc-search-wrap">
        <label htmlFor={searchId} className="sc-visually-hidden">
          Search support articles
        </label>
        <div className="sc-search-box">
          <svg
            className="sc-search-icon"
            aria-hidden="true"
            viewBox="0 0 20 20"
            fill="none"
            width="18"
            height="18"
          >
            <path
              d="M14.5 14.5L18 18M16 9a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
            />
          </svg>
          <input
            id={searchId}
            type="search"
            className="sc-search-input"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={placeholder}
            autoComplete="off"
          />
          {searchQuery && (
            <button
              type="button"
              className="sc-search-clear"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
            >
              Clear
            </button>
          )}
        </div>
        <p className="sc-search-status" aria-live="polite">
          {isLoading
            ? 'Loading support articles...'
            : filteredCount === totalCount
              ? `Showing all ${totalCount} ${totalCount === 1 ? 'article' : 'articles'}`
              : `Showing ${filteredCount} of ${totalCount} ${totalCount === 1 ? 'article' : 'articles'}`}
        </p>
      </div>
    </header>
  );
}
