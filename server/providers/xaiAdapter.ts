import { createOpenAICompatibleAdapter } from './openaiCompatible';

export const xaiAdapter = createOpenAICompatibleAdapter({
  id: 'xai',
  name: 'xAI (Grok)',
  envVarName: 'XAI_API_KEY',
  endpointUrl: 'https://api.x.ai/v1/chat/completions',
});
