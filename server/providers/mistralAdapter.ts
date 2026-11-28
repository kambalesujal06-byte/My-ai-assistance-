import { createOpenAICompatibleAdapter } from './openaiCompatible';

export const mistralAdapter = createOpenAICompatibleAdapter({
  id: 'mistral',
  name: 'Mistral AI',
  envVarName: 'MISTRAL_API_KEY',
  endpointUrl: 'https://api.mistral.ai/v1/chat/completions',
  supportsStreamUsage: false,
});
