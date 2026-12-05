/**
 * Turn a project's collected documents into suggested topics (startsim-nbold).
 *
 * `prepareSuggestion` does every check a caller must be refused by, before any
 * model call; `work()` then does the slow part. Neither needs a web request, so
 * a scheduled run can call the same two.
 *
 * Safe to repeat: documents a topic already cites are never sent again, a
 * document is stamped `considered_at` once its batch has stored topics (a batch
 * that gave none is asked about again), and topics are only ever created. A person's mark on a document is never overwritten.
 */
import { createHash } from 'node:crypto';

import type { ModelPort } from './model';
import { SYSTEM_PROMPT, UnusableAnswer, readProposals, userPrompt, type Proposal } from './prompt';
import { TenantError, type Row, type TenantPort } from './tenant';

export const RUN_TYPE = 'suggestion_run';
const BATCH = 30;
const SOURCE_KEYS = ['source_1', 'source_2', 'source_3'];

export interface Deps {
  tenant: TenantPort;
  model: ModelPort | null;
  now?: () => Date;
}

export type Prepared =
  | { status: 'off' | 'not_found' | 'forbidden' | 'queued' }
  | { status: 'started'; work: () => Promise<void> };

/** How a finished pass went: `partial` and `empty` leave documents to be asked about again. */
type Outcome = 'done' | 'partial' | 'empty';

/**
 * One run per project at a time in this process. A call meanwhile leaves its
 * tenant here, and gets a pass of its own, with its own sign-in, afterwards.
 */
const running = new Map<string, { next: TenantPort | null }>();

class ModelFailed extends Error {}

const urlOf = (row: Row) => String(row.data.url ?? '');

function reasonFor(error: unknown): string {
  if (error instanceof ModelFailed) return 'The writing model did not answer.';
  if (error instanceof UnusableAnswer) return 'The writing model sent back something that could not be used.';
  if (error instanceof TenantError && error.status === 401) return 'Your sign-in ended before it finished. Add the source again.';
  return 'The topics could not be saved.';
}

export async function prepareSuggestion(deps: Deps, projectPath: string): Promise<Prepared> {
  const { tenant, model } = deps;
  if (!model) return { status: 'off' };
  const now = deps.now ?? (() => new Date());

  const types = await tenant.types();
  const perProject = types.find((t) => t.key === 'news_item')?.config?.scope?.path_attribute;
  if (!perProject || !types.some((t) => t.key === RUN_TYPE)) return { status: 'off' };

  const [project] = await tenant.list('scope', { 'attr.path': projectPath });
  if (!project || project.data.kind !== 'project') return { status: 'not_found' };
  if (project.permissions && project.permissions.can_edit === false) return { status: 'forbidden' };

  const record = (as: TenantPort, status: 'running' | 'failed' | Outcome, message = '') =>
    as.upsert({
      entity_type: RUN_TYPE,
      external_id: `suggest|${project.id}`,
      name: 'Topic suggestions',
      data: { scope_path: projectPath, last_status: status, message, heartbeat_at: now().toISOString() },
    });

  const busy = running.get(project.id);
  if (busy) {
    busy.next = tenant;
    return { status: 'queued' };
  }
  const lock: { next: TenantPort | null } = { next: null };
  running.set(project.id, lock);
  try {
    // The first write is the caller's own: someone who may not write stops here.
    await record(tenant, 'running');
  } catch (error) {
    running.delete(project.id);
    if (error instanceof TenantError && (error.status === 401 || error.status === 403)) return { status: 'forbidden' };
    throw error;
  }

  const work = async () => {
    try {
      // `lock.next` is read after the last write, with nothing awaited before the lock goes.
      for (let caller: TenantPort | null = tenant; caller; caller = lock.next) {
        const as = caller;
        lock.next = null;
        try {
          if (as !== tenant) await record(as, 'running');
          const outcome = await pass(as, model, project, projectPath, now, () => record(as, 'running'));
          if (!lock.next) await record(as, outcome);
        } catch (error) {
          console.error('[suggest-topics] failed', { project: project.id, kind: (error as Error).constructor.name });
          // If this write fails too, the record's old heartbeat is what says it died.
          await record(as, 'failed', reasonFor(error)).catch(() => undefined);
        }
      }
    } finally {
      running.delete(project.id);
    }
  };
  return { status: 'started', work };
}

async function pass(
  tenant: TenantPort,
  model: ModelPort,
  project: Row,
  projectPath: string,
  now: () => Date,
  heartbeat: () => Promise<unknown>,
): Promise<Outcome> {
  const here = { 'attr.scope_path': projectPath };
  const topics = await tenant.list('topic', here);
  const cited = new Set(topics.flatMap((t) => SOURCE_KEYS.map((k) => String(t.data[k] ?? ''))).filter(Boolean));
  const titles = topics.map((t) => String(t.data.title ?? t.name));
  const documents = await tenant.list('news_item', { ...here, 'attr.status__in': 'new,acceptable' });

  // Left over from a run that stopped part-way: already in a topic, perhaps not linked, not yet marked.
  const unfinished = documents.filter((d) => cited.has(urlOf(d)) && !d.data.considered_at);
  await relink(tenant, topics, unfinished);
  for (const doc of unfinished) await settle(tenant, doc, true, now);

  const fresh = documents.filter((d) => !cited.has(urlOf(d)) && !d.data.considered_at && urlOf(d));
  let kept = 0;
  let withoutTopics = 0;
  for (let start = 0; start < fresh.length; start += BATCH) {
    const batch = fresh.slice(start, start + BATCH);
    await heartbeat();
    const answer = await model.generate(SYSTEM_PROMPT, userPrompt(project, batch, titles)).catch(() => {
      throw new ModelFailed();
    });
    const spent = { project: project.id, documents: batch.length, promptTokens: answer.promptTokens, completionTokens: answer.completionTokens };
    console.info('[suggest-topics] model call', spent);
    const { proposals, dropped } = readProposals(answer.content, batch);
    console.info('[suggest-topics] topics kept', { project: project.id, kept: proposals.length, dropped });
    // No topics: mark nothing, so adding a source again asks about these once more.
    if (!proposals.length) {
      withoutTopics++;
      continue;
    }
    kept += proposals.length;
    const used = new Set<string>();
    for (const proposal of proposals) {
      await store(tenant, project, projectPath, proposal);
      titles.push(proposal.title);
      proposal.documents.forEach((d) => used.add(d.id));
    }
    // A dropped topic may have been about any uncited document, so those are not marked.
    for (const doc of batch) if (used.has(doc.id) || !dropped) await settle(tenant, doc, used.has(doc.id), now);
  }
  if (!withoutTopics) return 'done';
  return kept ? 'partial' : 'empty';
}

async function store(tenant: TenantPort, project: Row, projectPath: string, proposal: Proposal): Promise<void> {
  const urls = proposal.documents.map(urlOf);
  const key = createHash('sha256').update([...urls].sort().join('\n')).digest('hex');
  const topic = await tenant.upsert({
    entity_type: 'topic',
    external_id: `${project.id}|topic|${key}`,
    name: proposal.title,
    data: {
      title: proposal.title,
      angle: proposal.angle,
      status: 'suggested',
      content_type: 'general',
      scope_path: projectPath,
      ...Object.fromEntries(urls.map((url, i) => [SOURCE_KEYS[i], url])),
    },
  });
  for (const doc of proposal.documents) await tenant.link('grounded_by', topic.id, doc.id);
}

/** Make the `grounded_by` links a stopped run did not get to. */
async function relink(tenant: TenantPort, topics: Row[], documents: Row[]): Promise<void> {
  for (const topic of topics) {
    const cites = new Set(SOURCE_KEYS.map((k) => String(topic.data[k] ?? '')));
    const due = documents.filter((d) => cites.has(urlOf(d)));
    if (!due.length) continue;
    const have = new Set(await tenant.targets('grounded_by', topic.id));
    for (const doc of due) if (!have.has(doc.id)) await tenant.link('grounded_by', topic.id, doc.id);
  }
}

/**
 * Stamp a document as considered. Its status moves only if it is still what we
 * read; the write is conditional, so a mark made in between is read again.
 */
async function settle(tenant: TenantPort, read: Row, used: boolean, now: () => Date): Promise<void> {
  for (let attempt = 0; ; attempt++) {
    const current = await tenant.get(read.id);
    const unchanged = current.data.status === read.data.status;
    const status = !unchanged ? current.data.status : used ? 'cited' : current.data.status === 'new' ? 'surfaced' : current.data.status;
    try {
      await tenant.patch(read.id, { ...current.data, status, considered_at: now().toISOString() }, current.version);
      return;
    } catch (error) {
      if (!(error instanceof TenantError && (error.status === 412 || error.status === 409)) || attempt >= 2) throw error;
    }
  }
}
