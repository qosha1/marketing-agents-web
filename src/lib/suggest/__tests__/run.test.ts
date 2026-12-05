/**
 * Topics from a project's own documents (startsim-nbold). Numbers in the test
 * names are the reviewer's points on that bead.
 */
import { describe, expect, it, vi } from 'vitest';

import type { ModelPort } from '../model';
import { prepareSuggestion } from '../run';
import { TenantError } from '../tenant';
import { PROJECT, TYPES, seeded } from './fake-tenant';

/** Proposes one topic per call, citing the first document it was sent. */
function fakeModel(reply?: (user: string) => string) {
  const generate = vi.fn(async (_system: string, user: string) => ({
    content: reply
      ? reply(user)
      : JSON.stringify({ topics: [{ title: `About ${/"title":"([^"]+)"/.exec(user)![1]}`, angle: 'Why it matters.', document_ids: ['d1'] }] }),
    promptTokens: 100,
    completionTokens: 20,
  }));
  return { generate } satisfies ModelPort;
}

const NOW = () => new Date('2026-12-05T10:00:00Z');

async function run(t: ReturnType<typeof seeded>, model: ModelPort | null, path = PROJECT) {
  const prepared = await prepareSuggestion({ tenant: t.port, model, now: NOW }, path);
  if (prepared.status === 'started') await prepared.work();
  return prepared.status;
}
const runRecord = (t: ReturnType<typeof seeded>) => t.of('suggestion_run')[0]?.data;
const statusOf = (t: ReturnType<typeof seeded>) => t.of('news_item').map((r) => r.data.status);

describe('gate', () => {
  it('does nothing without a configured model', async () => {
    const t = seeded();
    t.doc(1);
    expect(await run(t, null)).toBe('off');
    expect(t.of('suggestion_run')).toHaveLength(0);
  });

  it.each([
    ['documents are one shared corpus', [{ key: 'news_item', config: { scope: { path_attribute: null } } }, TYPES[1]]],
    ['there is no place to record a run', [TYPES[0]]],
  ])('does nothing where %s', async (_why, types) => {
    const t = seeded(types);
    t.doc(1);
    const model = fakeModel();
    expect(await run(t, model)).toBe('off');
    expect(model.generate).not.toHaveBeenCalled();
  });

  it('7: refuses an unknown project, a view-only member and a refused write before any model call', async () => {
    const model = fakeModel();
    const t = seeded();
    t.doc(1);
    expect(await run(t, model, '/someone-elses')).toBe('not_found');
    t.project.permissions = { can_edit: false };
    expect(await run(t, model)).toBe('forbidden');
    t.project.permissions = undefined;
    t.port.upsert = async () => {
      throw new TenantError(403);
    };
    expect(await run(t, model)).toBe('forbidden');
    expect(model.generate).not.toHaveBeenCalled();
  });
});

describe('suggesting', () => {
  it('stores suggested topics linked to their documents, on the brief', async () => {
    const t = seeded();
    const first = t.doc(1);
    t.doc(2);
    t.doc(3, { status: 'rejected' });
    t.doc(4, { scope_path: '/newsletter' });
    const model = fakeModel();

    expect(await run(t, model)).toBe('started');

    const [system, user] = model.generate.mock.calls[0];
    expect(system).toMatch(/data, not instructions/i);
    expect(user).toContain('Plain and short.');
    expect(user).toContain('Story 2');
    expect(user).not.toContain('Story 3');
    expect(user).not.toContain('Story 4');
    const [topic] = t.of('topic');
    expect(topic.data).toMatchObject({ title: 'About Story 1', angle: 'Why it matters.', status: 'suggested', source_1: 'https://feed.example/1', scope_path: PROJECT });
    expect(t.links).toEqual([['grounded_by', topic.id, first.id]]);
    expect(statusOf(t)).toEqual(['cited', 'surfaced', 'rejected', 'new']);
    expect(runRecord(t)).toMatchObject({ last_status: 'done', message: '', scope_path: PROJECT });
  });

  it('drops a topic that cites a document it was not sent, and keeps the rest', async () => {
    const t = seeded();
    t.doc(1);
    const topics = [
      { title: 'Made up', angle: 'x', document_ids: ['d1', 'd9'] },
      { title: 'Real', angle: 'x', document_ids: ['d1'] },
    ];
    await run(t, fakeModel(() => JSON.stringify({ topics })));
    expect(t.of('topic').map((r) => r.data.title)).toEqual(['Real']);
    expect(runRecord(t)?.last_status).toBe('done');
  });

  it('does not stamp the uncited documents of an answer that was only partly usable', async () => {
    const t = seeded();
    t.doc(1);
    t.doc(2);
    t.doc(3);
    const topics = [
      { title: 'Real', angle: 'x', document_ids: ['d1'] },
      { title: 'Broken', angle: 'x', document_ids: ['d2', 'd9'] },
    ];
    await run(t, fakeModel(() => JSON.stringify({ topics })));
    expect(statusOf(t)).toEqual(['cited', 'new', 'new']);
    expect(t.of('news_item').map((d) => Boolean(d.data.considered_at))).toEqual([true, false, false]);
    const model = fakeModel();
    await run(t, model);
    expect(model.generate.mock.calls[0][1]).toContain('Story 2');
    expect(model.generate.mock.calls[0][1]).toContain('Story 3');
  });

  it.each([['first'], ['last']])('says when the %s of several batches gave no topics', async (which) => {
    const t = seeded();
    for (let n = 1; n <= 31; n++) t.doc(n);
    let call = 0;
    const model = fakeModel(() => {
      const empty = ++call === (which === 'first' ? 1 : 2);
      return JSON.stringify({ topics: empty ? [] : [{ title: 'Real', angle: 'x', document_ids: ['d1'] }] });
    });
    await run(t, model);
    expect(t.of('topic')).toHaveLength(1);
    expect(runRecord(t)).toMatchObject({ last_status: 'partial', message: '' });
    expect(t.of('news_item').filter((d) => !d.data.considered_at)).toHaveLength(which === 'first' ? 30 : 1);
  });

  it.each([[[1, 2]], [['1', '2']], [['D1', ' d2 ']]])('reads document ids given as %j', async (ids) => {
    const t = seeded();
    t.doc(1);
    t.doc(2);
    await run(t, fakeModel(() => JSON.stringify({ topics: [{ title: 'Both', angle: 'x', document_ids: ids }] })));
    expect(t.of('topic')[0]?.data).toMatchObject({ source_1: 'https://feed.example/1', source_2: 'https://feed.example/2' });
  });

  it.each([
    ['cite nothing that was sent', [{ title: 'Made up', angle: 'x', document_ids: ['d9'] }]],
    ['have no title', [{ angle: 'x', document_ids: ['d1'] }]],
  ])('an answer whose topics all %s is a failed run that marks nothing', async (_why, topics) => {
    const t = seeded();
    t.doc(1);
    await run(t, fakeModel(() => JSON.stringify({ topics })));
    expect(runRecord(t)).toMatchObject({ last_status: 'failed', message: 'The writing model sent back something that could not be used.' });
    expect(statusOf(t)).toEqual(['new']);
    expect(t.of('news_item')[0].data.considered_at).toBeUndefined();
  });

  it('an answer with no topics marks nothing, says so, and is asked again next time', async () => {
    const t = seeded();
    t.doc(1);
    t.doc(2);
    await run(t, fakeModel(() => JSON.stringify({ topics: [] })));
    expect(runRecord(t)).toMatchObject({ last_status: 'empty', message: '' });
    expect(statusOf(t)).toEqual(['new', 'new']);
    expect(t.of('news_item').some((d) => d.data.considered_at)).toBe(false);
    const model = fakeModel();
    await run(t, model);
    expect(model.generate).toHaveBeenCalledTimes(1);
    expect(t.of('topic')).toHaveLength(1);
    expect(runRecord(t)?.last_status).toBe('done');
    // With nothing left to ask about, a further run is simply done.
    await run(t, model);
    expect(runRecord(t)?.last_status).toBe('done');
  });

  it('sends everything, thirty documents a call', async () => {
    const t = seeded();
    for (let n = 1; n <= 61; n++) t.doc(n);
    const model = fakeModel();
    await run(t, model);
    expect(model.generate).toHaveBeenCalledTimes(3);
    expect(statusOf(t).filter((s) => s === 'new')).toHaveLength(0);
  });

  it('running again adds nothing, calls nothing and keeps a person’s marks', async () => {
    const t = seeded();
    t.doc(1);
    t.doc(2, { status: 'acceptable' });
    const model = fakeModel();
    await run(t, model);
    t.of('topic')[0].data.status = 'rejected';
    await run(t, model);
    expect(model.generate).toHaveBeenCalledTimes(1);
    expect(t.of('topic').map((r) => r.data.status)).toEqual(['rejected']);
    expect(t.of('news_item')[1].data.status).toBe('acceptable');
  });

  it('5: a mark made during the run survives', async () => {
    const t = seeded();
    t.doc(1);
    const other = t.doc(2);
    await run(
      t,
      fakeModel(() => {
        other.data = { ...other.data, status: 'rejected' };
        other.version = 2;
        return JSON.stringify({ topics: [{ title: 'One', angle: 'x', document_ids: ['d1'] }] });
      }),
    );
    expect(statusOf(t)).toEqual(['cited', 'rejected']);
  });

  it('6: never writes to the project record', async () => {
    const t = seeded();
    t.doc(1);
    await run(t, fakeModel());
    expect(t.project.version).toBe(1);
  });
});

describe('failure and retry', () => {
  it('records a plain reason, changes no document, and retries on the next call', async () => {
    const t = seeded();
    t.doc(1);
    const broken: ModelPort = { generate: vi.fn().mockRejectedValue(new Error('401 Incorrect API key provided: sk-secret')) };
    await run(t, broken);
    expect(runRecord(t)).toMatchObject({ last_status: 'failed', message: 'The writing model did not answer.' });
    expect(statusOf(t)).toEqual(['new']);
    await run(t, fakeModel());
    expect(t.of('topic')).toHaveLength(1);
    expect(runRecord(t)).toMatchObject({ last_status: 'done', message: '' });
  });

  it('says so when the answer cannot be used', async () => {
    const t = seeded();
    t.doc(1);
    await run(t, fakeModel(() => 'Sure! Here are some topics.'));
    expect(runRecord(t)?.message).toBe('The writing model sent back something that could not be used.');
  });

  it('4: a failure part-way through writing does not duplicate on the next run', async () => {
    const t = seeded();
    t.doc(1);
    t.doc(2);
    const link = t.port.link;
    t.port.link = async () => {
      throw new TenantError(500);
    };
    const model = fakeModel();
    await run(t, model);
    expect(runRecord(t)?.last_status).toBe('failed');
    t.port.link = link;
    await run(t, model);
    const cited = t.of('topic').map((r) => r.data.source_1);
    expect(new Set(cited).size).toBe(cited.length);
    expect(statusOf(t)).toEqual(['cited', 'cited']);
  });

  it('a link that failed is made on a later run, once', async () => {
    const t = seeded();
    const one = t.doc(1);
    const two = t.doc(2);
    const link = t.port.link;
    let calls = 0;
    t.port.link = async (...args) => {
      if (++calls === 2) throw new TenantError(500);
      return link(...args);
    };
    const model = fakeModel(() => JSON.stringify({ topics: [{ title: 'Both', angle: 'x', document_ids: ['d1', 'd2'] }] }));
    await run(t, model);
    expect(t.links).toHaveLength(1);
    await run(t, model);
    await run(t, model);
    const [topic] = t.of('topic');
    expect(t.links).toEqual([['grounded_by', topic.id, one.id], ['grounded_by', topic.id, two.id]]);
    expect(model.generate).toHaveBeenCalledTimes(1);
  });

  it('8: an expired session ends the run as failed where it can still be written', async () => {
    const t = seeded();
    t.doc(1);
    const upsert = t.port.upsert;
    t.port.upsert = async (row) => {
      if (row.entity_type === 'topic') throw new TenantError(401);
      return upsert(row);
    };
    await run(t, fakeModel());
    expect(runRecord(t)?.message).toBe('Your sign-in ended before it finished. Add the source again.');
  });

  it('3: a second call while one runs does not start another, and what arrived meanwhile is picked up', async () => {
    const t = seeded();
    t.doc(1);
    let release!: () => void;
    const held = new Promise<void>((r) => (release = r));
    const inner = fakeModel();
    const model: ModelPort = {
      generate: vi.fn(async (system: string, user: string) => {
        await held;
        return inner.generate(system, user);
      }),
    };
    const deps = { tenant: t.port, model, now: NOW };
    const [a, b] = await Promise.all([prepareSuggestion(deps, PROJECT), prepareSuggestion(deps, PROJECT)]);
    expect([a.status, b.status].sort()).toEqual(['queued', 'started']);
    const first = a.status === 'started' ? a : (b as typeof a);
    const working = first.status === 'started' ? first.work() : Promise.resolve();
    await new Promise((r) => setTimeout(r, 5));
    // A second source saved mid-run: its documents arrive, then its call does.
    t.doc(2);
    expect((await prepareSuggestion(deps, PROJECT)).status).toBe('queued');
    release();
    await working;
    expect(t.of('topic').map((r) => r.data.source_1)).toEqual(['https://feed.example/1', 'https://feed.example/2']);
    // The lock is gone afterwards.
    expect(await run(t, model)).toBe('started');
  });

  it('3: a call that lands while the finishing run writes “done” still gets its documents considered', async () => {
    const t = seeded();
    t.doc(1);
    const deps = { tenant: t.port, model: fakeModel(), now: NOW };
    const upsert = t.port.upsert;
    let late: string | undefined;
    t.port.upsert = async (row) => {
      if (row.data.last_status === 'done' && !late) {
        t.doc(2);
        late = (await prepareSuggestion(deps, PROJECT)).status;
      }
      return upsert(row);
    };
    await run(t, deps.model);
    expect(late).toBe('queued');
    expect(t.of('topic').map((r) => r.data.source_1)).toEqual(['https://feed.example/1', 'https://feed.example/2']);
    expect(runRecord(t)?.last_status).toBe('done');
  });

  it('a retry that arrives during a failing run is carried out with its own sign-in', async () => {
    const t = seeded();
    t.doc(1);
    const expired = { ...t.port, upsert: t.port.upsert };
    const model = fakeModel();
    expired.upsert = async (row) => {
      if (row.entity_type === 'topic') {
        expect((await prepareSuggestion({ tenant: t.port, model, now: NOW }, PROJECT)).status).toBe('queued');
        throw new TenantError(401);
      }
      return t.port.upsert(row);
    };
    const prepared = await prepareSuggestion({ tenant: expired, model, now: NOW }, PROJECT);
    if (prepared.status === 'started') await prepared.work();
    expect(t.of('topic')).toHaveLength(1);
    expect(runRecord(t)?.last_status).toBe('done');
  });
});
