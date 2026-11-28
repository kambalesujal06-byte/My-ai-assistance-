import type {
  ModelSlotConfig,
  ProviderId,
  ProviderMetadata,
  RoutingMode,
  SlotRuntimeStatus,
  SpendingLimitsConfig,
  UsageLedger,
} from '../types/models';

export const MODEL_SLOT_COUNT = 12;

export const PROVIDER_CATALOG: ProviderMetadata[] = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    envVarName: 'GEMINI_API_KEY',
    docsUrl: 'https://ai.google.dev/gemini-api/docs/models',
    defaultModelId: 'gemini-4-hydrogen',
    models: [
      {
        id: 'gemini-4-hydrogen',
        label: 'Gemini 4 Hydrogen',
        inputCostPer1M: 0.15,
        outputCostPer1M: 0.6,
        supportsVision: true,
        supportsTools: true,
      },
      {
        id: 'gemini-3.1-flash-lite',
        label: 'Gemini 3.1 Flash Lite',
        inputCostPer1M: 0.075,
        outputCostPer1M: 0.3,
        supportsVision: true,
        supportsTools: true,
      },
      {
        id: 'gemini-4-neon',
        label: 'Gemini 4 Neon (Paid Key)',
        inputCostPer1M: 1.25,
        outputCostPer1M: 10.0,
        supportsVision: true,
        supportsTools: true,
      },
      {
        id: 'gemini-4-argon',
        label: 'Gemini 4 Argon (Paid Key)',
        inputCostPer1M: 0.5,
        outputCostPer1M: 3.0,
        supportsVision: true,
        supportsTools: true,
      },
    ],
  },
  {
    id: 'openai',
    name: 'OpenAI',
    envVarName: 'OPENAI_API_KEY',
    docsUrl: 'https://platform.openai.com/docs/models',
    defaultModelId: 'gpt-6-sol',
    models: [
      {
        id: 'gpt-6-sol',
        label: 'GPT-6 Sol',
        inputCostPer1M: 2.0,
        outputCostPer1M: 10.0,
        supportsVision: true,
        supportsTools: true,
      },
      {
        id: 'gpt-6-luna',
        label: 'GPT-6 Luna',
        inputCostPer1M: 0.1,
        outputCostPer1M: 0.5,
        supportsVision: true,
        supportsTools: true,
      },
      {
        id: 'gpt-6.1-terra',
        label: 'GPT-6.1 Terra',
        inputCostPer1M: 1.0,
        outputCostPer1M: 5.0,
        supportsVision: true,
        supportsTools: true,
      },
      {
        id: 'gpt-6.2-astra',
        label: 'GPT-6.2 Astra',
        inputCostPer1M: 8.0,
        outputCostPer1M: 40.0,
        supportsVision: true,
        supportsTools: true,
      },
    ],
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude',
    envVarName: 'ANTHROPIC_API_KEY',
    docsUrl: 'https://docs.anthropic.com/en/docs/about-claude/models',
    defaultModelId: 'claude-sonnet-5-5',
    models: [
      {
        id: 'claude-sonnet-5-5',
        label: 'Claude Sonnet 5.5',
        inputCostPer1M: 3.0,
        outputCostPer1M: 15.0,
        supportsVision: true,
        supportsTools: true,
      },
      {
        id: 'claude-haiku-5-5',
        label: 'Claude Haiku 5.5',
        inputCostPer1M: 0.8,
        outputCostPer1M: 4.0,
        supportsVision: true,
        supportsTools: true,
      },
      {
        id: 'claude-opus-5-5',
        label: 'Claude Opus 5.5',
        inputCostPer1M: 15.0,
        outputCostPer1M: 75.0,
        supportsVision: true,
        supportsTools: true,
      },
    ],
  },
  {
    id: 'groq',
    name: 'Groq',
    envVarName: 'GROQ_API_KEY',
    docsUrl: 'https://console.groq.com/docs/models',
    defaultModelId: 'llama-3.3-70b-versatile',
    models: [
      {
        id: 'llama-3.3-70b-versatile',
        label: 'Llama 3.3 70B Versatile',
        inputCostPer1M: 0.59,
        outputCostPer1M: 0.79,
        supportsVision: false,
        supportsTools: true,
      },
      {
        id: 'llama-3.1-8b-instant',
        label: 'Llama 3.1 8B Instant',
        inputCostPer1M: 0.05,
        outputCostPer1M: 0.08,
        supportsVision: false,
        supportsTools: true,
      },
      {
        id: 'openai/gpt-oss-120b',
        label: 'GPT-OSS 120B (Groq)',
        inputCostPer1M: 0.15,
        outputCostPer1M: 0.75,
        supportsVision: false,
        supportsTools: true,
      },
    ],
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    envVarName: 'MISTRAL_API_KEY',
    docsUrl: 'https://docs.mistral.ai/getting-started/models/models_overview/',
    defaultModelId: 'mistral-large-4',
    models: [
      {
        id: 'mistral-large-4',
        label: 'Mistral Large 4',
        inputCostPer1M: 2.0,
        outputCostPer1M: 6.0,
        supportsVision: true,
        supportsTools: true,
      },
      {
        id: 'mistral-small-4',
        label: 'Mistral Small 4',
        inputCostPer1M: 0.15,
        outputCostPer1M: 0.45,
        supportsVision: true,
        supportsTools: true,
      },
      {
        id: 'codestral-latest',
        label: 'Codestral Latest',
        inputCostPer1M: 0.3,
        outputCostPer1M: 0.9,
        supportsVision: false,
        supportsTools: true,
      },
    ],
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    envVarName: 'DEEPSEEK_API_KEY',
    docsUrl: 'https://api-docs.deepseek.com/',
    defaultModelId: 'deepseek-flash',
    models: [
      {
        id: 'deepseek-flash',
        label: 'DeepSeek Flash',
        inputCostPer1M: 0.14,
        outputCostPer1M: 0.28,
        supportsVision: false,
        supportsTools: true,
      },
      {
        id: 'deepseek-v4-pro',
        label: 'DeepSeek V4 Pro',
        inputCostPer1M: 0.55,
        outputCostPer1M: 2.19,
        supportsVision: false,
        supportsTools: true,
      },
    ],
  },
  {
    id: 'xai',
    name: 'xAI (Grok)',
    envVarName: 'XAI_API_KEY',
    docsUrl: 'https://docs.x.ai/docs/models',
    defaultModelId: 'grok-4.7',
    models: [
      {
        id: 'grok-4.7',
        label: 'Grok 4.7',
        inputCostPer1M: 3.0,
        outputCostPer1M: 15.0,
        supportsVision: true,
        supportsTools: true,
      },
      {
        id: 'grok-4-latest',
        label: 'Grok 4 Latest',
        inputCostPer1M: 2.0,
        outputCostPer1M: 10.0,
        supportsVision: true,
        supportsTools: true,
      },
      {
        id: 'grok-420-reasoning',
        label: 'Grok 420 Reasoning',
        inputCostPer1M: 3.0,
        outputCostPer1M: 15.0,
        supportsVision: false,
        supportsTools: true,
      },
    ],
  },
  {
    id: 'cohere',
    name: 'Cohere',
    envVarName: 'COHERE_API_KEY',
    docsUrl: 'https://docs.cohere.com/docs/models',
    defaultModelId: 'command-a-03-2025',
    models: [
      {
        id: 'command-a-03-2025',
        label: 'Command A (03-2025)',
        inputCostPer1M: 2.5,
        outputCostPer1M: 10.0,
        supportsVision: false,
        supportsTools: true,
      },
      {
        id: 'command-a-plus-05-2026',
        label: 'Command A Plus (05-2026)',
        inputCostPer1M: 3.0,
        outputCostPer1M: 12.0,
        supportsVision: false,
        supportsTools: true,
      },
    ],
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    envVarName: 'OPENROUTER_API_KEY',
    docsUrl: 'https://openrouter.ai/models',
    defaultModelId: 'openrouter/free',
    models: [
      {
        id: 'openrouter/free',
        label: 'OpenRouter Free Auto',
        inputCostPer1M: 0,
        outputCostPer1M: 0,
        supportsVision: false,
        supportsTools: true,
      },
      {
        id: 'openai/gpt-6-sol',
        label: 'GPT-6 Sol via OpenRouter',
        inputCostPer1M: 2.0,
        outputCostPer1M: 10.0,
        supportsVision: true,
        supportsTools: true,
      },
      {
        id: 'anthropic/claude-sonnet-5-5',
        label: 'Claude Sonnet 5.5 via OpenRouter',
        inputCostPer1M: 3.0,
        outputCostPer1M: 15.0,
        supportsVision: true,
        supportsTools: true,
      },
    ],
  },
  {
    id: 'together',
    name: 'Together AI',
    envVarName: 'TOGETHER_API_KEY',
    docsUrl: 'https://docs.together.ai/docs/serverless-models',
    defaultModelId: 'deepseek-ai/DeepSeek-V4.1-Flash',
    models: [
      {
        id: 'deepseek-ai/DeepSeek-V4.1-Flash',
        label: 'DeepSeek V4.1 Flash (Together)',
        inputCostPer1M: 0.2,
        outputCostPer1M: 0.6,
        supportsVision: false,
        supportsTools: true,
      },
      {
        id: 'moonshotai/Kimi-K3.1-Pro',
        label: 'Kimi K3.1 Pro (Together)',
        inputCostPer1M: 0.9,
        outputCostPer1M: 2.7,
        supportsVision: false,
        supportsTools: true,
      },
    ],
  },
  {
    id: 'fireworks',
    name: 'Fireworks AI',
    envVarName: 'FIREWORKS_API_KEY',
    docsUrl: 'https://fireworks.ai/models',
    defaultModelId: 'accounts/fireworks/models/deepseek-v4p1-flash',
    models: [
      {
        id: 'accounts/fireworks/models/deepseek-v4p1-flash',
        label: 'DeepSeek V4.1 Flash (Fireworks)',
        inputCostPer1M: 0.2,
        outputCostPer1M: 0.6,
        supportsVision: false,
        supportsTools: true,
      },
      {
        id: 'accounts/fireworks/models/qwen4-max',
        label: 'Qwen 4 Max (Fireworks)',
        inputCostPer1M: 0.9,
        outputCostPer1M: 2.5,
        supportsVision: false,
        supportsTools: true,
      },
    ],
  },
  {
    id: 'cerebras',
    name: 'Cerebras',
    envVarName: 'CEREBRAS_API_KEY',
    docsUrl: 'https://inference-docs.cerebras.ai/',
    defaultModelId: 'gpt-oss-120b',
    models: [
      {
        id: 'gpt-oss-120b',
        label: 'GPT-OSS 120B (Cerebras)',
        inputCostPer1M: 0.25,
        outputCostPer1M: 0.69,
        supportsVision: false,
        supportsTools: true,
      },
      {
        id: 'qwen-3.8-27b',
        label: 'Qwen 3.8 27B (Cerebras)',
        inputCostPer1M: 0.15,
        outputCostPer1M: 0.45,
        supportsVision: false,
        supportsTools: true,
      },
    ],
  },
];

export function getProviderMeta(providerId: ProviderId): ProviderMetadata {
  return PROVIDER_CATALOG.find((p) => p.id === providerId) ?? PROVIDER_CATALOG[0];
}

export function createDefault12Slots(): ModelSlotConfig[] {
  const presets: Array<{
    slotNumber: number;
    label: string;
    provider: ProviderId;
    modelId: string;
  }> = [
    { slotNumber: 1, label: 'Slot 01 · Gemini Primary', provider: 'gemini', modelId: 'gemini-4-hydrogen' },
    { slotNumber: 2, label: 'Slot 02 · Gemini Fast', provider: 'gemini', modelId: 'gemini-3.1-flash-lite' },
    { slotNumber: 3, label: 'Slot 03 · OpenAI', provider: 'openai', modelId: 'gpt-6-sol' },
    { slotNumber: 4, label: 'Slot 04 · Anthropic', provider: 'anthropic', modelId: 'claude-sonnet-5-5' },
    { slotNumber: 5, label: 'Slot 05 · Groq LPU', provider: 'groq', modelId: 'llama-3.3-70b-versatile' },
    { slotNumber: 6, label: 'Slot 06 · Mistral', provider: 'mistral', modelId: 'mistral-large-4' },
    { slotNumber: 7, label: 'Slot 07 · DeepSeek', provider: 'deepseek', modelId: 'deepseek-flash' },
    { slotNumber: 8, label: 'Slot 08 · xAI Grok', provider: 'xai', modelId: 'grok-4.7' },
    { slotNumber: 9, label: 'Slot 09 · Cohere', provider: 'cohere', modelId: 'command-a-03-2025' },
    { slotNumber: 10, label: 'Slot 10 · OpenRouter Free', provider: 'openrouter', modelId: 'openrouter/free' },
    { slotNumber: 11, label: 'Slot 11 · Together AI', provider: 'together', modelId: 'deepseek-ai/DeepSeek-V4.1-Flash' },
    { slotNumber: 12, label: 'Slot 12 · Fireworks AI', provider: 'fireworks', modelId: 'accounts/fireworks/models/deepseek-v4p1-flash' },
  ];

  return presets.map((p) => {
    const prov = getProviderMeta(p.provider);
    const modelMeta = prov.models.find((m) => m.id === p.modelId) ?? prov.models[0];
    return {
      id: `slot-${p.slotNumber}`,
      slotNumber: p.slotNumber,
      label: p.label,
      provider: p.provider,
      modelId: p.modelId,
      enabled: true,
      priority: p.slotNumber,
      inputCostPer1M: modelMeta.inputCostPer1M,
      outputCostPer1M: modelMeta.outputCostPer1M,
      supportsStreaming: true,
      supportsVision: modelMeta.supportsVision,
      supportsTools: modelMeta.supportsTools,
    };
  });
}

export function createDefaultSpendingLimits(): SpendingLimitsConfig {
  return {
    dailyLimitUsd: 5.0,
    monthlyLimitUsd: 50.0,
    hardStopOnLimit: true,
  };
}

export function getResetKeys(nowMs = Date.now()): { dailyKey: string; monthlyKey: string } {
  const iso = new Date(nowMs).toISOString();
  return {
    dailyKey: iso.slice(0, 10),
    monthlyKey: iso.slice(0, 7),
  };
}

export function createEmptyUsageLedger(nowMs = Date.now()): UsageLedger {
  const { dailyKey, monthlyKey } = getResetKeys(nowMs);
  return {
    totalRequests: 0,
    totalInputTokens: 0,
    totalOutputTokens: 0,
    totalCostUsd: 0,
    dailyCostUsd: 0,
    monthlyCostUsd: 0,
    dailyResetKey: dailyKey,
    monthlyResetKey: monthlyKey,
    bySlot: {},
  };
}

export function rollUsagePeriodIfNeeded(usage: UsageLedger, nowMs = Date.now()): UsageLedger {
  const { dailyKey, monthlyKey } = getResetKeys(nowMs);
  if (usage.dailyResetKey === dailyKey && usage.monthlyResetKey === monthlyKey) {
    return usage;
  }
  return {
    ...usage,
    dailyCostUsd: usage.dailyResetKey === dailyKey ? usage.dailyCostUsd : 0,
    monthlyCostUsd: usage.monthlyResetKey === monthlyKey ? usage.monthlyCostUsd : 0,
    dailyResetKey: dailyKey,
    monthlyResetKey: monthlyKey,
  };
}

export function calculateUsageCostUsd(
  inputTokens: number,
  outputTokens: number,
  slot: Pick<ModelSlotConfig, 'inputCostPer1M' | 'outputCostPer1M'>
): number {
  const inCost = (Math.max(0, inputTokens) / 1_000_000) * Math.max(0, slot.inputCostPer1M);
  const outCost = (Math.max(0, outputTokens) / 1_000_000) * Math.max(0, slot.outputCostPer1M);
  return Number((inCost + outCost).toFixed(6));
}

export function checkSpendingLimit(
  usage: UsageLedger,
  limits: SpendingLimitsConfig,
  nowMs = Date.now()
): { allowed: boolean; reason?: string; currentUsage: UsageLedger } {
  const currentUsage = rollUsagePeriodIfNeeded(usage, nowMs);
  if (!limits.hardStopOnLimit) {
    return { allowed: true, currentUsage };
  }
  if (limits.dailyLimitUsd > 0 && currentUsage.dailyCostUsd >= limits.dailyLimitUsd) {
    return {
      allowed: false,
      currentUsage,
      reason: `Daily spending limit of $${limits.dailyLimitUsd.toFixed(2)} reached ($${currentUsage.dailyCostUsd.toFixed(4)} used today). Adjust limits in the Model Dashboard to continue.`,
    };
  }
  if (limits.monthlyLimitUsd > 0 && currentUsage.monthlyCostUsd >= limits.monthlyLimitUsd) {
    return {
      allowed: false,
      currentUsage,
      reason: `Monthly spending limit of $${limits.monthlyLimitUsd.toFixed(2)} reached ($${currentUsage.monthlyCostUsd.toFixed(4)} used this month). Adjust limits in the Model Dashboard to continue.`,
    };
  }
  return { allowed: true, currentUsage };
}

export type ErrorCategory =
  | 'retryable_rate_limit'
  | 'retryable_availability'
  | 'retryable_network'
  | 'non_retryable_auth'
  | 'non_retryable_bad_request'
  | 'non_retryable_unknown';

export interface ClassifiedProviderError {
  category: ErrorCategory;
  retryable: boolean;
  switchProvider: boolean;
  statusCode?: number;
  retryAfterMs?: number;
  userMessage: string;
}

export function parseRetryAfterMs(
  headerValue: string | null | undefined,
  nowMs = Date.now()
): number | undefined {
  if (!headerValue) return undefined;
  const trimmed = headerValue.trim();
  if (!trimmed) return undefined;

  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const seconds = Number(trimmed);
    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(Math.round(seconds * 1000), 120_000);
    }
  }

  const parsedDate = Date.parse(trimmed);
  if (!Number.isNaN(parsedDate)) {
    const delta = parsedDate - nowMs;
    if (delta > 0) {
      return Math.min(delta, 120_000);
    }
  }

  return undefined;
}

export function classifyProviderError(
  statusCode: number | undefined,
  rawMessage: string,
  retryAfterHeader?: string | null,
  nowMs = Date.now()
): ClassifiedProviderError {
  const msg = String(rawMessage || '').trim();
  const lower = msg.toLowerCase();
  const retryAfterMs = parseRetryAfterMs(retryAfterHeader, nowMs);

  // Never switch providers for invalid API keys, permission errors, or auth failures
  if (
    statusCode === 401 ||
    statusCode === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('invalid_api_key') ||
    lower.includes('incorrect api key') ||
    lower.includes('authentication_error') ||
    lower.includes('permission_denied') ||
    lower.includes('unauthorized') ||
    lower.includes('invalid x-api-key')
  ) {
    return {
      category: 'non_retryable_auth',
      retryable: false,
      switchProvider: false,
      statusCode,
      userMessage:
        'Authentication failed for this provider. Verify the API key configured on the server (Settings > Secrets).',
    };
  }

  // Never switch providers for malformed requests / invalid parameters
  if (
    statusCode === 400 ||
    statusCode === 422 ||
    lower.includes('invalid_request_error') ||
    lower.includes('malformed')
  ) {
    return {
      category: 'non_retryable_bad_request',
      retryable: false,
      switchProvider: false,
      statusCode,
      userMessage:
        'The provider rejected the request format or parameters. Verify the model ID and request payload.',
    };
  }

  // Rate limit or quota errors -> retryable & eligible for automatic fallback
  if (
    statusCode === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('rate_limit') ||
    lower.includes('rate limit') ||
    lower.includes('too many requests') ||
    lower.includes('quota') ||
    lower.includes('insufficient_quota')
  ) {
    return {
      category: 'retryable_rate_limit',
      retryable: true,
      switchProvider: true,
      statusCode,
      retryAfterMs,
      userMessage: 'Provider rate limit or quota reached.',
    };
  }

  // Temporary availability / server overload -> retryable & eligible for automatic fallback
  if (
    statusCode === 500 ||
    statusCode === 502 ||
    statusCode === 503 ||
    statusCode === 504 ||
    statusCode === 529 ||
    lower.includes('unavailable') ||
    lower.includes('service unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('temporarily') ||
    lower.includes('bad gateway') ||
    lower.includes('gateway timeout')
  ) {
    return {
      category: 'retryable_availability',
      retryable: true,
      switchProvider: true,
      statusCode,
      retryAfterMs,
      userMessage: 'Provider model is temporarily unavailable.',
    };
  }

  // Transient network errors -> retryable & eligible for fallback
  if (
    lower.includes('econnreset') ||
    lower.includes('etimedout') ||
    lower.includes('econnrefused') ||
    lower.includes('fetch failed') ||
    lower.includes('network') ||
    lower.includes('socket hang up') ||
    lower.includes('timed out')
  ) {
    return {
      category: 'retryable_network',
      retryable: true,
      switchProvider: true,
      statusCode,
      retryAfterMs,
      userMessage: 'Temporary network interruption while contacting the provider.',
    };
  }

  return {
    category: 'non_retryable_unknown',
    retryable: false,
    switchProvider: false,
    statusCode,
    userMessage: msg || 'Provider request failed.',
  };
}

export function computeExponentialBackoffMs(
  attemptIndex: number,
  retryAfterMs?: number,
  jitterFactor = 0.2,
  maxInlineWaitMs = 1500
): number {
  if (typeof retryAfterMs === 'number' && retryAfterMs > 0) {
    return Math.min(retryAfterMs, maxInlineWaitMs);
  }
  const baseMs = 250 * Math.pow(2, Math.max(0, attemptIndex));
  const jitter = Math.round(baseMs * Math.max(0, Math.min(0.5, jitterFactor)));
  return Math.min(baseMs + jitter, maxInlineWaitMs);
}

export function selectCandidateSlots(
  slots: ModelSlotConfig[],
  statuses: Record<string, SlotRuntimeStatus>,
  mode: RoutingMode,
  manualSlotId: string,
  nowMs = Date.now()
): ModelSlotConfig[] {
  if (mode === 'manual') {
    const manual = slots.find((s) => s.id === manualSlotId);
    if (!manual) return [];
    if (!manual.enabled) return [];
    const st = statuses[manual.id];
    if (st && !st.credentialConfigured) return [];
    return [manual];
  }

  const configuredEnabled = [...slots]
    .filter((s) => {
      if (!s.enabled) return false;
      const st = statuses[s.id];
      if (!st) return false;
      if (!st.credentialConfigured) return false;
      if (st.status === 'invalid_key') return false;
      return true;
    })
    .sort((a, b) => a.priority - b.priority || a.slotNumber - b.slotNumber);

  const readyNow = configuredEnabled.filter((s) => {
    const st = statuses[s.id];
    return !st?.cooldownUntil || st.cooldownUntil <= nowMs;
  });

  if (readyNow.length > 0) {
    return readyNow;
  }

  // If all configured slots are temporarily in cooldown, order by soonest cooldown expiry
  return [...configuredEnabled].sort((a, b) => {
    const aCd = statuses[a.id]?.cooldownUntil ?? 0;
    const bCd = statuses[b.id]?.cooldownUntil ?? 0;
    return aCd - bCd || a.priority - b.priority;
  });
}

export function validateSlotsPayload(
  incoming: unknown
): { valid: true; slots: ModelSlotConfig[] } | { valid: false; error: string } {
  if (!Array.isArray(incoming) || incoming.length !== MODEL_SLOT_COUNT) {
    return {
      valid: false,
      error: `Configuration must contain exactly ${MODEL_SLOT_COUNT} model slots.`,
    };
  }

  const seenIds = new Set<string>();
  const normalized: ModelSlotConfig[] = [];

  for (let i = 0; i < incoming.length; i++) {
    const item = incoming[i] as Partial<ModelSlotConfig> | null;
    if (!item || typeof item !== 'object') {
      return { valid: false, error: `Invalid slot object at index ${i}.` };
    }
    const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `slot-${i + 1}`;
    if (seenIds.has(id)) {
      return { valid: false, error: `Duplicate slot ID "${id}".` };
    }
    seenIds.add(id);

    const provider = item.provider as ProviderId;
    if (!PROVIDER_CATALOG.some((p) => p.id === provider)) {
      return { valid: false, error: `Unsupported provider "${String(item.provider)}" in ${id}.` };
    }
    const modelId = typeof item.modelId === 'string' ? item.modelId.trim() : '';
    if (!modelId || modelId.length > 140) {
      return { valid: false, error: `Invalid model ID in ${id}.` };
    }

    const priority = Math.max(1, Math.min(MODEL_SLOT_COUNT, Math.round(Number(item.priority) || i + 1)));
    const inputCost = Math.max(0, Number(item.inputCostPer1M) || 0);
    const outputCost = Math.max(0, Number(item.outputCostPer1M) || 0);

    normalized.push({
      id,
      slotNumber: i + 1,
      label: typeof item.label === 'string' && item.label.trim() ? item.label.trim().slice(0, 60) : `Slot ${i + 1}`,
      provider,
      modelId,
      enabled: Boolean(item.enabled),
      priority,
      inputCostPer1M: inputCost,
      outputCostPer1M: outputCost,
      supportsStreaming: item.supportsStreaming !== false,
      supportsVision: Boolean(item.supportsVision),
      supportsTools: item.supportsTools !== false,
    });
  }

  return { valid: true, slots: normalized };
}
