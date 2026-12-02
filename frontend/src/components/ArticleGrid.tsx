import type { MouseEvent } from 'react';
import type { SupportArticle } from '../types/support';
import type { SupportCenterRuntimeConfig } from '../vite-env';
import { buildArticleUrl } from '../utils/routing';

interface ArticleGridProps {
  articles: SupportArticle[];
  config?: SupportCenterRuntimeConfig;
  onOpenArticle: (slug: string) => void;
  onResetFilters: () => void;
}

export function ArticleGrid({
  articles,
  config,
  onOpenArticle,
  onResetFilters,
}: ArticleGridProps) {
  if (articles.length === 0) {
    return (
      <div className="sc-empty-state">
        <h2 className="sc-empty-title">No matching articles found</h2>
        <p className="sc-empty-body">
          Try clearing one of your active filters or searching with broader keywords.
        </p>
        <button type="button" className="sc-action-primary" onClick={onResetFilters}>
          Reset all filters
        </button>
      </div>
    );
  }

  const handleLinkClick = (e: MouseEvent<HTMLAnchorElement>, slug: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    onOpenArticle(slug);
  };

  return (
    <div className="sc-article-grid">
      {articles.map((article) => {
        const primaryCat = article.categories[0];
        const href = buildArticleUrl(article.slug, config);

        return (
          <article key={article.id} className="sc-article-card">
            {article.featuredImageUrl && (
              <div className="sc-card-thumb-wrap">
                <img
                  src={article.featuredImageUrl}
                  alt={article.featuredImageAlt || article.title}
                  className="sc-card-thumb"
                  loading="lazy"
                  decoding="async"
                />
              </div>
            )}

            <div className="sc-card-body">
              <div className="sc-card-badges">
                {primaryCat && <span className="sc-badge-category">{primaryCat.name}</span>}
                {article.featured && <span className="sc-badge-featured">Featured</span>}
                {article.mediaType === 'video' && (
                  <span className="sc-badge-media">Video Guide</span>
                )}
              </div>

              <h2 className="sc-card-title">
                <a
                  href={href}
                  className="sc-card-link"
                  onClick={(e) => handleLinkClick(e, article.slug)}
                >
                  {article.title}
                </a>
              </h2>

              {article.excerpt && <p className="sc-card-excerpt">{article.excerpt}</p>}

              <div className="sc-card-footer">
                {article.tags.length > 0 && (
                  <div className="sc-card-tags">
                    {article.tags.slice(0, 3).map((tag) => (
                      <span key={tag.id} className="sc-card-tag">
                        #{tag.name}
                      </span>
                    ))}
                  </div>
                )}
                <span className="sc-card-meta">
                  {article.readingTimeMinutes} min read
                </span>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
