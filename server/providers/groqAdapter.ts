import { createOpenAICompatibleAdapter } from './openaiCompatible';

export const groqAdapter = createOpenAICompatibleAdapter({
  id: 'groq',
  name: 'Groq',
  envVarName: 'GROQ_API_KEY',
  endpointUrl: 'https://api.groq.com/openai/v1/chat/completions',
});
