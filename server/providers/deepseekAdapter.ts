import { createOpenAICompatibleAdapter } from './openaiCompatible';

export const deepseekAdapter = createOpenAICompatibleAdapter({
  id: 'deepseek',
  name: 'DeepSeek',
  envVarName: 'DEEPSEEK_API_KEY',
  endpointUrl: 'https://api.deepseek.com/chat/completions',
});
