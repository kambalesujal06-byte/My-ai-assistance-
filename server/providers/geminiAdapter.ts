import { GoogleGenAI, ThinkingLevel, type Content, type Part } from '@google/genai';
import {
  estimateTokensRough,
  ProviderHttpError,
  type ProviderAdapter,
  type UnifiedMessage,
  type UnifiedStreamRequest,
  type UnifiedTextRequest,
  type UnifiedUsageResult,
} from './types';

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const ALLOWED_BINARY_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'application/pdf',
]);

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new ProviderHttpError('GEMINI_API_KEY is not configured on the server.', 401);
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildGeminiContents(messages: UnifiedMessage[]): Content[] {
  const contents: Content[] = [];
  for (const msg of messages) {
    const parts: Part[] = [];
    if (Array.isArray(msg.attachments)) {
      for (const att of msg.attachments.slice(0, 5)) {
        if (!att || typeof att.data !== 'string' || typeof att.name !== 'string') continue;
        if (typeof att.size === 'number' && att.size > MAX_ATTACHMENT_BYTES) {
          throw new ProviderHttpError(`Attachment "${att.name}" exceeds the 10 MB size limit.`, 400);
        }
        if (att.kind === 'image' || att.kind === 'pdf') {
          const mime = (att.mimeType || '').toLowerCase();
          if (!ALLOWED_BINARY_MIMES.has(mime)) {
            throw new ProviderHttpError(`Unsupported binary attachment type: ${att.mimeType}`, 400);
          }
          parts.push({
            inlineData: {
              mimeType: mime === 'image/jpg' ? 'image/jpeg' : mime,
              data: att.data,
            },
          });
        } else if (att.kind === 'text') {
          parts.push({
            text: `--- Attached file: ${att.name} ---\n${att.data.slice(0, 250_000)}\n--- End of ${att.name} ---`,
          });
        }
      }
    }
    if (typeof msg.content === 'string' && msg.content.trim().length > 0) {
      parts.push({ text: msg.content });
    } else if (parts.length === 0) {
      parts.push({ text: 'Please analyze the attached content.' });
    }
    contents.push({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts,
    });
  }
  return contents;
}

function extractGeminiStatusCode(err: unknown): number | undefined {
  const anyErr = err as { status?: number; code?: number; message?: string };
  if (typeof anyErr?.status === 'number') return anyErr.status;
  if (typeof anyErr?.code === 'number') return anyErr.code;
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) return 429;
  if (raw.includes('503') || raw.includes('UNAVAILABLE')) return 503;
  if (raw.includes('502')) return 502;
  if (raw.includes('504')) return 504;
  if (raw.includes('401') || raw.includes('API_KEY_INVALID')) return 401;
  if (raw.includes('403') || raw.includes('PERMISSION_DENIED')) return 403;
  if (raw.includes('400')) return 400;
  return undefined;
}

function extractGeminiErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  const trimmed = raw.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const msg = parsed?.error?.message || parsed?.message;
      if (typeof msg === 'string' && msg.trim()) {
        return msg.trim().split('\n')[0];
      }
    } catch {
      // fallback to raw
    }
  }
  return trimmed;
}

function supportsThinkingLevel(modelId: string): boolean {
  return modelId.startsWith('gemini-4-') && !modelId.includes('image') && !modelId.includes('tts');
}

export const geminiAdapter: ProviderAdapter = {
  id: 'gemini',
  name: 'Google Gemini',
  envVarName: 'GEMINI_API_KEY',
  isConfigured: () => Boolean(process.env.GEMINI_API_KEY?.trim()),

  async streamChat(req: UnifiedStreamRequest): Promise<UnifiedUsageResult> {
    const ai = getGeminiClient();
    const contents = buildGeminiContents(req.messages);

    const config: Record<string, unknown> = {
      systemInstruction: req.systemInstruction,
    };
    if (supportsThinkingLevel(req.modelId)) {
      const level =
        req.thinkingDepth === 'low'
          ? ThinkingLevel.LOW
          : req.thinkingDepth === 'high'
            ? ThinkingLevel.HIGH
            : ThinkingLevel.MEDIUM;
      config.thinkingConfig = { thinkingLevel: level };
    }
    if (req.webSearch) {
      config.tools = [{ googleSearch: {} }];
    }

    const seenUris = new Set<string>();
    const collectedSources: Array<{ title: string; uri: string }> = [];
    const collectedQueries = new Set<string>();
    let emittedText = '';
    let inputTokens = 0;
    let outputTokens = 0;

    try {
      const stream = await ai.models.generateContentStream({
        model: req.modelId,
        contents,
        config,
      });

      for await (const chunk of stream) {
        if (req.signal?.aborted) break;
        if (chunk.text) {
          emittedText += chunk.text;
          req.onChunk(chunk.text);
        }
        const usageMeta = chunk.usageMetadata;
        if (usageMeta) {
          if (typeof usageMeta.promptTokenCount === 'number') {
            inputTokens = usageMeta.promptTokenCount;
          }
          if (typeof usageMeta.candidatesTokenCount === 'number') {
            outputTokens = usageMeta.candidatesTokenCount;
          }
        }
        const meta = chunk.candidates?.[0]?.groundingMetadata;
        if (meta && req.onGrounding) {
          if (Array.isArray(meta.webSearchQueries)) {
            for (const q of meta.webSearchQueries) {
              if (typeof q === 'string' && q.trim()) collectedQueries.add(q.trim());
            }
          }
          if (Array.isArray(meta.groundingChunks)) {
            for (const gc of meta.groundingChunks) {
              const uri = gc?.web?.uri;
              const title = gc?.web?.title;
              if (typeof uri === 'string' && /^https?:\/\//i.test(uri) && !seenUris.has(uri)) {
                seenUris.add(uri);
                collectedSources.push({
                  uri,
                  title: typeof title === 'string' && title.trim() ? title.trim() : uri,
                });
              }
            }
          }
        }
      }

      if ((collectedSources.length > 0 || collectedQueries.size > 0) && req.onGrounding) {
        req.onGrounding(collectedSources, Array.from(collectedQueries));
      }
    } catch (err) {
      if (err instanceof ProviderHttpError) throw err;
      throw new ProviderHttpError(extractGeminiErrorMessage(err), extractGeminiStatusCode(err));
    }

    if (inputTokens === 0) {
      inputTokens = estimateTokensRough(
        req.systemInstruction + req.messages.map((m) => m.content).join('\n')
      );
    }
    if (outputTokens === 0 && emittedText) {
      outputTokens = estimateTokensRough(emittedText);
    }
    return { inputTokens, outputTokens };
  },

  async generateText(
    req: UnifiedTextRequest
  ): Promise<{ text: string; usage: UnifiedUsageResult }> {
    const ai = getGeminiClient();
    const config: Record<string, unknown> = {};
    if (req.systemInstruction) config.systemInstruction = req.systemInstruction;
    if (req.thinkingLow && supportsThinkingLevel(req.modelId)) {
      config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
    }
    if (req.jsonSchema) {
      config.responseMimeType = 'application/json';
      config.responseSchema = req.jsonSchema;
    }

    try {
      const response = await ai.models.generateContent({
        model: req.modelId,
        contents: req.prompt,
        config,
      });
      const text = response.text ?? '';
      const inputTokens =
        typeof response.usageMetadata?.promptTokenCount === 'number'
          ? response.usageMetadata.promptTokenCount
          : estimateTokensRough((req.systemInstruction || '') + req.prompt);
      const outputTokens =
        typeof response.usageMetadata?.candidatesTokenCount === 'number'
          ? response.usageMetadata.candidatesTokenCount
          : estimateTokensRough(text);
      return { text, usage: { inputTokens, outputTokens } };
    } catch (err) {
      if (err instanceof ProviderHttpError) throw err;
      throw new ProviderHttpError(extractGeminiErrorMessage(err), extractGeminiStatusCode(err));
    }
  },

  async probe(modelId: string) {
    const started = Date.now();
    if (!process.env.GEMINI_API_KEY?.trim()) {
      return {
        ok: false,
        latencyMs: 0,
        statusCode: 401,
        error: 'GEMINI_API_KEY is not configured on the server.',
      };
    }
    try {
      const ai = getGeminiClient();
      const config: Record<string, unknown> = {};
      if (supportsThinkingLevel(modelId)) {
        config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
      }
      await ai.models.generateContent({
        model: modelId,
        contents: 'Reply with OK',
        config,
      });
      return { ok: true, latencyMs: Date.now() - started, statusCode: 200 };
    } catch (err) {
      return {
        ok: false,
        latencyMs: Date.now() - started,
        statusCode: extractGeminiStatusCode(err),
        error: extractGeminiErrorMessage(err),
      };
    }
  },
};
