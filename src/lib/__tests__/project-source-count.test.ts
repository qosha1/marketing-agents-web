/** A source count is per project or not shown at all (marketing-agents-yv5). */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const listTypes = vi.fn();
const countEntities = vi.fn(async () => 3);
vi.mock('@/lib/foundry-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/foundry-api')>()),
  listTypes: () => listTypes(),
  countEntities: (...args: unknown[]) => countEntities(...(args as [])),
}));

import { countProjectSources } from '@/lib/projects-api';

beforeEach(() => countEntities.mockClear());

describe('countProjectSources', () => {
  it('has no number while sources are not tied to a project', async () => {
    listTypes.mockResolvedValue({ results: [{ key: 'source', config: {} }] });
    expect(await countProjectSources('/a')).toBeNull();
    expect(countEntities).not.toHaveBeenCalled();
  });

  it('counts within the project once sources declare a scope path', async () => {
    listTypes.mockResolvedValue({ results: [{ key: 'source', config: { scope: { pathAttribute: 'scope_path' } } }] });
    expect(await countProjectSources('/a')).toBe(3);
    expect(countEntities).toHaveBeenCalledWith('source', { scope: '/a' });
  });
});
