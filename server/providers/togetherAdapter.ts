import { createOpenAICompatibleAdapter } from './openaiCompatible';

export const togetherAdapter = createOpenAICompatibleAdapter({
  id: 'together',
  name: 'Together AI',
  envVarName: 'TOGETHER_API_KEY',
  endpointUrl: 'https://api.together.xyz/v1/chat/completions',
});
