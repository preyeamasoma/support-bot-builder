import Anthropic from '@anthropic-ai/sdk';
import { config } from '../config.js';

export function createClaudeAdapter() {
  if (!config.anthropicApiKey) {
    throw new Error('ANTHROPIC_API_KEY is missing in environment variables.');
  }

  const client = new Anthropic({ apiKey: config.anthropicApiKey });

  return {
    name: 'claude',
    async streamChat({ systemPrompt, messages, onToken, signal }) {
      const stream = client.messages.stream(
        {
          model: config.anthropicModel,
          max_tokens: config.maxTokens,
          temperature: 0.2,
          system: systemPrompt,
          messages: messages.map((m) => ({ role: m.role, content: m.content })),
        },
        { signal }
      );

      for await (const event of stream) {
        if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta') {
          onToken(event.delta.text);
        }
      }
    },
  };
}
