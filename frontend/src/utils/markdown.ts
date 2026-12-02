import { Marked, Renderer, type Tokens } from 'marked';
import type { HeadingItem } from '../types/support';
import { replaceStandaloneVideoLines, resolveVideoEmbed } from './video';

const ALLOWED_ELEMENTS = [
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'br',
  'hr',
  'blockquote',
  'ul',
  'ol',
  'li',
  'pre',
  'code',
  'strong',
  'b',
  'em',
  'i',
  'del',
  's',
  'a',
  'img',
  'div',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'figure',
  'figcaption',
  'span',
  'input',
];

const ALLOWED_ATTRIBUTES = [
  'id',
  'class',
  'href',
  'target',
  'rel',
  'src',
  'alt',
  'title',
  'loading',
  'decoding',
  'tabindex',
  'role',
  'aria-label',
  'scope',
  'type',
  'checked',
  'disabled',
];

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function slugifyHeading(text: string): string {
  const base = text
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
  return base || 'section';
}

function stripLeadingDuplicateH1(markdown: string, articleTitle: string): string {
  const normalized = markdown.replace(/\r\n?/g, '\n').trimStart();
  const match = normalized.match(/^#\s+([^\n]+)\n+/);
  if (!match) {
    return normalized;
  }

  const headingText = match[1].trim().toLowerCase();
  const titleText = articleTitle.trim().toLowerCase();
  if (headingText === titleText || normalized.startsWith('# ')) {
    return normalized.slice(match[0].length);
  }
  return normalized;
}

function buildVideoPlaceholderHtml(url: string): string {
  return `\n<div class="sc-video-embed"><a href="${escapeAttr(url)}" class="sc-video-embed-link">Embedded Video</a></div>\n`;
}

/**
 * Convert standalone @[video](url), linked video thumbnails, bare YouTube/Vimeo URLs,
 * or pasted video iframes outside fenced code blocks into safe pre-sanitization placeholders.
 */
export function preprocessInlineVideos(markdown: string): string {
  return replaceStandaloneVideoLines(markdown, buildVideoPlaceholderHtml);
}

export interface RenderedMarkdownResult {
  html: string;
  headings: HeadingItem[];
}

/**
 * Render GFM Markdown to HTML while collecting h2-h4 heading anchors and wrapping tables.
 */
export function renderMarkdownArticle(
  markdown: string,
  articleTitle: string
): RenderedMarkdownResult {
  const headings: HeadingItem[] = [];
  const usedIds = new Map<string, number>();

  const nextHeadingId = (rawText: string): string => {
    const base = slugifyHeading(rawText);
    const count = usedIds.get(base) ?? 0;
    usedIds.set(base, count + 1);
    return count === 0 ? base : `${base}-${count + 1}`;
  };

  class SupportRenderer extends Renderer {
    heading(token: Tokens.Heading): string {
      const innerHtml = this.parser.parseInline(token.tokens);
      const plainText = innerHtml.replace(/<[^>]+>/g, '').trim();
      const id = nextHeadingId(plainText);
      const level = token.depth === 1 ? 2 : Math.min(6, token.depth);

      if (level >= 2 && level <= 4 && plainText) {
        headings.push({ id, text: plainText, level });
      }

      return `<h${level} id="${escapeAttr(id)}">${innerHtml}</h${level}>\n`;
    }

    table(token: Tokens.Table): string {
      const tableHtml = super.table(token);
      return `<div tabindex="0" role="region" aria-label="Data table" class="sc-table-wrap">${tableHtml}</div>\n`;
    }

    tablecell(token: Tokens.TableCell): string {
      const content = this.parser.parseInline(token.tokens);
      const tag = token.header ? 'th' : 'td';
      const scopeAttr = token.header ? ' scope="col"' : '';
      const alignClass = token.align ? ` class="sc-align-${escapeAttr(token.align)}"` : '';
      return `<${tag}${scopeAttr}${alignClass}>${content}</${tag}>\n`;
    }

    image(token: Tokens.Image): string {
      const src = token.href?.trim() ?? '';
      if (!src) {
        return '';
      }
      const alt = escapeAttr(token.text ?? '');
      const titleAttr = token.title ? ` title="${escapeAttr(token.title)}"` : '';
      return `<img src="${escapeAttr(src)}" alt="${alt}"${titleAttr} class="sc-prose-img" loading="lazy" decoding="async" />`;
    }

    link(token: Tokens.Link): string {
      const href = token.href?.trim() ?? '';
      const inner = this.parser.parseInline(token.tokens);
      if (!href) {
        return inner;
      }

      const isSafe = /^(https?:\/\/|mailto:|tel:|\/|\?|#)/i.test(href);
      if (!isSafe) {
        return inner;
      }

      const isExternal = /^https?:\/\//i.test(href);
      const titleAttr = token.title ? ` title="${escapeAttr(token.title)}"` : '';
      const externalAttrs = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
      return `<a href="${escapeAttr(href)}"${titleAttr}${externalAttrs}>${inner}</a>`;
    }
  }

  const instance = new Marked({
    gfm: true,
    breaks: false,
    renderer: new SupportRenderer(),
  });

  const stripped = stripLeadingDuplicateH1(markdown, articleTitle);
  const preprocessed = preprocessInlineVideos(stripped);
  const rendered = instance.parse(preprocessed);
  const html = typeof rendered === 'string' ? rendered : '';

  return { html, headings };
}

let domPurifyPromise: Promise<typeof import('dompurify').default> | null = null;

function loadDOMPurify(): Promise<typeof import('dompurify').default> {
  if (!domPurifyPromise) {
    domPurifyPromise = import('dompurify').then((mod) => mod.default ?? mod);
  }
  return domPurifyPromise;
}

type SanitizerElement = HTMLElement & {
  setHTML?: (
    html: string,
    options?: { sanitizer?: { elements: string[]; attributes: string[] } }
  ) => void;
};

/**
 * Safely sanitize and insert rendered article HTML using native Sanitizer API
 * when supported, falling back to lazy-loaded DOMPurify.
 */
export async function safeSetArticleHtml(element: HTMLElement, html: string): Promise<void> {
  const target = element as SanitizerElement;

  if ('setHTML' in Element.prototype && typeof target.setHTML === 'function') {
    target.setHTML(html, {
      sanitizer: {
        elements: ALLOWED_ELEMENTS,
        attributes: ALLOWED_ATTRIBUTES,
      },
    });
    return;
  }

  const DOMPurify = await loadDOMPurify();
  element.innerHTML = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ALLOWED_ELEMENTS,
    ALLOWED_ATTR: ALLOWED_ATTRIBUTES,
    ALLOW_DATA_ATTR: false,
    KEEP_CONTENT: false,
  });
}

/**
 * Replace sanitized .sc-video-embed placeholders with validated responsive video players.
 */
export function hydrateInlineVideos(container: HTMLElement, fallbackTitle: string): void {
  const placeholders = container.querySelectorAll<HTMLElement>('.sc-video-embed');

  placeholders.forEach((holder) => {
    const link = holder.querySelector<HTMLAnchorElement>('a.sc-video-embed-link');
    const href = link?.getAttribute('href') || '';
    const resolved = resolveVideoEmbed(href, fallbackTitle);

    if (!resolved) {
      return;
    }

    const frameWrap = document.createElement('div');
    frameWrap.className = 'sc-video-frame-wrap';

    if (resolved.kind === 'iframe') {
      const iframe = document.createElement('iframe');
      iframe.src = resolved.src;
      iframe.title = resolved.title;
      iframe.className = 'sc-video-frame';
      iframe.allow =
        'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
      iframe.allowFullscreen = true;
      iframe.loading = 'lazy';
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      frameWrap.appendChild(iframe);
    } else {
      const video = document.createElement('video');
      video.controls = true;
      video.preload = 'metadata';
      video.className = 'sc-video-frame';
      const source = document.createElement('source');
      source.src = resolved.src;
      video.appendChild(source);
      frameWrap.appendChild(video);
    }

    holder.replaceChildren(frameWrap);
  });
}
