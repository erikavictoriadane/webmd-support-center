import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchSupportCenterData } from './api/wpClient';
import { ArticleGrid } from './components/ArticleGrid';
import { ArticleReader } from './components/ArticleReader';
import { FilterBar } from './components/FilterBar';
import { HeroSearch } from './components/HeroSearch';
import { SupportCta } from './components/SupportCta';
import type { SupportArticle, SupportTerm } from './types/support';
import {
  buildArticleUrl,
  buildIndexUrl,
  resolveActiveSlugFromLocation,
} from './utils/routing';
import type { SupportCenterRuntimeConfig } from './vite-env';

interface AppProps {
  config?: SupportCenterRuntimeConfig;
}

function scoreArticleMatch(article: SupportArticle, query: string): number {
  const q = query.trim().toLowerCase();
  if (!q) {
    return 1;
  }

  let score = 0;
  if (article.title.toLowerCase().includes(q)) {
    score += 10;
  }
  if (
    article.categories.some((c) => c.name.toLowerCase().includes(q)) ||
    article.tags.some((t) => t.name.toLowerCase().includes(q))
  ) {
    score += 6;
  }
  if (article.excerpt.toLowerCase().includes(q)) {
    score += 4;
  }
  const bodySource = article.isHtmlFallback ? article.htmlFallback : article.markdownBody;
  if (bodySource.toLowerCase().includes(q)) {
    score += 1;
  }

  return score;
}

function scrollToAppTop(headerOffsetPx: number) {
  const root = document.getElementById('support-center-root');
  if (!root) {
    return;
  }
  const top = root.getBoundingClientRect().top + window.scrollY - headerOffsetPx;
  window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
}

export function App({ config }: AppProps) {
  const [articles, setArticles] = useState<SupportArticle[]>([]);
  const [categories, setCategories] = useState<SupportTerm[]>([]);
  const [tags, setTags] = useState<SupportTerm[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');
  const [reloadToken, setReloadToken] = useState(0);

  const [activeSlug, setActiveSlug] = useState<string>(() =>
    resolveActiveSlugFromLocation(config)
  );
  const [pendingAnchor, setPendingAnchor] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.hash.replace(/^#/, '') : ''
  );
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedTag, setSelectedTag] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!config?.restEndpoint) {
      setStatus('error');
      setErrorMsg('Support Center REST configuration is missing.');
      return;
    }

    const controller = new AbortController();
    setStatus('loading');
    setErrorMsg('');

    fetchSupportCenterData(config, controller.signal)
      .then((dataset) => {
        setArticles(dataset.articles);
        setCategories(dataset.categories);
        setTags(dataset.tags);
        setStatus('ready');
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load support articles.');
        setStatus('error');
      });

    return () => controller.abort();
  }, [config, reloadToken]);

  useEffect(() => {
    const handlePopState = () => {
      setActiveSlug(resolveActiveSlugFromLocation(config));
      setPendingAnchor(window.location.hash.replace(/^#/, ''));
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [config]);

  const activeArticle = useMemo(() => {
    if (!activeSlug) {
      return null;
    }
    return articles.find((a) => a.slug === activeSlug) ?? null;
  }, [articles, activeSlug]);

  const heroTitle = config?.ui?.heroTitle || 'Support Center';
  const heroSubtitle =
    config?.ui?.heroSubtitle || 'Search guides, tutorials, and frequently asked questions.';
  const searchPlaceholder = config?.ui?.searchPlaceholder || 'Search articles...';
  const headerOffsetPx = config?.ui?.headerOffsetPx ?? 0;

  useEffect(() => {
    if (activeArticle) {
      document.title = `${activeArticle.title} | ${heroTitle}`;
    } else {
      document.title = heroTitle;
    }
  }, [activeArticle, heroTitle]);

  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim();

    const matched = articles.filter((article) => {
      if (
        selectedCategory &&
        !article.categories.some((cat) => cat.slug === selectedCategory)
      ) {
        return false;
      }
      if (selectedTag && !article.tags.some((tag) => tag.slug === selectedTag)) {
        return false;
      }
      return scoreArticleMatch(article, q) > 0;
    });

    if (!q) {
      return matched;
    }

    return [...matched].sort((a, b) => {
      const scoreDiff = scoreArticleMatch(b, q) - scoreArticleMatch(a, q);
      if (scoreDiff !== 0) {
        return scoreDiff;
      }
      return 0;
    });
  }, [articles, selectedCategory, selectedTag, searchQuery]);

  const openArticle = useCallback(
    (slug: string, hash = '') => {
      const nextUrl = buildArticleUrl(slug, config) + (hash ? `#${hash}` : '');
      window.history.pushState({ slug }, '', nextUrl);
      setActiveSlug(slug);
      setPendingAnchor(hash);
      if (!hash) {
        scrollToAppTop(headerOffsetPx);
      }
    },
    [config, headerOffsetPx]
  );

  const navigateIndex = useCallback(
    (opts?: { category?: string; tag?: string }) => {
      const nextUrl = buildIndexUrl(config);
      window.history.pushState({}, '', nextUrl);
      setActiveSlug('');
      setPendingAnchor('');
      if (opts?.category !== undefined) {
        setSelectedCategory(opts.category);
        setSelectedTag('');
      } else if (opts?.tag !== undefined) {
        setSelectedTag(opts.tag);
        setSelectedCategory('');
      }
      scrollToAppTop(headerOffsetPx);
    },
    [config, headerOffsetPx]
  );

  const clearAllFilters = useCallback(() => {
    setSelectedCategory('');
    setSelectedTag('');
    setSearchQuery('');
  }, []);

  const handleAnchorHandled = useCallback(() => {
    setPendingAnchor('');
  }, []);

  return (
    <div className="sc-shell">
      {status === 'loading' && (
        <div className="sc-loading" aria-busy="true" aria-label="Loading Support Center">
          <div className="sc-skeleton-hero" />
          <div className="sc-skeleton-grid">
            <div className="sc-skeleton-card" />
            <div className="sc-skeleton-card" />
            <div className="sc-skeleton-card" />
          </div>
        </div>
      )}

      {status === 'error' && (
        <div className="sc-error-card" role="alert">
          <h2 className="sc-empty-title">Unable to load support articles</h2>
          <p className="sc-empty-body">{errorMsg}</p>
          <button
            type="button"
            className="sc-action-primary"
            onClick={() => setReloadToken((c) => c + 1)}
          >
            Try again
          </button>
        </div>
      )}

      {status === 'ready' && activeSlug && !activeArticle && (
        <div className="sc-empty-state">
          <h1 className="sc-empty-title">Article not found</h1>
          <p className="sc-empty-body">
            The requested support article could not be found or may have been moved.
          </p>
          <button
            type="button"
            className="sc-action-primary"
            onClick={() => navigateIndex()}
          >
            Browse all articles
          </button>
        </div>
      )}

      {status === 'ready' && activeArticle && (
        <ArticleReader
          article={activeArticle}
          allArticles={articles}
          config={config}
          pendingAnchor={pendingAnchor}
          onAnchorHandled={handleAnchorHandled}
          onNavigateIndex={navigateIndex}
          onOpenArticle={openArticle}
        />
      )}

      {status === 'ready' && !activeSlug && (
        <>
          <HeroSearch
            title={heroTitle}
            subtitle={heroSubtitle}
            placeholder={searchPlaceholder}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            totalCount={articles.length}
            filteredCount={filteredArticles.length}
            isLoading={false}
          />
          <FilterBar
            categories={categories}
            tags={tags}
            totalArticleCount={articles.length}
            selectedCategory={selectedCategory}
            selectedTag={selectedTag}
            searchQuery={searchQuery}
            onSelectCategory={setSelectedCategory}
            onSelectTag={setSelectedTag}
            onClearAll={clearAllFilters}
          />
          <ArticleGrid
            articles={filteredArticles}
            config={config}
            onOpenArticle={openArticle}
            onResetFilters={clearAllFilters}
          />
        </>
      )}

      <SupportCta cta={config?.cta} />
    </div>
  );
}
