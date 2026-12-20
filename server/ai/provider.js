import { config } from '../config.js';
import { createClaudeAdapter } from './claude.js';
import { createOpenAIAdapter } from './openai.js';
import { createMockAdapter } from './mock.js';

/**
 * Returns the configured AI provider adapter based on AI_PROVIDER env var.
 * Supported values: "claude", "openai", "mock".
 */
export function getAIProvider(overrideProvider) {
  const providerName = (overrideProvider || config.aiProvider || 'openai').toLowerCase();

  switch (providerName) {
    case 'claude':
    case 'anthropic':
      return createClaudeAdapter();
    case 'openai':
      return createOpenAIAdapter();
    case 'mock':
      return createMockAdapter();
    default:
      throw new Error(
        `Unsupported AI_PROVIDER "${providerName}". Expected "claude", "openai", or "mock".`
      );
  }
}
