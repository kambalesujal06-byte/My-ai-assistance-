import { createOpenAICompatibleAdapter } from './openaiCompatible';

export const fireworksAdapter = createOpenAICompatibleAdapter({
  id: 'fireworks',
  name: 'Fireworks AI',
  envVarName: 'FIREWORKS_API_KEY',
  endpointUrl: 'https://api.fireworks.ai/inference/v1/chat/completions',
});
