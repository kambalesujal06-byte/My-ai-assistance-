import { createOpenAICompatibleAdapter } from './openaiCompatible';

export const openrouterAdapter = createOpenAICompatibleAdapter({
  id: 'openrouter',
  name: 'OpenRouter',
  envVarName: 'OPENROUTER_API_KEY',
  endpointUrl: 'https://openrouter.ai/api/v1/chat/completions',
  extraHeaders: {
    'X-Title': 'My AI',
  },
});
