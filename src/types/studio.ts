export type ShieldStyle =
  | 'flat'
  | 'flat-square'
  | 'for-the-badge'
  | 'plastic'
  | 'social';

export type Alignment = 'left' | 'center' | 'right' | 'stack';
export type CodeFormat = 'markdown' | 'html';

export type ShieldKind = 'static' | 'dynamic-github' | 'dynamic-custom' | 'break';

export interface ShieldItem {
  id: string;
  kind: ShieldKind;
  title: string;
  label: string;
  message: string;
  color: string;
  labelColor?: string;
  style: ShieldStyle;
  logo?: string;
  logoColor?: string;
  dynamicEndpoint?: string;
  dynamicTarget?: string;
  dynamicExtra?: string;
  customLabel?: string;
  directImageUrl?: string;
  linkUrl?: string;
  alt?: string;
}

export interface AutoStackMeta {
  repoFullName: string;
  branch?: string;
  style: ShieldStyle;
  showLanguagePercent: boolean;
}

export type ImageGridLayout = '1-col' | '2-col' | '3-col' | '2x2';
export type ImageGridMode = 'html-table' | 'html-inline' | 'markdown-table';

export interface ImageSlot {
  id: string;
  src: string;
  alt: string;
  caption: string;
  linkUrl: string;
}

export interface ImageGridConfig {
  title: string;
  layout: ImageGridLayout;
  mode: ImageGridMode;
  align: Alignment;
  widthPercent: number;
  showCaptions: boolean;
  slots: ImageSlot[];
}

export interface DynamicGitHubPreset {
  id: string;
  name: string;
  category: 'Popularity' | 'Activity' | 'Code & Releases' | 'Issues & PRs' | 'Profile & Traffic';
  description: string;
  endpoint: string;
  needsRepo: boolean;
  needsUser?: boolean;
  needsWorkflow?: boolean;
  defaultColor: string;
  defaultLogo?: string;
  defaultExtra?: string;
  defaultLinkSuffix?: string;
  directUrlTemplate?: (target: string, color: string, style: ShieldStyle) => string;
}

export interface TechPreset {
  name: string;
  category: 'Frontend' | 'Backend' | 'Language' | 'Database' | 'DevOps & Cloud' | 'Status & Social';
  label: string;
  message: string;
  color: string;
  labelColor?: string;
  logo: string;
  logoColor?: string;
  linkUrl?: string;
}

export type ReadmeBlock =
  | {
      id: string;
      type: 'heading';
      level: 1 | 2 | 3;
      text: string;
      align: 'left' | 'center';
    }
  | {
      id: string;
      type: 'paragraph';
      text: string;
      align: 'left' | 'center';
    }
  | {
      id: string;
      type: 'divider';
    }
  | {
      id: string;
      type: 'list';
      ordered: boolean;
      items: string[];
    }
  | {
      id: string;
      type: 'quote';
      text: string;
    }
  | {
      id: string;
      type: 'code';
      language: string;
      code: string;
    }
  | {
      id: string;
      type: 'table';
      headers: string[];
      rows: string[][];
    }
  | {
      id: string;
      type: 'image-grid';
      layout: ImageGridLayout;
      mode: ImageGridMode;
      align: 'left' | 'center';
      showCaptions: boolean;
      slots: ImageSlot[];
    }
  | {
      id: string;
      type: 'shields';
      items: ShieldItem[];
      align: Alignment;
      format: CodeFormat;
    }
  | {
      id: string;
      type: 'raw';
      content: string;
    };
