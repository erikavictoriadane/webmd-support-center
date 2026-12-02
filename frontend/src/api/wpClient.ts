import type {
  SupportArticle,
  SupportTerm,
  WpArticleRaw,
  WpTermRaw,
} from '../types/support';
import type { SupportCenterRuntimeConfig } from '../vite-env';

const HTML_ENTITY_PARSER =
  typeof document !== 'undefined' ? document.createElement('textarea') : null;

/**
 * Decode HTML entities returned in WordPress REST rendered strings (e.g. &amp;).
 */
export function decodeHtmlEntities(input: string): string {
  if (!input) {
    return '';
  }
  if (!HTML_ENTITY_PARSER) {
    return input
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#039;|&apos;/g, "'");
  }
  HTML_ENTITY_PARSER.innerHTML = input;
  return HTML_ENTITY_PARSER.value;
}

/**
 * Strip HTML tags and normalize whitespace for WordPress excerpt strings.
 */
function cleanExcerpt(rendered: string | undefined): string {
  if (!rendered) {
    return '';
  }
  const stripped = rendered.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return decodeHtmlEntities(stripped);
}

function estimateReadingTime(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

function buildUrlWithParams(
  baseUrl: string,
  params: Record<string, string | number | boolean>
): string {
  const url = new URL(baseUrl, window.location.origin);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

/**
 * Fetch all pages from a WordPress REST collection endpoint using X-WP-TotalPages.
 */
async function fetchAllWpPages<T>(
  baseUrl: string,
  params: Record<string, string | number | boolean>,
  signal: AbortSignal
): Promise<T[]> {
  const firstUrl = buildUrlWithParams(baseUrl, { ...params, per_page: 100, page: 1 });
  const firstRes = await fetch(firstUrl, { signal });
  if (!firstRes.ok) {
    throw new Error(`WordPress REST request failed (${firstRes.status}) for ${baseUrl}`);
  }

  const firstItems = (await firstRes.json()) as T[];
  const totalPagesHeader = firstRes.headers.get('X-WP-TotalPages');
  const totalPages = totalPagesHeader ? Math.max(1, Number.parseInt(totalPagesHeader, 10)) : 1;

  if (totalPages <= 1) {
    return firstItems;
  }

  const remainingRequests: Promise<T[]>[] = [];
  for (let page = 2; page <= totalPages; page += 1) {
    const pageUrl = buildUrlWithParams(baseUrl, { ...params, per_page: 100, page });
    remainingRequests.push(
      fetch(pageUrl, { signal }).then(async (res) => {
        if (!res.ok) {
          throw new Error(`WordPress REST request failed (${res.status}) on page ${page}`);
        }
        return (await res.json()) as T[];
      })
    );
  }

  const remainingPages = await Promise.all(remainingRequests);
  return [firstItems, ...remainingPages].flat();
}

function normalizeTerm(raw: WpTermRaw, fallbackTaxonomy: 'support_category' | 'support_tag'): SupportTerm {
  const taxonomy =
    raw.taxonomy === 'support_category' || raw.taxonomy === 'support_tag'
      ? raw.taxonomy
      : fallbackTaxonomy;
  return {
    id: raw.id,
    name: decodeHtmlEntities(raw.name),
    slug: raw.slug,
    count: raw.count ?? 0,
    taxonomy,
  };
}

function normalizeArticle(
  raw: WpArticleRaw,
  categoryMap: Map<number, SupportTerm>,
  tagMap: Map<number, SupportTerm>
): SupportArticle {
  const meta = raw.meta ?? {};
  const markdownBody = typeof meta._sc_markdown_body === 'string' ? meta._sc_markdown_body : '';
  const htmlFallback = typeof raw.content?.rendered === 'string' ? raw.content.rendered : '';
  const isHtmlFallback = markdownBody.trim().length === 0 && htmlFallback.trim().length > 0;

  const embeddedTerms = (raw._embedded?.['wp:term'] ?? []).flat();
  const embeddedCategories: SupportTerm[] = [];
  const embeddedTags: SupportTerm[] = [];

  for (const term of embeddedTerms) {
    if (term.taxonomy === 'support_category') {
      embeddedCategories.push(normalizeTerm(term, 'support_category'));
    } else if (term.taxonomy === 'support_tag') {
      embeddedTags.push(normalizeTerm(term, 'support_tag'));
    }
  }

  const categories =
    embeddedCategories.length > 0
      ? embeddedCategories
      : (raw.support_category ?? [])
          .map((id) => categoryMap.get(id))
          .filter((t): t is SupportTerm => Boolean(t));

  const tags =
    embeddedTags.length > 0
      ? embeddedTags
      : (raw.support_tag ?? [])
          .map((id) => tagMap.get(id))
          .filter((t): t is SupportTerm => Boolean(t));

  const featuredMedia = raw._embedded?.['wp:featuredmedia']?.[0];
  const featuredImageUrl = featuredMedia?.source_url ?? '';
  const featuredImageAlt = featuredMedia?.alt_text ? decodeHtmlEntities(featuredMedia.alt_text) : '';

  const mediaTypeRaw = meta._sc_media_type;
  const mediaType =
    mediaTypeRaw === 'image' || mediaTypeRaw === 'video' || mediaTypeRaw === 'document'
      ? mediaTypeRaw
      : 'document';

  const title = decodeHtmlEntities(raw.title?.rendered ?? raw.slug);
  const excerpt = cleanExcerpt(raw.excerpt?.rendered);
  const plainForReading = isHtmlFallback ? htmlFallback.replace(/<[^>]+>/g, ' ') : markdownBody;

  return {
    id: raw.id,
    slug: raw.slug,
    link: raw.link,
    title,
    excerpt,
    markdownBody,
    htmlFallback,
    isHtmlFallback,
    modifiedGmt: raw.modified_gmt ?? '',
    order: typeof meta._sc_order === 'number' ? meta._sc_order : 0,
    featured: Boolean(meta._sc_featured),
    mediaType,
    videoUrl: typeof meta._sc_video_url === 'string' ? meta._sc_video_url : '',
    galleryImages: Array.isArray(meta._sc_gallery_images) ? meta._sc_gallery_images : [],
    relatedArticles: Array.isArray(meta._sc_related_articles) ? meta._sc_related_articles : [],
    featuredImageUrl,
    featuredImageAlt,
    categories,
    tags,
    readingTimeMinutes: estimateReadingTime(plainForReading),
  };
}

export function sortArticlesByOrder(articles: SupportArticle[]): SupportArticle[] {
  return [...articles].sort((a, b) => {
    const orderA = a.order > 0 ? a.order : Number.MAX_SAFE_INTEGER;
    const orderB = b.order > 0 ? b.order : Number.MAX_SAFE_INTEGER;
    if (orderA !== orderB) {
      return orderA - orderB;
    }
    return a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
  });
}

export interface SupportCenterDataset {
  articles: SupportArticle[];
  categories: SupportTerm[];
  tags: SupportTerm[];
}

export async function fetchSupportCenterData(
  config: SupportCenterRuntimeConfig,
  signal: AbortSignal
): Promise<SupportCenterDataset> {
  const [rawArticles, rawCategories, rawTags] = await Promise.all([
    fetchAllWpPages<WpArticleRaw>(config.restEndpoint, { _embed: 1 }, signal),
    config.categoriesEndpoint
      ? fetchAllWpPages<WpTermRaw>(config.categoriesEndpoint, { hide_empty: true }, signal)
      : Promise.resolve([]),
    config.tagsEndpoint
      ? fetchAllWpPages<WpTermRaw>(config.tagsEndpoint, { hide_empty: true }, signal)
      : Promise.resolve([]),
  ]);

  const categories = rawCategories
    .map((t) => normalizeTerm(t, 'support_category'))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  const tags = rawTags
    .map((t) => normalizeTerm(t, 'support_tag'))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const tagMap = new Map(tags.map((t) => [t.id, t]));

  const articles = sortArticlesByOrder(
    rawArticles.map((raw) => normalizeArticle(raw, categoryMap, tagMap))
  );

  return { articles, categories, tags };
}
