import { useState } from 'react';
import type { SupportTerm } from '../types/support';

const COLLAPSED_TAG_LIMIT = 8;

interface FilterBarProps {
  categories: SupportTerm[];
  tags: SupportTerm[];
  totalArticleCount: number;
  selectedCategory: string;
  selectedTag: string;
  searchQuery: string;
  onSelectCategory: (slug: string) => void;
  onSelectTag: (slug: string) => void;
  onClearAll: () => void;
}

export function FilterBar({
  categories,
  tags,
  totalArticleCount,
  selectedCategory,
  selectedTag,
  searchQuery,
  onSelectCategory,
  onSelectTag,
  onClearAll,
}: FilterBarProps) {
  const [tagsExpanded, setTagsExpanded] = useState(false);

  const visibleTags = (() => {
    if (tagsExpanded || tags.length <= COLLAPSED_TAG_LIMIT) {
      return tags;
    }
    const sliced = tags.slice(0, COLLAPSED_TAG_LIMIT);
    if (selectedTag && !sliced.some((t) => t.slug === selectedTag)) {
      const selectedObj = tags.find((t) => t.slug === selectedTag);
      if (selectedObj) {
        return [...sliced, selectedObj];
      }
    }
    return sliced;
  })();

  const hiddenTagCount = Math.max(0, tags.length - visibleTags.length);
  const hasActiveFilters = Boolean(selectedCategory || selectedTag || searchQuery.trim());

  const activeCategoryName = categories.find((c) => c.slug === selectedCategory)?.name;
  const activeTagName = tags.find((t) => t.slug === selectedTag)?.name;

  return (
    <section className="sc-filters" aria-label="Filter support articles">
      {categories.length > 0 && (
        <div className="sc-filter-group">
          <span className="sc-filter-label">Categories</span>
          <div className="sc-pill-row" role="group" aria-label="Filter by category">
            <button
              type="button"
              className={`sc-cat-pill${selectedCategory === '' ? ' is-active' : ''}`}
              aria-pressed={selectedCategory === ''}
              onClick={() => onSelectCategory('')}
            >
              <span>All</span>
              <span className="sc-pill-count">{totalArticleCount}</span>
            </button>
            {categories.map((cat) => {
              const isActive = selectedCategory === cat.slug;
              return (
                <button
                  key={cat.id}
                  type="button"
                  className={`sc-cat-pill${isActive ? ' is-active' : ''}`}
                  aria-pressed={isActive}
                  onClick={() => onSelectCategory(isActive ? '' : cat.slug)}
                >
                  <span>{cat.name}</span>
                  <span className="sc-pill-count">{cat.count}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {tags.length > 0 && (
        <div className="sc-filter-group">
          <span className="sc-filter-label">Topics</span>
          <div className="sc-pill-row" role="group" aria-label="Filter by topic tag">
            {visibleTags.map((tag) => {
              const isActive = selectedTag === tag.slug;
              return (
                <button
                  key={tag.id}
                  type="button"
                  className={`sc-tag-chip${isActive ? ' is-active' : ''}`}
                  aria-pressed={isActive}
                  onClick={() => onSelectTag(isActive ? '' : tag.slug)}
                >
                  <span>#{tag.name}</span>
                  <span className="sc-chip-count">{tag.count}</span>
                </button>
              );
            })}
            {(hiddenTagCount > 0 || tagsExpanded) && tags.length > COLLAPSED_TAG_LIMIT && (
              <button
                type="button"
                className="sc-tag-toggle"
                onClick={() => setTagsExpanded((prev) => !prev)}
                aria-expanded={tagsExpanded}
              >
                {tagsExpanded ? 'Show fewer' : `+${hiddenTagCount} more`}
              </button>
            )}
          </div>
        </div>
      )}

      {hasActiveFilters && (
        <div className="sc-active-filters">
          <div className="sc-active-chips">
            <span className="sc-active-label">Active:</span>
            {activeCategoryName && (
              <button
                type="button"
                className="sc-active-chip"
                onClick={() => onSelectCategory('')}
              >
                Category: {activeCategoryName} ×
              </button>
            )}
            {activeTagName && (
              <button
                type="button"
                className="sc-active-chip"
                onClick={() => onSelectTag('')}
              >
                Tag: #{activeTagName} ×
              </button>
            )}
            {searchQuery.trim() && (
              <span className="sc-active-query">Query: “{searchQuery.trim()}”</span>
            )}
          </div>
          <button type="button" className="sc-clear-all" onClick={onClearAll}>
            Clear filters
          </button>
        </div>
      )}
    </section>
  );
}
