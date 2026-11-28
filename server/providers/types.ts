import type { ProviderId } from '../../src/types/models';

export interface UnifiedAttachment {
  name: string;
  mimeType: string;
  size: number;
  kind: 'image' | 'pdf' | 'text';
  data: string;
}

export interface UnifiedMessage {
  role: 'user' | 'assistant';
  content: string;
  attachments?: UnifiedAttachment[];
}

export interface UnifiedUsageResult {
  inputTokens: number;
  outputTokens: number;
}

export interface UnifiedStreamRequest {
  modelId: string;
  systemInstruction: string;
  messages: UnifiedMessage[];
  webSearch?: boolean;
  thinkingDepth?: 'low' | 'medium' | 'high';
  supportsVision?: boolean;
  signal?: AbortSignal;
  onChunk: (text: string) => void;
  onGrounding?: (sources: Array<{ title: string; uri: string }>, queries: string[]) => void;
}

export interface UnifiedTextRequest {
  modelId: string;
  systemInstruction?: string;
  prompt: string;
  jsonSchema?: Record<string, unknown>;
  thinkingLow?: boolean;
  signal?: AbortSignal;
}

export class ProviderHttpError extends Error {
  statusCode?: number;
  retryAfterHeader?: string | null;

  constructor(message: string, statusCode?: number, retryAfterHeader?: string | null) {
    super(message);
    this.name = 'ProviderHttpError';
    this.statusCode = statusCode;
    this.retryAfterHeader = retryAfterHeader;
  }
}

export interface ProviderProbeResult {
  ok: boolean;
  latencyMs: number;
  statusCode?: number;
  error?: string;
  retryAfterHeader?: string | null;
}

export interface ProviderAdapter {
  id: ProviderId;
  name: string;
  envVarName: string;
  isConfigured: () => boolean;
  streamChat: (req: UnifiedStreamRequest) => Promise<UnifiedUsageResult>;
  generateText: (req: UnifiedTextRequest) => Promise<{ text: string; usage: UnifiedUsageResult }>;
  probe: (modelId: string) => Promise<ProviderProbeResult>;
}

export function estimateTokensRough(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

export function formatAttachmentsAsContext(attachments?: UnifiedAttachment[]): string {
  if (!Array.isArray(attachments) || attachments.length === 0) return '';
  const notes: string[] = [];
  for (const att of attachments.slice(0, 5)) {
    if (!att || typeof att.name !== 'string') continue;
    if (att.kind === 'text' && typeof att.data === 'string') {
      notes.push(
        `--- Attached file: ${att.name} ---\n${att.data.slice(0, 120_000)}\n--- End of ${att.name} ---`
      );
    } else if (att.kind === 'pdf') {
      notes.push(`[Attached PDF document: ${att.name} (${att.size} bytes)]`);
    } else if (att.kind === 'image') {
      notes.push(`[Attached image: ${att.name}]`);
    }
  }
  return notes.join('\n\n');
}
