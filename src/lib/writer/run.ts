/**
 * Write one draft for an approved topic (startsim-ho9us).
 *
 * `prepareDraft` does every check a caller must be refused by, before any model
 * call; `work()` then does the slow part and records how it ended. The approval
 * gate is the route's, not this module's. Nothing partial is ever stored, and
 * the topic's status is not touched, so a failed run can simply be pressed again.
 */
import type { ModelPort } from '@/lib/suggest/model';
import { UnusableAnswer } from '@/lib/suggest/prompt';
import { TenantError, type Row, type TenantPort } from '@/lib/suggest/tenant';

import { applyFixes, applyRewrites, CHECK_PROMPT, checkPrompt, copiedFrom, REPHRASE_PROMPT, rephrasePrompt } from './check';
import { NOTES_PROMPT, readNotes } from './notes';
import { draftSources, readDraft, sourceTexts, SYSTEM_PROMPT, userPrompt, type WrittenDraft } from './prompt';

const REPHRASES = 3;

export const RUN_TYPE = 'writing_run';
const SOURCE_KEYS = ['source_1', 'source_2', 'source_3'];

export interface DraftRequest {
  topicId: string;
  trigger: string;
  triggeredBy?: string;
  /** From the stored rejected draft, never from the browser's request. */
  redraft?: { draftId: string; note: string; rejected: string };
}

export type PreparedDraft =
  | { status: 'not_found' | 'forbidden' | 'no_sources' | 'queued' }
  | { status: 'started'; work: () => Promise<void> };

/** One run per topic at a time in this process; a restart forgets, so nothing stays blocked. */
const running = new Set<string>();

class ModelFailed extends Error {}

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

function reasonFor(error: unknown): string {
  if (error instanceof ModelFailed) return 'The writing model did not answer.';
  if (error instanceof UnusableAnswer) return 'The writing model sent back something that could not be used.';
  if (error instanceof TenantError && error.status === 401) return 'Your sign-in ended before it finished. Try again.';
  return 'The draft could not be saved.';
}

export async function prepareDraft(
  deps: { tenant: TenantPort; model: ModelPort; now?: () => Date },
  request: DraftRequest,
): Promise<PreparedDraft> {
  const { tenant, model } = deps;
  const now = deps.now ?? (() => new Date());

  const topic = await tenant.get(request.topicId);
  const path = text(topic.data.scope_path);
  const [project] = path ? await tenant.list('scope', { 'attr.path': path }) : [];
  if (!project) return { status: 'not_found' };

  const cited = SOURCE_KEYS.map((key) => text(topic.data[key])).filter(Boolean);
  const stored = cited.length ? await tenant.list('news_item', { 'attr.scope_path': path }) : [];
  const documents = cited.flatMap((url) => stored.find((d) => d.data.url === url) ?? []);
  if (!documents.length) return { status: 'no_sources' };

  const record = (status: 'running' | 'done' | 'failed', message = '') =>
    tenant.upsert({
      entity_type: RUN_TYPE,
      external_id: `write|${topic.id}`,
      name: 'Draft writing',
      data: { scope_path: path, topic_ref: topic.id, last_status: status, message, heartbeat_at: now().toISOString() },
    });

  if (running.has(topic.id)) return { status: 'queued' };
  running.add(topic.id);
  try {
    // The first write is the caller's own: someone who may not write stops here.
    await record('running');
  } catch (error) {
    running.delete(topic.id);
    if (error instanceof TenantError && (error.status === 401 || error.status === 403)) return { status: 'forbidden' };
    throw error;
  }

  const work = async () => {
    try {
      const read: Row[] = [];
      for (const document of documents) {
        read.push(await withText(tenant, document));
        await record('running');
      }
      const ask = async (step: 'notes' | 'write' | 'rephrase' | 'check', system: string, user: string) => {
        const answer = await model.generate(system, user, { effort: 'medium' }).catch(() => {
          throw new ModelFailed();
        });
        console.info('[write-draft] model call', {
          topic: topic.id,
          step,
          documents: read.length,
          promptTokens: answer.promptTokens,
          completionTokens: answer.completionTokens,
        });
        return answer.content;
      };
      const input = userPrompt(project, topic, read, request.redraft);
      const sources = sourceTexts(read);
      const notes = readNotes(await ask('notes', NOTES_PROMPT, input));
      await record('running');
      const fromNotes = userPrompt(project, topic, read, request.redraft, notes);
      let draft = readDraft(await ask('write', SYSTEM_PROMPT, fromNotes));
      // Copies are rewritten against the sentence copied; each pass leaves fewer.
      const rephrase = async () => {
        for (let tries = 0; tries < REPHRASES; tries += 1) {
          const copies = copiedFrom(draft, sources);
          if (!copies.length) return;
          await record('running');
          draft = applyRewrites(draft, copies, await ask('rephrase', REPHRASE_PROMPT, rephrasePrompt(draft, copies)));
        }
      };
      await rephrase();
      // Against the sources themselves; it only mends.
      const check = async () => {
        await record('running');
        return applyFixes(draft, await ask('check', CHECK_PROMPT, checkPrompt(input, draft, sources)));
      };
      // Asked once more when its fixes cannot be applied: a flagged claim is never stored.
      draft = await check().catch((error: unknown) => {
        if (error instanceof UnusableAnswer) return check();
        throw error;
      });
      await rephrase(); // a fix may have brought a source's wording back
      // A source's sentence is never stored as the draft's own.
      if (copiedFrom(draft, sources).length > 0) throw new UnusableAnswer();
      await store(tenant, topic, path, request, draft, read);
      await record('done');
    } catch (error) {
      console.error('[write-draft] failed', { topic: topic.id, kind: (error as Error).constructor.name });
      // If this write fails too, the record's old heartbeat is what says it died.
      await record('failed', reasonFor(error)).catch(() => undefined);
    } finally {
      running.delete(topic.id);
    }
  };
  return { status: 'started', work };
}

/** The document with its whole text where that can be had, else as stored. */
async function withText(tenant: TenantPort, document: Row): Promise<Row> {
  if (text(document.data.content)) return document;
  // Any failure to read means writing from the summary, which the draft's sources say.
  const article = await tenant.readArticle(document.id).catch((error: unknown) => {
    console.warn('[write-draft] could not read a document', { document: document.id, status: (error as TenantError).status });
    return null;
  });
  if (!article?.readable) return document;
  return { ...document, data: { ...document.data, content: article.content, content_cut: article.cut } };
}

async function store(
  tenant: TenantPort,
  topic: Row,
  path: string,
  request: DraftRequest,
  written: WrittenDraft,
  documents: Row[],
): Promise<void> {
  const after = request.redraft?.draftId;
  const draft = await tenant.upsert({
    entity_type: 'draft',
    external_id: after ? `${topic.id}|draft|after|${after}` : `${topic.id}|draft`,
    name: written.title,
    data: {
      status: 'ready_for_review',
      lang: 'en',
      content_type: text(topic.data.content_type) || 'general',
      candidate_index: 1,
      chosen: false,
      story_title: written.title,
      blog: written.blog,
      linkedin: written.linkedin,
      seo: { title: written.title, meta_description: written.metaDescription, tags: written.tags },
      sources: draftSources(documents),
      topic_ref: topic.id,
      scope_path: path,
      _trigger: request.trigger,
      ...(request.triggeredBy ? { _triggered_by: request.triggeredBy } : {}),
      ...(after ? { revised_from: after } : {}),
    },
  });
  if (!(await tenant.targets('written_for', draft.id)).includes(topic.id)) {
    await tenant.link('written_for', draft.id, topic.id);
  }
}
