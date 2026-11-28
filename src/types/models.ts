export type ProviderId =
  | 'gemini'
  | 'openai'
  | 'anthropic'
  | 'groq'
  | 'mistral'
  | 'deepseek'
  | 'xai'
  | 'cohere'
  | 'openrouter'
  | 'together'
  | 'fireworks'
  | 'cerebras';

export type RoutingMode = 'auto' | 'manual';

export type ConnectionHealthStatus =
  | 'untested'
  | 'connected'
  | 'missing_key'
  | 'invalid_key'
  | 'rate_limited'
  | 'error'
  | 'disabled';

export interface ProviderModelOption {
  id: string;
  label: string;
  inputCostPer1M: number;
  outputCostPer1M: number;
  supportsVision: boolean;
  supportsTools: boolean;
}

export interface ProviderMetadata {
  id: ProviderId;
  name: string;
  envVarName: string;
  docsUrl: string;
  defaultModelId: string;
  models: ProviderModelOption[];
}

export interface ModelSlotConfig {
  id: string; // 'slot-1' .. 'slot-12'
  slotNumber: number; // 1 .. 12
  label: string;
  provider: ProviderId;
  modelId: string;
  enabled: boolean;
  priority: number; // 1 .. 12
  inputCostPer1M: number;
  outputCostPer1M: number;
  supportsStreaming: boolean;
  supportsVision: boolean;
  supportsTools: boolean;
}

export interface SlotRuntimeStatus {
  slotId: string;
  status: ConnectionHealthStatus;
  credentialConfigured: boolean;
  envVarName: string;
  lastTestedAt: number | null;
  lastUsedAt: number | null;
  lastLatencyMs: number | null;
  lastError: string | null;
  cooldownUntil: number | null;
}

export interface SpendingLimitsConfig {
  dailyLimitUsd: number;
  monthlyLimitUsd: number;
  hardStopOnLimit: boolean;
}

export interface SlotUsageEntry {
  requests: number;
  failures: number;
  fallbacksFrom: number;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
}

export interface UsageLedger {
  totalRequests: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalCostUsd: number;
  dailyCostUsd: number;
  monthlyCostUsd: number;
  dailyResetKey: string;
  monthlyResetKey: string;
  bySlot: Record<string, SlotUsageEntry>;
}

export interface RouterAttemptRecord {
  slotId: string;
  slotNumber: number;
  provider: ProviderId;
  providerName: string;
  modelId: string;
  outcome: 'success' | 'retryable_error' | 'non_retryable_error' | 'skipped';
  statusCode?: number;
  errorCategory?: string;
  retryAfterMs?: number;
  latencyMs?: number;
  message?: string;
}

export interface ResponseProviderMeta {
  slotId: string;
  slotNumber: number;
  provider: ProviderId;
  providerName: string;
  modelId: string;
  routingMode: RoutingMode;
  fallbackUsed: boolean;
  fallbackFromSlotId?: string;
  fallbackFromModelId?: string;
  attemptsCount: number;
  inputTokens?: number;
  outputTokens?: number;
  estimatedCostUsd?: number;
}

export interface RouterPublicState {
  slots: ModelSlotConfig[];
  statuses: Record<string, SlotRuntimeStatus>;
  providers: ProviderMetadata[];
  routingMode: RoutingMode;
  manualSlotId: string;
  spendingLimits: SpendingLimitsConfig;
  usage: UsageLedger;
}
