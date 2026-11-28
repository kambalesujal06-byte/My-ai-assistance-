import { createOpenAICompatibleAdapter } from './openaiCompatible';

export const cerebrasAdapter = createOpenAICompatibleAdapter({
  id: 'cerebras',
  name: 'Cerebras',
  envVarName: 'CEREBRAS_API_KEY',
  endpointUrl: 'https://api.cerebras.ai/v1/chat/completions',
});
