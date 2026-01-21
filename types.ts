export enum InputType {
  TEXT = 'TEXT',
  URL = 'URL',
  YOUTUBE = 'YOUTUBE',
  PDF = 'PDF'
}

export enum ArticleType {
  TRENDING = 'TRENDING',
  DEEP_ANALYSIS = 'DEEP_ANALYSIS'
}

export enum Platform {
  LINKEDIN = 'LINKEDIN',
  WECHAT = 'WECHAT',
  TWITTER = 'TWITTER',
  MEDIUM = 'MEDIUM',
  BLOG = 'BLOG'
}

export enum RewriteStyle {
  LULU = 'LULU',
  LENNY = 'LENNY',
  QBIT = 'QBIT',
  LATEPOST = 'LATEPOST'
}

export enum AppStep {
  INPUT = 0,
  TOPIC_SELECTION = 1,
  GENERATING = 2,
  RESULT = 3
}

export interface Topic {
  headline: string;
  description: string;
  angle: string;
}

export interface SourceItem {
  id: string;
  type: InputType;
  content: string; // Text content (including extracted PDF text) or URL string
  fileName?: string; // For files
  preview?: string; // Short preview for UI
}


export interface InputState {
  userPrompt: string; // The user's specific instructions or topic requirements
  sources: SourceItem[];
  articleType: ArticleType;
  platform: Platform;
}


export interface CarouselSlide {
  slide_number: number;
  type: 'cover' | 'content' | 'summary' | 'cta';
  big_title?: string;
  sub_title?: string;
  header?: string;
  body?: string;
  list_items?: string[];
}

export interface CarouselData {
  theme_color_suggestion: string;
  slides: CarouselSlide[];
}