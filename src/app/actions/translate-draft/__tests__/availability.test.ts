/** GET says whether this deployment has a translation model at all (marketing-agents-yv5). */
import { afterEach, describe, expect, it, vi } from 'vitest';

const available = vi.fn();
vi.mock('@startsimpli/llm', () => ({
  createOpenAIProvider: () => ({ isAvailable: available }),
  createAnthropicProvider: () => ({ isAvailable: available }),
}));

import { GET } from '../route';

afterEach(() => vi.unstubAllEnvs());

describe('GET /actions/translate-draft', () => {
  it('is unavailable when the provider has no key', async () => {
    available.mockReturnValue(false);
    expect(await (await GET()).json()).toEqual({ available: false });
  });

  it('is available when the provider has its key', async () => {
    available.mockReturnValue(true);
    expect(await (await GET()).json()).toEqual({ available: true });
  });

  it('is unavailable when the configured model is not allowed', async () => {
    available.mockReturnValue(true);
    vi.stubEnv('TRANSLATION_MODEL', 'not-a-listed-model');
    expect(await (await GET()).json()).toEqual({ available: false });
  });
});
