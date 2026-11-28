import type { ProviderId } from '../../src/types/models';
import {
  estimateTokensRough,
  formatAttachmentsAsContext,
  ProviderHttpError,
  type ProviderAdapter,
  type UnifiedMessage,
  type UnifiedStreamRequest,
  type UnifiedTextRequest,
  type UnifiedUsageResult,
} from './types';

interface OpenAICompatibleOptions {
  id: ProviderId;
  name: string;
  envVarName: string;
  endpointUrl: string;
  extraHeaders?: Record<string, string>;
  supportsStreamUsage?: boolean;
  useMaxCompletionTokens?: boolean;
}

function buildOpenAIMessages(
  systemInstruction: string,
  messages: UnifiedMessage[],
  supportsVision: boolean
): Array<Record<string, unknown>> {
  const out: Array<Record<string, unknown>> = [];
  if (systemInstruction.trim()) {
    out.push({ role: 'system', content: systemInstruction });
  }

  for (const msg of messages) {
    const role = msg.role === 'assistant' ? 'assistant' : 'user';
    const textAttachments = (msg.attachments ?? []).filter((a) => a.kind === 'text');
    const imageAttachments = supportsVision
      ? (msg.attachments ?? []).filter((a) => a.kind === 'image' && a.data)
      : [];
    const pdfAttachments = (msg.attachments ?? []).filter((a) => a.kind === 'pdf');

    let combinedText = msg.content || '';
    const extraNotes = formatAttachmentsAsContext(
      supportsVision ? [...textAttachments, ...pdfAttachments] : msg.attachments
    );
    if (extraNotes) {
      combinedText = combinedText ? `${extraNotes}\n\n${combinedText}` : extraNotes;
    }

    if (role === 'user' && imageAttachments.length > 0) {
      const parts: Array<Record<string, unknown>> = [];
      for (const img of imageAttachments.slice(0, 4)) {
        const mime = img.mimeType === 'image/jpg' ? 'image/jpeg' : img.mimeType || 'image/png';
        parts.push({
          type: 'image_url',
          image_url: { url: `data:${mime};base64,${img.data}` },
        });
      }
      parts.push({ type: 'text', text: combinedText || 'Please analyze the attached image.' });
      out.push({ role: 'user', content: parts });
    } else {
      out.push({
        role,
        content: combinedText || 'Please analyze the attached content.',
      });
    }
  }
  return out;
}

function extractErrorDetail(rawText: string, status: number): string {
  try {
    const parsed = JSON.parse(rawText);
    const msg =
      parsed?.error?.message ||
      parsed?.message ||
      parsed?.detail ||
      rawText;
    return typeof msg === 'string' ? msg : JSON.stringify(msg);
  } catch {
    return rawText || `HTTP ${status}`;
  }
}

export function createOpenAICompatibleAdapter(opts: OpenAICompatibleOptions): ProviderAdapter {
  const getApiKey = (): string => {
    const val = process.env[opts.envVarName];
    if (!val || !val.trim()) {
      throw new ProviderHttpError(
        `${opts.envVarName} is not configured on the server.`,
        401
      );
    }
    return val.trim();
  };

  return {
    id: opts.id,
    name: opts.name,
    envVarName: opts.envVarName,
    isConfigured: () => Boolean(process.env[opts.envVarName]?.trim()),

    async streamChat(req: UnifiedStreamRequest): Promise<UnifiedUsageResult> {
      const apiKey = getApiKey();
      const messages = buildOpenAIMessages(
        req.systemInstruction,
        req.messages,
        Boolean(req.supportsVision)
      );

      const payload: Record<string, unknown> = {
        model: req.modelId,
        messages,
        stream: true,
      };
      if (opts.supportsStreamUsage !== false) {
        payload.stream_options = { include_usage: true };
      }

      const response = await fetch(opts.endpointUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
          ...(opts.extraHeaders ?? {}),
        },
        body: JSON.stringify(payload),
        signal: req.signal,
      });

      if (!response.ok) {
        const rawErr = await response.text().catch(() => '');
        throw new ProviderHttpError(
          extractErrorDetail(rawErr, response.status),
          response.status,
          response.headers.get('retry-after')
        );
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new ProviderHttpError('Streaming body unavailable from provider.', 502);
      }

      const decoder = new TextDecoder();
      let buffer = '';
      let emittedText = '';
      let inputTokens = 0;
      let outputTokens = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith('data:')) continue;
          const dataStr = line.slice(5).trim();
          if (!dataStr || dataStr === '[DONE]') continue;

          try {
            const parsed = JSON.parse(dataStr);
            const deltaText = parsed?.choices?.[0]?.delta?.content;
            if (typeof deltaText === 'string' && deltaText.length > 0) {
              emittedText += deltaText;
              req.onChunk(deltaText);
            }
            if (parsed?.usage) {
              if (typeof parsed.usage.prompt_tokens === 'number') {
                inputTokens = parsed.usage.prompt_tokens;
              }
              if (typeof parsed.usage.completion_tokens === 'number') {
                outputTokens = parsed.usage.completion_tokens;
              }
            }
          } catch {
            // ignore non-JSON SSE keepalive comments
          }
        }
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
      const apiKey = getApiKey();
      const messages: Array<Record<string, string>> = [];
      let systemText = req.systemInstruction || '';
      if (req.jsonSchema) {
        systemText = `${systemText}\nReturn valid raw JSON only matching the requested schema, with no markdown fences.`.trim();
      }
      if (systemText) {
        messages.push({ role: 'system', content: systemText });
      }
      messages.push({ role: 'user', content: req.prompt });

      const payload: Record<string, unknown> = {
        model: req.modelId,
        messages,
        stream: false,
      };
      if (req.jsonSchema) {
        payload.response_format = { type: 'json_object' };
      }

      const response = await fetch(opts.endpointUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
          ...(opts.extraHeaders ?? {}),
        },
        body: JSON.stringify(payload),
        signal: req.signal,
      });

      if (!response.ok) {
        const rawErr = await response.text().catch(() => '');
        throw new ProviderHttpError(
          extractErrorDetail(rawErr, response.status),
          response.status,
          response.headers.get('retry-after')
        );
      }

      const data = await response.json();
      const text: string = data?.choices?.[0]?.message?.content ?? '';
      const inputTokens =
        typeof data?.usage?.prompt_tokens === 'number'
          ? data.usage.prompt_tokens
          : estimateTokensRough(systemText + req.prompt);
      const outputTokens =
        typeof data?.usage?.completion_tokens === 'number'
          ? data.usage.completion_tokens
          : estimateTokensRough(text);

      return { text, usage: { inputTokens, outputTokens } };
    },

    async probe(modelId: string) {
      const started = Date.now();
      if (!process.env[opts.envVarName]?.trim()) {
        return {
          ok: false,
          latencyMs: 0,
          statusCode: 401,
          error: `${opts.envVarName} is not configured on the server.`,
        };
      }
      try {
        const apiKey = getApiKey();
        const body: Record<string, unknown> = {
          model: modelId,
          messages: [{ role: 'user', content: 'Reply with OK' }],
          stream: false,
        };
        if (opts.useMaxCompletionTokens) {
          body.max_completion_tokens = 8;
        } else {
          body.max_tokens = 8;
        }

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 12_000);
        try {
          const response = await fetch(opts.endpointUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${apiKey}`,
              ...(opts.extraHeaders ?? {}),
            },
            body: JSON.stringify(body),
            signal: controller.signal,
          });
          const latencyMs = Date.now() - started;
          if (!response.ok) {
            const rawErr = await response.text().catch(() => '');
            return {
              ok: false,
              latencyMs,
              statusCode: response.status,
              error: extractErrorDetail(rawErr, response.status),
              retryAfterHeader: response.headers.get('retry-after'),
            };
          }
          return { ok: true, latencyMs, statusCode: response.status };
        } finally {
          clearTimeout(timer);
        }
      } catch (err) {
        return {
          ok: false,
          latencyMs: Date.now() - started,
          error: err instanceof Error ? err.message : String(err),
        };
      }
    },
  };
}
