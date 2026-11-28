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

const COHERE_V2_URL = 'https://api.cohere.com/v2/chat';

function buildCohereMessages(
  systemInstruction: string,
  messages: UnifiedMessage[]
): Array<Record<string, unknown>> {
  const out: Array<Record<string, unknown>> = [];
  if (systemInstruction.trim()) {
    out.push({ role: 'system', content: systemInstruction });
  }
  for (const msg of messages) {
    const role = msg.role === 'assistant' ? 'assistant' : 'user';
    const extra = formatAttachmentsAsContext(msg.attachments);
    const content = extra ? `${extra}\n\n${msg.content || ''}`.trim() : msg.content || '';
    out.push({ role, content: content || 'Please respond.' });
  }
  return out;
}

function parseCohereError(raw: string, status: number): string {
  try {
    const j = JSON.parse(raw);
    return j?.message || j?.error?.message || raw || `HTTP ${status}`;
  } catch {
    return raw || `HTTP ${status}`;
  }
}

export const cohereAdapter: ProviderAdapter = {
  id: 'cohere',
  name: 'Cohere',
  envVarName: 'COHERE_API_KEY',
  isConfigured: () => Boolean(process.env.COHERE_API_KEY?.trim()),

  async streamChat(req: UnifiedStreamRequest): Promise<UnifiedUsageResult> {
    const apiKey = process.env.COHERE_API_KEY?.trim();
    if (!apiKey) {
      throw new ProviderHttpError('COHERE_API_KEY is not configured on the server.', 401);
    }

    const response = await fetch(COHERE_V2_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: req.modelId,
        messages: buildCohereMessages(req.systemInstruction, req.messages),
        stream: true,
      }),
      signal: req.signal,
    });

    if (!response.ok) {
      const raw = await response.text().catch(() => '');
      throw new ProviderHttpError(
        parseCohereError(raw, response.status),
        response.status,
        response.headers.get('retry-after')
      );
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new ProviderHttpError('Streaming body unavailable from Cohere.', 502);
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
        if (!jsonPart || jsonPart === '[DONE]') continue;
        try {
          const evt = JSON.parse(jsonPart);
          if (evt.type === 'content-delta') {
            const deltaText = evt?.delta?.message?.content?.text;
            if (typeof deltaText === 'string' && deltaText.length > 0) {
              emitted += deltaText;
              req.onChunk(deltaText);
            }
          } else if (evt.type === 'message-end') {
            const billed = evt?.delta?.usage?.billed_units || evt?.delta?.usage?.tokens;
            if (typeof billed?.input_tokens === 'number') inputTokens = billed.input_tokens;
            if (typeof billed?.output_tokens === 'number') outputTokens = billed.output_tokens;
          }
        } catch {
          // ignore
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
    const apiKey = process.env.COHERE_API_KEY?.trim();
    if (!apiKey) {
      throw new ProviderHttpError('COHERE_API_KEY is not configured on the server.', 401);
    }

    const sys = req.jsonSchema
      ? `${req.systemInstruction || ''}\nReturn valid raw JSON only matching the requested schema, with no markdown fences.`.trim()
      : req.systemInstruction || '';

    const messages: Array<Record<string, string>> = [];
    if (sys) messages.push({ role: 'system', content: sys });
    messages.push({ role: 'user', content: req.prompt });

    const response = await fetch(COHERE_V2_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: req.modelId,
        messages,
        stream: false,
      }),
      signal: req.signal,
    });

    if (!response.ok) {
      const raw = await response.text().catch(() => '');
      throw new ProviderHttpError(
        parseCohereError(raw, response.status),
        response.status,
        response.headers.get('retry-after')
      );
    }

    const data = await response.json();
    const text = Array.isArray(data?.message?.content)
      ? data.message.content.map((c: { text?: string }) => c.text || '').join('')
      : '';
    const tokens = data?.usage?.tokens || data?.usage?.billed_units;
    return {
      text,
      usage: {
        inputTokens: tokens?.input_tokens ?? estimateTokensRough(sys + req.prompt),
        outputTokens: tokens?.output_tokens ?? estimateTokensRough(text),
      },
    };
  },

  async probe(modelId: string) {
    const started = Date.now();
    const apiKey = process.env.COHERE_API_KEY?.trim();
    if (!apiKey) {
      return {
        ok: false,
        latencyMs: 0,
        statusCode: 401,
        error: 'COHERE_API_KEY is not configured on the server.',
      };
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    try {
      const response = await fetch(COHERE_V2_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: modelId,
          messages: [{ role: 'user', content: 'Reply with OK' }],
          max_tokens: 8,
          stream: false,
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
          error: parseCohereError(raw, response.status),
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
