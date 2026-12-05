// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { prepareDraft, RUN_TYPE } from '../run';
import { seeded, PROJECT } from '@/lib/suggest/__tests__/fake-tenant';
import { TenantError } from '@/lib/suggest/tenant';
import type { ModelPort } from '@/lib/suggest/model';

const ANSWER = { title: 'T', blog: 'B', linkedin: 'L', tags: ['x'] };
const NOTHING_WRONG = JSON.stringify({ fixes: [] });
const NOTES = JSON.stringify({ notes: ['symbol: a draft, may'] });
const answers = (content = JSON.stringify(ANSWER)): ModelPort => ({
  generate: vi.fn(async (system: string) => ({
    content: system.startsWith('You check') ? NOTHING_WRONG : system.startsWith('You take notes') ? NOTES : content,
    promptTokens: 10, completionTokens: 5,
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
    expect(model.generate).toHaveBeenCalledTimes(3); // one run: notes, write, check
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

describe('notes, writing and checking', () => {
  const SEVEN = 'One two three four five six seven eight.';
  const FIRST = JSON.stringify(ANSWER);
  const copying = JSON.stringify({ ...ANSWER, blog: SEVEN });
  const fixes = (...list: [string, string][]) => JSON.stringify({ fixes: list.map(([from, to]) => ({ from, to })) });
  const inTurn = (...contents: string[]): ModelPort => {
    let turn = 0;
    return { generate: vi.fn(async () => ({ content: contents[turn++], promptTokens: 10, completionTokens: 5 })) };
  };
  const calls = (model: ModelPort) => vi.mocked(model.generate).mock.calls;
  const kinds = (model: ModelPort) => calls(model).map(([system]) =>
    system.startsWith('You take notes') ? 'notes' : system.startsWith('You check') ? 'check' : system.startsWith('Each item') ? 'rephrase' : 'write');

  it('writes from the notes alone, and checks against the sources', async () => {
    const t = setup();
    const model = inTurn(NOTES, FIRST, NOTHING_WRONG);
    await write(t, model);
    expect(kinds(model)).toEqual(['notes', 'write', 'check']);
    const [notes, writing, check] = calls(model).map((call) => call[1]);
    expect(notes).toContain('The whole first article.');
    expect(writing).toContain('symbol: a draft, may');
    expect(writing).not.toContain('The whole first article.');
    expect(writing).not.toContain('Body 2');
    expect(check).toContain('The whole first article.');
    expect(calls(model).map((call) => call[2])).toEqual(Array(3).fill({ effort: 'medium' }));
  });

  it('mends only what the check names', async () => {
    const t = setup();
    const blog = 'It may happen. It will rain.';
    await write(t, inTurn(NOTES, JSON.stringify({ ...ANSWER, blog }), fixes([' It will rain.', ''])));
    expect(t.of('draft')[0].data).toMatchObject({ blog: 'It may happen.', linkedin: 'L', seo: { meta_description: 'It may happen.' } });
  });

  const copyingSetup = () => {
    const t = setup();
    t.articles.set(t.one.id, { content: SEVEN });
    return t;
  };
  const OWN = JSON.stringify({ out: ['B'] });
  const MISS = JSON.stringify({ out: [] });

  it('rephrases a copied sentence against its source until none is left', async () => {
    const t = copyingSetup();
    const model = inTurn(NOTES, copying, MISS, OWN, NOTHING_WRONG);
    await write(t, model);
    expect(kinds(model)).toEqual(['notes', 'write', 'rephrase', 'rephrase', 'check']);
    expect(calls(model)[2][1]).toBe(JSON.stringify([{ original: SEVEN, before: '', lastTry: SEVEN }]));
    expect(t.of('draft')[0].data.blog).toBe('B');
  });

  it('rephrases again what the check brought back', async () => {
    const t = copyingSetup();
    const model = inTurn(NOTES, FIRST, fixes(['B', SEVEN]), OWN);
    await write(t, model);
    expect(kinds(model)).toEqual(['notes', 'write', 'check', 'rephrase']);
    expect(t.of('draft')[0].data.blog).toBe('B');
  });

  it('stores nothing that still copies a source sentence', async () => {
    const t = copyingSetup();
    const model = inTurn(NOTES, copying, MISS, MISS, MISS, NOTHING_WRONG, MISS, MISS, MISS);
    await write(t, model);
    expect(calls(model)[5][1]).toContain(`COPIED (JSON data): ["${SEVEN}"]`);
    expect(model.generate).toHaveBeenCalledTimes(9);
    expect(t.of('draft')).toEqual([]);
    expect(record(t).last_status).toBe('failed');
  });

  it('keeps a capital where a rewrite takes the place of a sentence', async () => {
    const t = copyingSetup();
    await write(t, inTurn(NOTES, copying, JSON.stringify({ out: ['it is unclear.'] }), NOTHING_WRONG));
    expect(t.of('draft')[0].data.blog).toBe('It is unclear.');
  });

  it('applies a fix that differs only in the shape of its quotes and spaces', async () => {
    const t = setup();
    const blog = 'It’s “new”\u00a0now. Kept.';
    await write(t, inTurn(NOTES, JSON.stringify({ ...ANSWER, blog }), fixes(['It\'s "new" now. ', ''])));
    expect(t.of('draft')[0].data.blog).toBe('Kept.');
  });

  it('asks the check once more when its fixes match nothing', async () => {
    const t = setup();
    const model = inTurn(NOTES, FIRST, fixes(['Nowhere.', 'x']), NOTHING_WRONG);
    await write(t, model);
    expect(kinds(model)).toEqual(['notes', 'write', 'check', 'check']);
    expect(t.of('draft')).toHaveLength(1);
  });

  it.each([
    ['notes are empty', [JSON.stringify({ notes: [] })]],
    ['check is not JSON twice', [NOTES, FIRST, 'no', 'no']],
    ['check names words the draft does not have twice', [NOTES, FIRST, fixes(['Nowhere.', 'x']), fixes(['Nowhere.', 'x'])]],
    ['check empties a part twice', [NOTES, FIRST, fixes(['L', '']), fixes(['L', ''])]],
  ])('stores nothing when the %s', async (_, contents) => {
    const t = setup();
    await write(t, inTurn(...contents));
    expect(t.of('draft')).toEqual([]);
    expect(record(t).last_status).toBe('failed');
  });
});
