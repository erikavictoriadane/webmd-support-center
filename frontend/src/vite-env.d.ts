/// <reference types="vite/client" />

export interface SupportCenterRuntimeConfig {
  restUrl: string;
  siteUrl: string;
  blogId: number;
  isMultisite: boolean;
  version: string;
}

declare global {
  interface Window {
    SupportCenterConfig?: SupportCenterRuntimeConfig;
  }
}
