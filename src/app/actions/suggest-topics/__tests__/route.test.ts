// The route only decides who may start a run; the run is tested in lib/suggest.
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TenantError } from '@/lib/suggest/tenant';

const mocks = vi.hoisted(() => ({ prepare: vi.fn(), model: vi.fn(() => null), tenantAs: vi.fn(() => ({})) }));
vi.mock('@/lib/suggest/run', () => ({ prepareSuggestion: mocks.prepare }));
vi.mock('@/lib/suggest/model', () => ({ contentModel: mocks.model }));
vi.mock('@/lib/suggest/tenant', async (original) => ({ ...(await original<object>()), tenantAs: mocks.tenantAs }));

import { POST } from '../route';

const call = (body: unknown, auth: string | null = 'Bearer t') =>
  POST(
    new Request('http://x/actions/suggest-topics', {
      method: 'POST',
      headers: auth ? { authorization: auth } : {},
      body: JSON.stringify(body),
    }),
  );

beforeEach(() => {
  mocks.prepare.mockReset();
});

describe('POST /actions/suggest-topics', () => {
  it('refuses a caller with no token, and a body with no project', async () => {
    expect((await call({ project: '/p' }, null)).status).toBe(401);
    expect((await call({})).status).toBe(400);
    expect(mocks.prepare).not.toHaveBeenCalled();
  });

  it('refuses a bad token', async () => {
    mocks.prepare.mockRejectedValue(new TenantError(401));
    expect((await call({ project: '/p' })).status).toBe(401);
  });

  it.each([
    ['off', 200],
    ['not_found', 404],
    ['forbidden', 403],
    ['queued', 202],
  ])('answers %s with %i', async (status, code) => {
    mocks.prepare.mockResolvedValue({ status });
    const answer = await call({ project: '/p', model: 'ignored' });
    expect(answer.status).toBe(code);
    expect(await answer.json()).toEqual({ status });
  });

  it('starts the work and answers without waiting for it', async () => {
    const work = vi.fn(() => new Promise<void>(() => {}));
    mocks.prepare.mockResolvedValue({ status: 'started', work });
    expect((await call({ project: '/p' })).status).toBe(202);
    expect(work).toHaveBeenCalled();
  });
});
