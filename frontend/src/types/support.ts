export interface SupportTerm {
  id: number;
  name: string;
  slug: string;
  count: number;
  taxonomy: 'support_category' | 'support_tag';
}

export interface SupportArticle {
  id: number;
  slug: string;
  link: string;
  title: string;
  excerpt: string;
  markdownBody: string;
  htmlFallback: string;
  isHtmlFallback: boolean;
  modifiedGmt: string;
  order: number;
  featured: boolean;
  mediaType: 'document' | 'image' | 'video';
  videoUrl: string;
  galleryImages: string[];
  relatedArticles: string[];
  featuredImageUrl: string;
  featuredImageAlt: string;
  categories: SupportTerm[];
  tags: SupportTerm[];
  readingTimeMinutes: number;
}

export interface HeadingItem {
  id: string;
  text: string;
  level: number;
}

export interface WpTermRaw {
  id: number;
  name: string;
  slug: string;
  count?: number;
  taxonomy: string;
}

export interface WpFeaturedMediaRaw {
  id?: number;
  source_url?: string;
  alt_text?: string;
}

export interface WpArticleRaw {
  id: number;
  slug: string;
  link: string;
  modified_gmt?: string;
  title?: {
    rendered?: string;
  };
  excerpt?: {
    rendered?: string;
  };
  content?: {
    rendered?: string;
  };
  support_category?: number[];
  support_tag?: number[];
  meta?: {
    _sc_markdown_body?: string;
    _sc_order?: number;
    _sc_featured?: boolean;
    _sc_media_type?: string;
    _sc_video_url?: string;
    _sc_gallery_images?: string[];
    _sc_related_articles?: string[];
  };
  _embedded?: {
    'wp:featuredmedia'?: WpFeaturedMediaRaw[];
    'wp:term'?: WpTermRaw[][];
  };
}
