import { createOpenAICompatibleAdapter } from './openaiCompatible';

export const openaiAdapter = createOpenAICompatibleAdapter({
  id: 'openai',
  name: 'OpenAI',
  envVarName: 'OPENAI_API_KEY',
  endpointUrl: 'https://api.openai.com/v1/chat/completions',
  useMaxCompletionTokens: true,
});
