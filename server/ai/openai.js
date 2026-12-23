import OpenAI from 'openai';
import { config } from '../config.js';

export function createOpenAIAdapter() {
  if (!config.openaiApiKey) {
    throw new Error('OPENAI_API_KEY is missing in environment variables.');
  }

  const client = new OpenAI({ apiKey: config.openaiApiKey });

  return {
    name: 'openai',
    async streamChat({ systemPrompt, messages, onToken, signal }) {
      const stream = await client.chat.completions.create(
        {
          model: config.openaiModel,
          max_tokens: config.maxTokens,
          temperature: 0.2,
          stream: true,
          messages: [
            { role: 'system', content: systemPrompt },
            ...messages.map((m) => ({ role: m.role, content: m.content })),
          ],
        },
        { signal }
      );

      for await (const chunk of stream) {
        const delta = chunk.choices?.[0]?.delta?.content;
        if (delta) {
          onToken(delta);
        }
      }
    },
  };
}
