import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import type { SupportArticle } from '../types/support';
import type { SupportCenterRuntimeConfig } from '../vite-env';
import { hydrateInlineVideos, renderMarkdownArticle, safeSetArticleHtml } from '../utils/markdown';
import { buildArticleUrl, buildIndexUrl, parseInternalArticleHref } from '../utils/routing';
import { resolveVideoEmbed } from '../utils/video';
import { ImageLightbox, type LightboxImage } from './ImageLightbox';

interface ArticleReaderProps {
  article: SupportArticle;
  allArticles: SupportArticle[];
  config?: SupportCenterRuntimeConfig;
  pendingAnchor: string;
  onAnchorHandled: () => void;
  onNavigateIndex: (opts?: { category?: string; tag?: string }) => void;
  onOpenArticle: (slug: string, hash?: string) => void;
}

function formatDate(gmt: string): string {
  if (!gmt) {
    return '';
  }
  const date = new Date(gmt.endsWith('Z') ? gmt : `${gmt}Z`);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function ArticleReader({
  article,
  allArticles,
  config,
  pendingAnchor,
  onAnchorHandled,
  onNavigateIndex,
  onOpenArticle,
}: ArticleReaderProps) {
  const proseRef = useRef<HTMLDivElement | null>(null);
  const [lightboxImage, setLightboxImage] = useState<LightboxImage | null>(null);

  const rendered = useMemo(() => {
    if (article.isHtmlFallback) {
      return { html: article.htmlFallback, headings: [] };
    }
    return renderMarkdownArticle(article.markdownBody, article.title);
  }, [article]);

  const videoEmbed = useMemo(() => {
    if (!article.videoUrl) {
      return null;
    }
    return resolveVideoEmbed(article.videoUrl, article.title);
  }, [article]);

  const relatedArticles = useMemo(() => {
    const bySlug = new Map(allArticles.map((item) => [item.slug, item]));
    const resolved: SupportArticle[] = [];

    for (const relSlug of article.relatedArticles) {
      const match = bySlug.get(relSlug);
      if (match && match.id !== article.id) {
        resolved.push(match);
      }
    }

    if (resolved.length > 0) {
      return resolved.slice(0, 3);
    }

    const categoryIds = new Set(article.categories.map((c) => c.id));
    return allArticles
      .filter(
        (item) =>
          item.id !== article.id &&
          item.categories.some((cat) => categoryIds.has(cat.id))
      )
      .slice(0, 3);
  }, [allArticles, article]);

  useEffect(() => {
    const container = proseRef.current;
    if (!container) {
      return;
    }

    let cancelled = false;
    safeSetArticleHtml(container, rendered.html).then(() => {
      if (cancelled) {
        return;
      }

      hydrateInlineVideos(container, article.title);

      if (pendingAnchor) {
        const target = container.querySelector<HTMLElement>(`#${CSS.escape(pendingAnchor)}`);
        if (target) {
          const offset = (config?.ui?.headerOffsetPx ?? 0) + 16;
          const top = target.getBoundingClientRect().top + window.scrollY - offset;
          window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
        }
        onAnchorHandled();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [rendered.html, pendingAnchor, config?.ui?.headerOffsetPx, onAnchorHandled]);

  const handleProseClick = (e: MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (!target) {
      return;
    }

    const anchor = target.closest('a');
    if (anchor instanceof HTMLAnchorElement) {
      const rawHref = anchor.getAttribute('href') || '';
      const internal = parseInternalArticleHref(rawHref);
      if (internal) {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
          return;
        }
        e.preventDefault();
        onOpenArticle(internal.slug, internal.hash);
        return;
      }

      if (rawHref.startsWith('#')) {
        const id = rawHref.slice(1);
        const headingEl = proseRef.current?.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
        if (headingEl) {
          e.preventDefault();
          const offset = (config?.ui?.headerOffsetPx ?? 0) + 16;
          const top = headingEl.getBoundingClientRect().top + window.scrollY - offset;
          window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
        }
      }
      return;
    }

    const img = target.closest('img');
    if (img instanceof HTMLImageElement && img.src) {
      e.preventDefault();
      setLightboxImage({
        src: img.currentSrc || img.src,
        alt: img.alt || article.title,
      });
    }
  };

  const scrollToHeading = (e: MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    const headingEl = proseRef.current?.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
    if (headingEl) {
      const offset = (config?.ui?.headerOffsetPx ?? 0) + 16;
      const top = headingEl.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
  };

  const primaryCategory = article.categories[0];
  const updatedLabel = formatDate(article.modifiedGmt);
  const indexHref = buildIndexUrl(config);

  return (
    <article className="sc-reader">
      <nav className="sc-breadcrumbs" aria-label="Breadcrumb">
        <a
          href={indexHref}
          className="sc-breadcrumb-link"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            onNavigateIndex();
          }}
        >
          {config?.ui?.heroTitle || 'Support Center'}
        </a>
        {primaryCategory && (
          <>
            <span className="sc-breadcrumb-sep" aria-hidden="true">
              /
            </span>
            <button
              type="button"
              className="sc-breadcrumb-btn"
              onClick={() => onNavigateIndex({ category: primaryCategory.slug })}
            >
              {primaryCategory.name}
            </button>
          </>
        )}
        <span className="sc-breadcrumb-sep" aria-hidden="true">
          /
        </span>
        <span className="sc-breadcrumb-current" aria-current="page">
          {article.title}
        </span>
      </nav>

      <header className="sc-reader-header">
        <div className="sc-card-badges">
          {primaryCategory && <span className="sc-badge-category">{primaryCategory.name}</span>}
          {article.featured && <span className="sc-badge-featured">Featured</span>}
          {article.mediaType === 'video' && <span className="sc-badge-media">Video Guide</span>}
        </div>

        <h1 className="sc-reader-title">{article.title}</h1>

        {article.excerpt && <p className="sc-reader-excerpt">{article.excerpt}</p>}

        <div className="sc-reader-meta-row">
          <span>{article.readingTimeMinutes} min read</span>
          {updatedLabel && <span>Updated {updatedLabel}</span>}
        </div>

        {article.tags.length > 0 && (
          <div className="sc-reader-tags" aria-label="Article topics">
            {article.tags.map((tag) => (
              <button
                key={tag.id}
                type="button"
                className="sc-tag-chip"
                onClick={() => onNavigateIndex({ tag: tag.slug })}
              >
                #{tag.name}
              </button>
            ))}
          </div>
        )}
      </header>

      {videoEmbed && (
        <section className="sc-video-section" aria-label="Video walkthrough">
          <div className="sc-video-frame-wrap">
            {videoEmbed.kind === 'iframe' ? (
              <iframe
                src={videoEmbed.src}
                title={videoEmbed.title}
                className="sc-video-frame"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
                loading="lazy"
              />
            ) : (
              <video controls className="sc-video-frame" preload="metadata">
                <source src={videoEmbed.src} />
              </video>
            )}
          </div>
        </section>
      )}

      <div className={`sc-reader-layout${rendered.headings.length >= 2 ? ' has-toc' : ''}`}>
        <div className="sc-reader-main">
          <div
            ref={proseRef}
            className="sc-prose"
            onClick={handleProseClick}
          />

          {article.galleryImages.length > 0 && (
            <section className="sc-gallery-section" aria-label="Supporting screenshots">
              <h2 className="sc-section-heading">Additional Screenshots</h2>
              <div className="sc-gallery-grid">
                {article.galleryImages.map((url, idx) => (
                  <button
                    key={url}
                    type="button"
                    className="sc-gallery-thumb-btn"
                    onClick={() =>
                      setLightboxImage({
                        src: url,
                        alt: `${article.title} screenshot ${idx + 1}`,
                      })
                    }
                  >
                    <img
                      src={url}
                      alt={`${article.title} screenshot ${idx + 1}`}
                      className="sc-gallery-thumb"
                      loading="lazy"
                      decoding="async"
                    />
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>

        {rendered.headings.length >= 2 && (
          <aside className="sc-toc-aside" aria-label="On this page">
            <nav className="sc-toc-box">
              <h2 className="sc-toc-title">On This Page</h2>
              <ul className="sc-toc-list">
                {rendered.headings.map((h) => (
                  <li key={h.id} className={`sc-toc-item sc-toc-level-${h.level}`}>
                    <a
                      href={`#${h.id}`}
                      className="sc-toc-link"
                      onClick={(e) => scrollToHeading(e, h.id)}
                    >
                      {h.text}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </aside>
        )}
      </div>

      {relatedArticles.length > 0 && (
        <section className="sc-related-section" aria-label="Related articles">
          <h2 className="sc-section-heading">Related Articles</h2>
          <div className="sc-related-grid">
            {relatedArticles.map((rel) => {
              const relHref = buildArticleUrl(rel.slug, config);
              const relCat = rel.categories[0];
              return (
                <a
                  key={rel.id}
                  href={relHref}
                  className="sc-related-card"
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
                      return;
                    }
                    e.preventDefault();
                    onOpenArticle(rel.slug);
                  }}
                >
                  {relCat && <span className="sc-related-cat">{relCat.name}</span>}
                  <strong className="sc-related-title">{rel.title}</strong>
                  {rel.excerpt && <span className="sc-related-excerpt">{rel.excerpt}</span>}
                </a>
              );
            })}
          </div>
        </section>
      )}

      <div className="sc-reader-footer-nav">
        <a
          href={indexHref}
          className="sc-back-link"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            onNavigateIndex();
          }}
        >
          ← Back to all articles
        </a>
      </div>

      <ImageLightbox image={lightboxImage} onClose={() => setLightboxImage(null)} />
    </article>
  );
}
