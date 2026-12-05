// @vitest-environment node
/**
 * Which writer the route uses (startsim-ho9us). Every refusal asserts that no
 * writer was reached: no outside request, no model run.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/tenant-fetch', () => ({ tenantFetch: vi.fn() }));
vi.mock('@/lib/suggest/model', () => ({ contentModel: vi.fn() }));
vi.mock('@/lib/writer/run', () => ({ prepareDraft: vi.fn() }));

import { resetGenerateClaims } from '@/lib/generate-claim';
import { contentModel } from '@/lib/suggest/model';
import { tenantFetch } from '@/lib/tenant-fetch';
import { LIVE_WRITER_URL } from '@/lib/writer/choose';
import { prepareDraft } from '@/lib/writer/run';
import { POST } from '../route';

const model = { generate: vi.fn() };
const work = vi.fn(async () => undefined);
const status = { key: 'topic', attributes: [{ name: 'status', data_type: 'enum', config: { choices: ['suggested', 'ready', 'written', 'rejected'] } }] };
const PER_PROJECT = [status, { key: 'news_item', config: { scope: { path_attribute: 'scope_path' } } }];
const SHARED = [status, { key: 'news_item', config: {} }];

function tenant(types: unknown[] | Error, topic: Record<string, unknown> = {}) {
  vi.mocked(tenantFetch).mockImplementation(async (path: string) => {
    if (path.startsWith('schema/types')) {
      if (types instanceof Error) throw types;
      return { results: types, next: null } as never;
    }
    if (path === 'whoami') return { email: 'a@b.test' } as never;
    if (path.startsWith('entities?')) return { results: [], next: null } as never;
    return { id: 't1', entity_type: 'topic', name: 'T', data: { status: 'ready', scope_path: '/p' }, ...topic } as never;
  });
}

const press = (auth: string | null = 'Bearer t') =>
  POST(new Request('http://x/actions/generate-drafts', {
    method: 'POST',
    headers: auth ? { authorization: auth } : {},
    body: JSON.stringify({ story: { topic_ref: 't1', title: 'T', scope_path: '/other' } }),
  }));

const outside = vi.fn(async () => new Response('{}', { status: 200 }));

beforeEach(() => {
  vi.clearAllMocks();
  resetGenerateClaims();
  vi.stubGlobal('fetch', outside);
  vi.stubEnv('N8N_WRITER_WEBHOOK_URL', '');
  vi.stubEnv('NODE_ENV', 'production');
  vi.mocked(contentModel).mockReturnValue(model);
  vi.mocked(prepareDraft).mockResolvedValue({ status: 'started', work });
  for (const level of ['info', 'warn', 'error'] as const) vi.spyOn(console, level).mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('a tenant with documents per project', () => {
  it('is written by our writer, with nothing sent to any writer address', async () => {
    tenant(PER_PROJECT);
    const res = await press();
    expect(res.status).toBe(202);
    expect(await res.json()).toEqual({ ok: true, deduped: false });
    expect(vi.mocked(prepareDraft).mock.calls[0][1]).toEqual({ topicId: 't1', trigger: 'generate_button', triggeredBy: 'a@b.test' });
    expect(work).toHaveBeenCalledTimes(1);
    expect(outside).not.toHaveBeenCalled();
  });

  it('refuses with no model, and never uses the built-in address', async () => {
    tenant(PER_PROJECT);
    vi.mocked(contentModel).mockReturnValue(null);
    expect((await press()).status).toBe(503);
    expect(outside).not.toHaveBeenCalled();
    expect(prepareDraft).not.toHaveBeenCalled();
  });

  it.each([
    ['queued', 202],
    ['forbidden', 403],
    ['not_found', 404],
    ['no_sources', 422],
  ] as const)('answers %s from the run as %i', async (outcome, code) => {
    tenant(PER_PROJECT);
    vi.mocked(prepareDraft).mockResolvedValue({ status: outcome });
    expect((await press()).status).toBe(code);
  });

  it.each([
    ['unapproved', { data: { status: 'suggested' } }],
    ['view only', { permissions: { level: 'view', can_edit: false } }],
  ])('still gates a topic that is %s before any run', async (_name, topic) => {
    tenant(PER_PROJECT, topic);
    expect((await press()).status).toBe(403);
    expect(prepareDraft).not.toHaveBeenCalled();
  });

  it('answers a run that cannot start with a refusal', async () => {
    tenant(PER_PROJECT);
    vi.mocked(prepareDraft).mockRejectedValue(new Error('down'));
    expect((await press()).status).toBe(502);
  });
});

describe('when the tenant check cannot be made', () => {
  it.each([
    ['fails', new Error('tenant responded 500')],
    ['answers nothing', [] as unknown[]],
  ])('refuses when the schema read %s: no writer of any kind', async (_name, types) => {
    tenant(types);
    expect((await press()).status).toBe(502);
    expect(outside).not.toHaveBeenCalled();
    expect(prepareDraft).not.toHaveBeenCalled();
  });
});

describe('the shared-corpus deployment, as before', () => {
  it('relays the same request to the built-in address', async () => {
    tenant(SHARED);
    vi.mocked(contentModel).mockReturnValue(null);
    expect((await press()).status).toBe(202);
    const [url, init] = outside.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(LIVE_WRITER_URL);
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({ 'content-type': 'application/json' });
    expect(init.body).toBe(JSON.stringify({ topic_ref: 't1', title: 'T', trigger: 'generate_button', triggered_by: 'a@b.test', scope_path: '/p' }));
    expect(prepareDraft).not.toHaveBeenCalled();
  });
});
