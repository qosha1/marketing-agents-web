// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import { startContent, waitForDraft, type StartContentDeps } from '../start-content';
import type { EntityRecord } from '@/lib/foundry-api';

const topic = { id: 't1', data: { status: 'ready' } } as unknown as EntityRecord;
const draft = (id: string, status: string, createdAt: string) =>
  ({ id, createdAt, data: { status } }) as unknown as EntityRecord;
const REJECTED = draft('old', 'rejected', '2026-12-01');

function deps(drafts: EntityRecord[], over: Partial<StartContentDeps> = {}): StartContentDeps {
  return {
    fetchDrafts: vi.fn(async () => drafts),
    saveTopic: vi.fn(),
    dispatch: vi.fn(async () => undefined),
    running: () => true,
    canRedraft: vi.fn(async () => true),
    ...over,
  };
}

describe('Start content after a rejection', () => {
  it('asks the writer for a new draft when every draft is rejected', async () => {
    const d = deps([REJECTED]);
    await expect(startContent(topic, null, d)).resolves.toEqual({ state: 'writing', seen: ['old'] });
    expect(d.dispatch).toHaveBeenCalledTimes(1);
  });

  it('opens the live draft, not a newer rejected one, without asking', async () => {
    const d = deps([draft('live', 'ready_for_review', '2026-11-01'), REJECTED]);
    await expect(startContent(topic, null, d)).resolves.toEqual({ state: 'open', href: '/content/live' });
    expect(d.dispatch).not.toHaveBeenCalled();
  });

  it('opens the rejected draft as before where writing again is not offered', async () => {
    const d = deps([REJECTED], { canRedraft: async () => false });
    await expect(startContent(topic, null, d)).resolves.toEqual({ state: 'open', href: '/content/old' });
    expect(d.dispatch).not.toHaveBeenCalled();
  });

  it('waits for the new draft, not the rejected one', async () => {
    let polls = 0;
    const fetch = async () => (++polls < 3 ? [REJECTED] : [REJECTED, draft('new', 'ready_for_review', '2026-12-02')]);
    const found = await waitForDraft(topic, fetch, { sleep: async () => undefined, seen: ['old'] });
    expect(found?.id).toBe('new');
    expect(polls).toBe(3);
  });
});

describe('waiting for a draft that will not come', () => {
  it('stops as soon as the run is known to have failed', async () => {
    const fetch = vi.fn(async () => []);
    const found = await waitForDraft(topic, fetch, { sleep: async () => undefined, gaveUp: async () => fetch.mock.calls.length >= 2 });
    expect(found).toBeNull();
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
