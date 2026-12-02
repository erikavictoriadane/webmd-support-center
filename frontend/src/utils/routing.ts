import type { SupportCenterRuntimeConfig } from '../vite-env';

function normalizeBasePath(basePath: string | undefined): string {
  if (!basePath) {
    return '/';
  }
  const ensuredLeading = basePath.startsWith('/') ? basePath : `/${basePath}`;
  return ensuredLeading.endsWith('/') ? ensuredLeading : `${ensuredLeading}/`;
}

export function buildIndexUrl(config?: SupportCenterRuntimeConfig): string {
  const basePath = normalizeBasePath(config?.basePath);
  const url = new URL(basePath, window.location.origin);
  return `${url.pathname}`;
}

export function buildArticleUrl(slug: string, config?: SupportCenterRuntimeConfig): string {
  const basePath = normalizeBasePath(config?.basePath);
  const encodedSlug = encodeURIComponent(slug);

  if (config?.routingMode === 'path') {
    return `${basePath}${encodedSlug}/`;
  }

  return `${basePath}?article=${encodedSlug}`;
}

export function resolveActiveSlugFromLocation(config?: SupportCenterRuntimeConfig): string {
  const url = new URL(window.location.href);
  const querySlug = url.searchParams.get('article')?.trim();
  if (querySlug) {
    return querySlug;
  }

  if (config?.routingMode === 'path') {
    const basePath = normalizeBasePath(config.basePath);
    const currentPath = url.pathname.endsWith('/') ? url.pathname : `${url.pathname}/`;
    if (currentPath.startsWith(basePath) && currentPath.length > basePath.length) {
      const remainder = currentPath.slice(basePath.length).replace(/\/+$/, '');
      if (remainder && !remainder.includes('/')) {
        return decodeURIComponent(remainder);
      }
    }
  }

  return config?.initialArticleSlug?.trim() || '';
}

export interface InternalArticleTarget {
  slug: string;
  hash: string;
}

/**
 * Parse an internal ?article=<slug>#anchor link generated in Markdown articles.
 */
export function parseInternalArticleHref(href: string): InternalArticleTarget | null {
  if (!href) {
    return null;
  }

  if (href.startsWith('?')) {
    const [queryPart, hashPart = ''] = href.slice(1).split('#');
    const params = new URLSearchParams(queryPart);
    const slug = params.get('article')?.trim();
    if (slug) {
      return { slug, hash: hashPart };
    }
  }

  return null;
}
