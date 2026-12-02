export type ResolvedVideo =
  | { kind: 'iframe'; src: string; title: string }
  | { kind: 'video'; src: string };

const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{6,20}$/;

/**
 * Convert YouTube/Vimeo/direct video URLs into safe embed targets.
 */
export function resolveVideoEmbed(rawUrl: string, title: string): ResolvedVideo | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();

  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
    const v = parsed.searchParams.get('v');
    if (v && YOUTUBE_ID_RE.test(v)) {
      return {
        kind: 'iframe',
        src: `https://www.youtube-nocookie.com/embed/${v}`,
        title,
      };
    }

    const pathMatch = parsed.pathname.match(/^\/(?:embed|shorts|live)\/([a-zA-Z0-9_-]{6,20})/);
    if (pathMatch && YOUTUBE_ID_RE.test(pathMatch[1])) {
      return {
        kind: 'iframe',
        src: `https://www.youtube-nocookie.com/embed/${pathMatch[1]}`,
        title,
      };
    }
  }

  if (host === 'youtu.be') {
    const id = parsed.pathname.replace(/^\/+/, '').split('/')[0];
    if (id && YOUTUBE_ID_RE.test(id)) {
      return {
        kind: 'iframe',
        src: `https://www.youtube-nocookie.com/embed/${id}`,
        title,
      };
    }
  }

  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const match = parsed.pathname.match(/(\d{5,15})/);
    if (match) {
      return {
        kind: 'iframe',
        src: `https://player.vimeo.com/video/${match[1]}`,
        title,
      };
    }
  }

  if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(parsed.pathname)) {
    return { kind: 'video', src: parsed.toString() };
  }

  return null;
}

/**
 * Extract and validate a safe video src URL from a pasted <iframe> HTML snippet.
 */
export function extractIframeVideoSrc(rawHtml: string): string | null {
  const trimmed = rawHtml.trim();
  const match = trimmed.match(/^<iframe\b[^>]*\bsrc=(["'])([^"']+)\1[^>]*>(?:\s*<\/iframe>)?$/i);
  if (!match) {
    return null;
  }
  const src = match[2].trim();
  return resolveVideoEmbed(src, 'Embedded video') ? src : null;
}

const LINKED_VIDEO_THUMBNAIL_RE =
  /^\[\s*!\[[^\]]*\]\(\s*[^)\s]+(?:\s+"[^"]*")?\s*\)\s*\]\(\s*(https?:\/\/[^)\s]+)(?:\s+"[^"]*")?\s*\)$/i;

/**
 * Extract and validate a safe video URL from a standalone Markdown linked thumbnail
 * such as [![alt](thumb.jpg)](https://www.youtube.com/watch?v=...).
 */
export function extractLinkedVideoThumbnailUrl(line: string): string | null {
  const match = line.trim().match(LINKED_VIDEO_THUMBNAIL_RE);
  if (!match) {
    return null;
  }
  const href = match[1].trim();
  return resolveVideoEmbed(href, 'Embedded video') ? href : null;
}

/**
 * Rewrite standalone video directives, linked video thumbnails, pasted iframes, and
 * bare video URLs outside fenced code blocks using a caller-supplied formatter.
 */
export function replaceStandaloneVideoLines(
  markdown: string,
  formatLine: (videoUrl: string) => string
): string {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  const out: string[] = [];
  let inFence = false;

  for (const line of lines) {
    const trimmed = line.trim();

    if (/^(`{3,}|~{3,})/.test(trimmed)) {
      inFence = !inFence;
      out.push(line);
      continue;
    }

    if (inFence) {
      out.push(line);
      continue;
    }

    const directiveMatch = trimmed.match(/^@\[video\]\((https?:\/\/[^)\s]+)\)$/i);
    if (directiveMatch && resolveVideoEmbed(directiveMatch[1], 'Embedded video')) {
      out.push(formatLine(directiveMatch[1]));
      continue;
    }

    const iframeSrc = extractIframeVideoSrc(trimmed);
    if (iframeSrc) {
      out.push(formatLine(iframeSrc));
      continue;
    }

    const linkedVideoSrc = extractLinkedVideoThumbnailUrl(trimmed);
    if (linkedVideoSrc) {
      out.push(formatLine(linkedVideoSrc));
      continue;
    }

    if (/^https?:\/\/[^\s<>]+$/i.test(trimmed) && resolveVideoEmbed(trimmed, 'Embedded video')) {
      out.push(formatLine(trimmed));
      continue;
    }

    out.push(line);
  }

  return out.join('\n');
}
