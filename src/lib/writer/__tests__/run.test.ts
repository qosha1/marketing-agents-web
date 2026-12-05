// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { prepareDraft, RUN_TYPE } from '../run';
import { seeded, PROJECT } from '@/lib/suggest/__tests__/fake-tenant';
import { TenantError } from '@/lib/suggest/tenant';
import type { ModelPort } from '@/lib/suggest/model';

const ANSWER = { title: 'T', blog: 'B', linkedin: 'L', tags: ['x'] };
const NOTHING_WRONG = JSON.stringify({ fixes: [] });
const answers = (content = JSON.stringify(ANSWER)): ModelPort => ({
  generate: vi.fn(async (system: string) => ({
    content: system.startsWith('You check') ? NOTHING_WRONG : content, promptTokens: 10, completionTokens: 5,
  })),
});

function setup() {
  const t = seeded();
  const one = t.doc(1);
  const two = t.doc(2);
  t.doc(3);
  const topic = t.add('topic', {
    title: 'Box labels', angle: 'A draft rule.', status: 'ready', scope_path: PROJECT,
    source_1: one.data.url, source_2: two.data.url,
  });
  t.articles.set(one.id, { content: 'The whole first article.' });
  return { ...t, one, two, topic };
}

async function write(t: ReturnType<typeof setup>, model: ModelPort, extra: Record<string, unknown> = {}) {
  const prepared = await prepareDraft({ tenant: t.port, model }, { topicId: t.topic.id, trigger: 'generate_button', ...extra });
  if (prepared.status === 'started') await prepared.work();
  return prepared.status;
}

const record = (t: ReturnType<typeof setup>) => t.of(RUN_TYPE)[0].data;
const sent = (model: ModelPort) => vi.mocked(model.generate).mock.calls[0][1];

beforeEach(() => {
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('writing one draft', () => {
  it('sends only the cited documents, whole where readable, and stores one draft', async () => {
    const t = setup();
    const model = answers();
    await expect(write(t, model, { triggeredBy: 'a@b.test' })).resolves.toBe('started');
    expect(sent(model)).toContain('The whole first article.');
    expect(sent(model)).toContain('Body 2');
    expect(sent(model)).not.toContain('Body 3');
    const [draft, ...rest] = t.of('draft');
    expect(rest).toEqual([]);
    expect(draft.data).toMatchObject({
      status: 'ready_for_review', lang: 'en', content_type: 'general', story_title: 'T', blog: 'B', linkedin: 'L',
      seo: { title: 'T', meta_description: 'B', tags: ['x'] },
      sources: ['Story 1: https://feed.example/1', 'Story 2 (summary only): https://feed.example/2'],
      topic_ref: t.topic.id, scope_path: PROJECT, _trigger: 'generate_button', _triggered_by: 'a@b.test',
    });
    expect(t.links).toEqual([['written_for', draft.id, t.topic.id]]);
    expect(record(t)).toMatchObject({ last_status: 'done', scope_path: PROJECT, topic_ref: t.topic.id });
    expect(t.rows.find((r) => r.id === t.topic.id)!.data.status).toBe('ready');
  });

  it('does not read a document that already has its text', async () => {
    const t = setup();
    t.rows.find((r) => r.id === t.two.id)!.data.content = 'Kept earlier.';
    const read = vi.spyOn(t.port, 'readArticle');
    await write(t, answers());
    expect(read.mock.calls).toEqual([[t.one.id]]);
  });

  it('falls back to the summary when the read fails', async () => {
    const t = setup();
    t.port.readArticle = async () => Promise.reject(new TenantError(500));
    const model = answers();
    await write(t, model);
    expect(sent(model)).toContain('Body 1');
    expect(t.of('draft')[0].data.sources).toEqual([
      'Story 1 (summary only): https://feed.example/1',
      'Story 2 (summary only): https://feed.example/2',
    ]);
  });

  it('links a redraft to the rejected one and gives the model the note', async () => {
    const t = setup();
    const model = answers();
    await write(t, model, { redraft: { draftId: 'old-1', note: 'Shorter.', rejected: 'Old words.' } });
    expect(sent(model)).toContain('Shorter.');
    expect(t.of('draft')[0].data.revised_from).toBe('old-1');
  });

  it('keeps one draft when asked twice', async () => {
    const t = setup();
    await write(t, answers());
    await write(t, answers());
    expect(t.of('draft')).toHaveLength(1);
  });

  it('starts nothing while a run for the topic is going', async () => {
    const t = setup();
    const model = answers();
    const first = await prepareDraft({ tenant: t.port, model }, { topicId: t.topic.id, trigger: 'generate_button' });
    await expect(write(t, model)).resolves.toBe('queued');
    if (first.status === 'started') await first.work();
    expect(model.generate).toHaveBeenCalledTimes(2); // one run: write, then check
  });
});

describe('refusals and failures', () => {
  it('refuses a topic with no stored source before any call', async () => {
    const t = setup();
    t.rows.find((r) => r.id === t.topic.id)!.data = { title: 'x', status: 'ready', scope_path: PROJECT };
    const model = answers();
    await expect(write(t, model)).resolves.toBe('no_sources');
    expect(model.generate).not.toHaveBeenCalled();
  });

  it('refuses someone who may not write, before any model call', async () => {
    const t = setup();
    t.port.upsert = async () => Promise.reject(new TenantError(403));
    const model = answers();
    await expect(write(t, model)).resolves.toBe('forbidden');
    expect(model.generate).not.toHaveBeenCalled();
  });

  it.each([
    ['the model does not answer', { generate: async () => Promise.reject(new Error('down')) } as ModelPort, 'The writing model did not answer.'],
    ['the answer is partial', answers(JSON.stringify({ ...ANSWER, linkedin: '' })), 'The writing model sent back something that could not be used.'],
  ])('stores no draft and says why when %s; pressing again retries', async (_name, model, message) => {
    const t = setup();
    await write(t, model);
    expect(t.of('draft')).toEqual([]);
    expect(record(t)).toMatchObject({ last_status: 'failed', message });
    await write(t, answers());
    expect(t.of('draft')).toHaveLength(1);
    expect(record(t)).toMatchObject({ last_status: 'done', message: '' });
  });
});

describe('rewording and checking', () => {
  const SEVEN = 'One two three four five six seven eight.';
  const FIRST = JSON.stringify(ANSWER);
  const copying = JSON.stringify({ ...ANSWER, blog: SEVEN });
  const fixes = (...list: [string, string][]) => JSON.stringify({ fixes: list.map(([from, to]) => ({ from, to })) });
  const inTurn = (...contents: string[]): ModelPort => {
    let turn = 0;
    return { generate: vi.fn(async () => ({ content: contents[turn++], promptTokens: 10, completionTokens: 5 })) };
  };
  const calls = (model: ModelPort) => vi.mocked(model.generate).mock.calls;
  const kinds = (model: ModelPort) =>
    calls(model).map(([system]) => (system.startsWith('You check') ? 'check' : system.startsWith('You are given') ? 'reword' : 'write'));
  const copyingSetup = () => {
    const t = setup();
    t.articles.set(t.one.id, { content: SEVEN });
    return t;
  };

  it('checks against the same input, and mends only what it names', async () => {
    const t = setup();
    const blog = 'It may happen. It will rain.';
    const model = inTurn(JSON.stringify({ ...ANSWER, blog }), fixes([' It will rain.', '']));
    await write(t, model);
    const [first, second] = calls(model);
    expect(second[1]).toContain(first[1]);
    expect([first[2], second[2]]).toEqual([{ effort: 'medium' }, { effort: 'medium' }]);
    expect(t.of('draft')[0].data).toMatchObject({ blog: 'It may happen.', linkedin: 'L', seo: { meta_description: 'It may happen.' } });
  });

  it('rewords, rephrases what is left, checks, and quotes what still stands', async () => {
    const t = copyingSetup();
    const model = inTurn(copying, copying, JSON.stringify({ fixes: [{ from: 'Not there.', to: 'x' }] }), NOTHING_WRONG);
    await write(t, model);
    expect(calls(model).map(([system]) => system.split(/[ ,.]/)[0])).toEqual(['You', 'You', 'Some', 'You']);
    expect(calls(model)[2][1]).toContain(`SENTENCES (JSON data): ["${SEVEN}"]`);
    expect(t.of('draft')[0].data.blog).toContain('“One two three four five six seven eight” (the source’s words).');
  });

  it('skips the rephrase once nothing is copied', async () => {
    const t = copyingSetup();
    const model = inTurn(copying, FIRST, NOTHING_WRONG);
    await write(t, model);
    expect(kinds(model)).toEqual(['write', 'reword', 'check']);
    expect(calls(model)[1][1]).toContain('COPIED (JSON data): ["One two three four five six seven eight"]');
    expect(t.of('draft')[0].data.blog).toBe('B');
  });

  it.each([
    ['does not answer', () => Promise.reject(new Error('down'))],
    ['sends back something unusable', async () => ({ content: 'no', promptTokens: 1, completionTokens: 1 })],
    ['names words the draft does not have', async () => ({ content: fixes(['Nowhere.', 'x']), promptTokens: 1, completionTokens: 1 })],
    ['empties a part', async () => ({ content: fixes(['L', '']), promptTokens: 1, completionTokens: 1 })],
  ])('stores nothing when the check %s', async (_, second) => {
    const t = setup();
    const generate = vi.fn().mockResolvedValueOnce({ content: FIRST, promptTokens: 1, completionTokens: 1 }).mockImplementationOnce(second);
    await write(t, { generate });
    expect(t.of('draft')).toEqual([]);
    expect(record(t).last_status).toBe('failed');
  });
});
