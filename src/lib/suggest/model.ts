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
  /** `effort` is how long the same model may think; drafting asks for more than topics need. */
  generate(system: string, user: string, options?: { effort: 'medium' }): Promise<ModelAnswer>;
}

export function contentModel(env: Record<string, string | undefined> = process.env): ModelPort | null {
  const model = env.CONTENT_MODEL?.trim();
  if (!model || !env.OPENAI_API_KEY) return null;
  const provider = createOpenAIProvider();
  if (!provider) return null;
  return {
    async generate(system, user, options) {
      // Thinking counts against the token allowance, so more effort gets more room.
      const effort = options?.effort ?? 'low';
      const maxTokens = effort === 'low' ? 4000 : 12000;
      const answer = await provider.generate(user, system, { model, maxTokens, reasoningEffort: effort, timeout: 120_000 });
      return {
        content: answer.content,
        promptTokens: answer.usage.promptTokens,
        completionTokens: answer.usage.completionTokens,
      };
    },
  };
}
