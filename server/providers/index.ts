import type { ProviderId } from '../../src/types/models';
import type { ProviderAdapter } from './types';
import { geminiAdapter } from './geminiAdapter';
import { openaiAdapter } from './openaiAdapter';
import { anthropicAdapter } from './anthropicAdapter';
import { groqAdapter } from './groqAdapter';
import { mistralAdapter } from './mistralAdapter';
import { deepseekAdapter } from './deepseekAdapter';
import { xaiAdapter } from './xaiAdapter';
import { cohereAdapter } from './cohereAdapter';
import { openrouterAdapter } from './openrouterAdapter';
import { togetherAdapter } from './togetherAdapter';
import { fireworksAdapter } from './fireworksAdapter';
import { cerebrasAdapter } from './cerebrasAdapter';

const ADAPTER_REGISTRY: Record<ProviderId, ProviderAdapter> = {
  gemini: geminiAdapter,
  openai: openaiAdapter,
  anthropic: anthropicAdapter,
  groq: groqAdapter,
  mistral: mistralAdapter,
  deepseek: deepseekAdapter,
  xai: xaiAdapter,
  cohere: cohereAdapter,
  openrouter: openrouterAdapter,
  together: togetherAdapter,
  fireworks: fireworksAdapter,
  cerebras: cerebrasAdapter,
};

export function getProviderAdapter(providerId: ProviderId): ProviderAdapter {
  const adapter = ADAPTER_REGISTRY[providerId];
  if (!adapter) {
    throw new Error(`Unsupported provider "${providerId}".`);
  }
  return adapter;
}

export function getAllProviderAdapters(): ProviderAdapter[] {
  return Object.values(ADAPTER_REGISTRY);
}
