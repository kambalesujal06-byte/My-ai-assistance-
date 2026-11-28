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

const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages';
const ANTHROPIC_VERSION = '2023-06-01';

function buildAnthropicMessages(messages: UnifiedMessage[]): Array<Record<string, unknown>> {
  const out: Array<Record<string, unknown>> = [];
  for (const msg of messages) {
    const role = msg.role === 'assistant' ? 'assistant' : 'user';
    const textAttachments = (msg.attachments ?? []).filter((a) => a.kind === 'text');
    const pdfAttachments = (msg.attachments ?? []).filter((a) => a.kind === 'pdf');
    const imageAttachments = (msg.attachments ?? []).filter((a) => a.kind === 'image' && a.data);

    let textBody = msg.content || '';
    const extraContext = formatAttachmentsAsContext([...textAttachments, ...pdfAttachments]);
    if (extraContext) {
      textBody = textBody ? `${extraContext}\n\n${textBody}` : extraContext;
    }

    if (role === 'user' && imageAttachments.length > 0) {
      const blocks: Array<Record<string, unknown>> = [];
      for (const img of imageAttachments.slice(0, 4)) {
        const mediaType = img.mimeType === 'image/jpg' ? 'image/jpeg' : img.mimeType || 'image/png';
        blocks.push({
          type: 'image',
          source: {
            type: 'base64',
            media_type: mediaType,
            data: img.data,
          },
        });
      }
      blocks.push({ type: 'text', text: textBody || 'Please analyze the attached image.' });
      out.push({ role: 'user', content: blocks });
    } else {
      out.push({ role, content: textBody || 'Please analyze the attached content.' });
    }
  }
  return out;
}

function parseAnthropicError(raw: string, status: number): string {
  try {
    const j = JSON.parse(raw);
    return j?.error?.message || j?.message || raw || `HTTP ${status}`;
  } catch {
    return raw || `HTTP ${status}`;
  }
}

export const anthropicAdapter: ProviderAdapter = {
  id: 'anthropic',
  name: 'Anthropic Claude',
  envVarName: 'ANTHROPIC_API_KEY',
  isConfigured: () => Boolean(process.env.ANTHROPIC_API_KEY?.trim()),

  async streamChat(req: UnifiedStreamRequest): Promise<UnifiedUsageResult> {
    const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
    if (!apiKey) {
      throw new ProviderHttpError('ANTHROPIC_API_KEY is not configured on the server.', 401);
    }

    const response = await fetch(ANTHROPIC_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': ANTHROPIC_VERSION,
      },
      body: JSON.stringify({
        model: req.modelId,
        max_tokens: 4096,
        system: req.systemInstruction,
        messages: buildAnthropicMessages(req.messages),
        stream: true,
      }),
      signal: req.signal,
    });

    if (!response.ok) {
      const raw = await response.text().catch(() => '');
      throw new ProviderHttpError(
        parseAnthropicError(raw, response.status),
        response.status,
        response.headers.get('retry-after')
      );
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new ProviderHttpError('Streaming body unavailable from Anthropic.', 502);
    }

    const decoder = new TextDecoder();
    let buffer = '';
    let emitted = '';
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
        const jsonPart = line.slice(5).trim();
        if (!jsonPart) continue;
        try {
          const evt = JSON.parse(jsonPart);
          if (evt.type === 'message_start' && typeof evt.message?.usage?.input_tokens === 'number') {
            inputTokens = evt.message.usage.input_tokens;
          } else if (
            evt.type === 'content_block_delta' &&
            evt.delta?.type === 'text_delta' &&
            typeof evt.delta.text === 'string'
          ) {
            emitted += evt.delta.text;
            req.onChunk(evt.delta.text);
          } else if (evt.type === 'message_delta' && typeof evt.usage?.output_tokens === 'number') {
            outputTokens = evt.usage.output_tokens;
          }
        } catch {
          // ignore non-JSON lines
        }
      }
    }

    if (inputTokens === 0) {
      inputTokens = estimateTokensRough(
        req.systemInstruction + req.messages.map((m) => m.content).join('\n')
      );
    }
    if (outputTokens === 0 && emitted) {
      outputTokens = estimateTokensRough(emitted);
    }
    return { inputTokens, outputTokens };
  },

  async generateText(
    req: UnifiedTextRequest
  ): Promise<{ text: string; usage: UnifiedUsageResult }> {
    const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
    if (!apiKey) {
      throw new ProviderHttpError('ANTHROPIC_API_KEY is not configured on the server.', 401);
    }

    const systemText = req.jsonSchema
      ? `${req.systemInstruction || ''}\nReturn valid raw JSON only matching the requested structure, with no markdown fences.`.trim()
      : req.systemInstruction || '';

    const response = await fetch(ANTHROPIC_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': ANTHROPIC_VERSION,
      },
      body: JSON.stringify({
        model: req.modelId,
        max_tokens: 4096,
        ...(systemText ? { system: systemText } : {}),
        messages: [{ role: 'user', content: req.prompt }],
      }),
      signal: req.signal,
    });

    if (!response.ok) {
      const raw = await response.text().catch(() => '');
      throw new ProviderHttpError(
        parseAnthropicError(raw, response.status),
        response.status,
        response.headers.get('retry-after')
      );
    }

    const data = await response.json();
    const text = Array.isArray(data?.content)
      ? data.content
          .filter((b: { type?: string }) => b.type === 'text')
          .map((b: { text?: string }) => b.text || '')
          .join('')
      : '';

    return {
      text,
      usage: {
        inputTokens: data?.usage?.input_tokens ?? estimateTokensRough(systemText + req.prompt),
        outputTokens: data?.usage?.output_tokens ?? estimateTokensRough(text),
      },
    };
  },

  async probe(modelId: string) {
    const started = Date.now();
    const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
    if (!apiKey) {
      return {
        ok: false,
        latencyMs: 0,
        statusCode: 401,
        error: 'ANTHROPIC_API_KEY is not configured on the server.',
      };
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    try {
      const response = await fetch(ANTHROPIC_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': ANTHROPIC_VERSION,
        },
        body: JSON.stringify({
          model: modelId,
          max_tokens: 8,
          messages: [{ role: 'user', content: 'Reply with OK' }],
        }),
        signal: controller.signal,
      });
      const latencyMs = Date.now() - started;
      if (!response.ok) {
        const raw = await response.text().catch(() => '');
        return {
          ok: false,
          latencyMs,
          statusCode: response.status,
          error: parseAnthropicError(raw, response.status),
          retryAfterHeader: response.headers.get('retry-after'),
        };
      }
      return { ok: true, latencyMs, statusCode: response.status };
    } catch (err) {
      return {
        ok: false,
        latencyMs: Date.now() - started,
        error: err instanceof Error ? err.message : String(err),
      };
    } finally {
      clearTimeout(timer);
    }
  },
};
