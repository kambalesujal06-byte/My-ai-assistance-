import type { ResponseProviderMeta } from './models';

export type ThemeMode = 'light' | 'dark';

export type ModelId = string;

export type ThinkingDepth = 'low' | 'medium' | 'high';

export type AttachmentKind = 'image' | 'pdf' | 'text';

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: AttachmentKind;
  /** Base64 string without data URL prefix for binary (image/pdf), or raw UTF-8 text for text files */
  data: string;
  /** Optional preview data URL for image thumbnails */
  previewUrl?: string;
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export type ArtifactType = 'html' | 'svg' | 'markdown' | 'code' | 'mermaid' | 'document';

export interface ArtifactItem {
  id: string;
  title: string;
  type: ArtifactType;
  language?: string;
  content: string;
  messageId: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  attachments?: Attachment[];
  groundingSources?: GroundingSource[];
  searchQueries?: string[];
  webSearchUsed?: boolean;
  model?: ModelId;
  providerMeta?: ResponseProviderMeta;
  error?: string;
  isStreaming?: boolean;
  editedAt?: number;
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
  pinned: boolean;
  archived: boolean;
  model: ModelId;
}

export interface ModelPreset {
  id: ModelId;
  label: string;
  description: string;
}
