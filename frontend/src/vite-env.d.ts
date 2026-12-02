/// <reference types="vite/client" />

export type SupportCenterRoutingMode = 'query' | 'path';

export interface SupportCenterUiConfig {
  heroTitle: string;
  heroSubtitle: string;
  searchPlaceholder: string;
  headerOffsetPx: number;
  maxWidthPx: number;
}

export interface SupportCenterThemeConfig {
  primary: string;
  primaryHover: string;
  surface: string;
  surfaceMuted: string;
  text: string;
  muted: string;
  border: string;
}

export interface SupportCenterCtaConfig {
  enabled: boolean;
  heading: string;
  body: string;
  buttonLabel: string;
  buttonUrl: string;
}

export interface SupportCenterRuntimeConfig {
  restUrl: string;
  siteUrl: string;
  basePath: string;
  blogId: number;
  isMultisite: boolean;
  version: string;
  postType: string;
  restEndpoint: string;
  categoriesEndpoint: string;
  tagsEndpoint: string;
  routingMode: SupportCenterRoutingMode;
  initialArticleSlug: string;
  ui: SupportCenterUiConfig;
  theme: SupportCenterThemeConfig;
  cta: SupportCenterCtaConfig;
}

declare global {
  interface Window {
    SupportCenterConfig?: SupportCenterRuntimeConfig;
  }
}
