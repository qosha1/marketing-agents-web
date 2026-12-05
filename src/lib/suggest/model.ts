/**
 * The writing model (startsim-nbold). One setting, CONTENT_MODEL, on OpenAI.
 * Unset model or key means no model: nothing is sent anywhere.
 */
import { createOpenAIProvider } from '@startsimpli/llm';

export interface ModelAnswer {
  content: string;
  promptTokens: number;
  completionTokens: number;
}

export interface ModelPort {
  generate(system: string, user: string): Promise<ModelAnswer>;
}

export function contentModel(env: Record<string, string | undefined> = process.env): ModelPort | null {
  const model = env.CONTENT_MODEL?.trim();
  if (!model || !env.OPENAI_API_KEY) return null;
  const provider = createOpenAIProvider();
  if (!provider) return null;
  return {
    async generate(system, user) {
      const answer = await provider.generate(user, system, { model, maxTokens: 4000, reasoningEffort: 'low', timeout: 120_000 });
      return {
        content: answer.content,
        promptTokens: answer.usage.promptTokens,
        completionTokens: answer.usage.completionTokens,
      };
    },
  };
}
