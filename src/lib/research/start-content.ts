/**
 * "Start content" on a topic (bd startsim-i4diy): reuse, do not rebuild.
 *
 * The draft is written by the existing writer relay (`/actions/generate-drafts`,
 * reached through `dispatchDraftForApproval`, which claims the run, builds the
 * story and reports refusals). The relay only accepts an approved topic, so a
 * topic that is not `ready` is approved first with the SAME decision the old
 * Approve button wrote (status + verdict from TOPIC_REVIEW_CONFIG). A topic that
 * already has a draft never reaches the writer: that draft is opened instead, so
 * a second click opens the same content. The one exception: where our own writer
 * is in use and every draft was rejected, a new one is written (startsim-ho9us).
 *
 * The writer is asynchronous (about two minutes live), so a started topic hands
 * back `href: null` and the caller waits for the draft with `waitForDraft`, then
 * opens it. The content item page is /content/:id.
 */
import { applyDecisionToData, resolveReviewConfig, reviewDecisions } from '@startsimpli/ui/collection';

import { readData } from '@/lib/board';
import { REJECTED } from '@/lib/content-status';
import type { EntityRecord, EntityTypeDef } from '@/lib/foundry-api';
import { GENERATE_POLL_MS, GENERATE_WINDOW_MS } from '@/lib/generate-poll';
import { TOPIC_REVIEW_CONFIG } from '@/lib/review-vocabulary';

export interface StartContentDeps {
  fetchDrafts: (topic: EntityRecord) => Promise<EntityRecord[]>;
  saveTopic: (id: EntityRecord['id'], data: Record<string, unknown>) => Promise<unknown>;
  dispatch: (topic: EntityRecord) => Promise<void>;
  /** Whether a writer run is still in flight for the topic after `dispatch` returned. */
  running: (topicId: EntityRecord['id']) => boolean;
  /** Whether the server writes again for a topic whose drafts were all rejected. */
  canRedraft?: () => Promise<boolean>;
}

export function contentHref(id: EntityRecord['id']): string {
  return `/content/${encodeURIComponent(String(id))}`;
}

async function realDeps(): Promise<StartContentDeps> {
  const [{ fetchTopicDrafts }, { updateEntity }, { dispatchDraftForApproval }, { isGenerateRunning }, { canRedraft }] = await Promise.all([
    import('@/lib/topic-drafts'),
    import('@/lib/foundry-api'),
    import('@/lib/approve-dispatch'),
    import('@/lib/generate-run'),
    import('@/lib/research/redraft'),
  ]);
  return {
    fetchDrafts: (t) => fetchTopicDrafts(t),
    saveTopic: (id, data) => updateEntity(id, { data }),
    dispatch: dispatchDraftForApproval,
    running: isGenerateRunning,
    canRedraft,
  };
}

/** The draft to open when a topic has several: the newest. */
export function newestDraft(drafts: EntityRecord[]): EntityRecord {
  return [...drafts].sort((a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')))[0];
}

export type StartResult =
  | { state: 'open'; href: string }
  /** `seen`: drafts that were there before, so waiting does not take one for the new one. */
  | { state: 'writing'; seen?: string[] }
  | { state: 'refused' };

export async function startContent(
  topic: EntityRecord,
  type: EntityTypeDef | null | undefined,
  deps?: StartContentDeps,
): Promise<StartResult> {
  const d = deps ?? (await realDeps());

  const existing = await d.fetchDrafts(topic);
  if (existing.length > 0) {
    const live = existing.filter((x) => readData(x.data, 'status') !== REJECTED);
    const redraft = live.length < existing.length && ((await d.canRedraft?.()) ?? false);
    const open = redraft ? live : existing;
    if (open.length > 0) return { state: 'open', href: contentHref(newestDraft(open).id) };
  }

  const cfg = resolveReviewConfig(type, TOPIC_REVIEW_CONFIG);
  const approve = reviewDecisions(cfg).find((x) => x.key === 'approve');
  const ready = String(readData(topic.data, cfg.statusName) ?? '') === approve?.status;
  let toDispatch = topic;
  if (!ready && approve) {
    const data = applyDecisionToData(topic.data, approve, cfg, (type?.attributes ?? []).map((a) => a.name));
    await d.saveTopic(topic.id, data);
    toDispatch = { ...topic, data };
  }
  await d.dispatch(toDispatch);
  // `dispatch` reports its own refusals and ends the run when it did not start.
  if (!d.running(topic.id)) return { state: 'refused' };
  return existing.length ? { state: 'writing', seen: existing.map((x) => String(x.id)) } : { state: 'writing' };
}

/** Wait for the writer's draft to land; null when the window passes with nothing. */
export async function waitForDraft(
  topic: EntityRecord,
  fetchDrafts: StartContentDeps['fetchDrafts'],
  opts: { intervalMs?: number; windowMs?: number; sleep?: (ms: number) => Promise<void>; now?: () => number; seen?: string[]; gaveUp?: () => Promise<boolean> } = {},
): Promise<EntityRecord | null> {
  const { intervalMs = GENERATE_POLL_MS / 2, windowMs = GENERATE_WINDOW_MS, now = Date.now } = opts;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const until = now() + windowMs;
  for (;;) {
    let drafts: EntityRecord[] = [];
    try {
      drafts = (await fetchDrafts(topic)).filter((x) => !opts.seen?.includes(String(x.id)));
    } catch {
      // A failed poll is not a verdict; the window decides.
    }
    if (drafts.length > 0) return newestDraft(drafts);
    if (now() >= until || (await opts.gaveUp?.().catch(() => false))) return null;
    await sleep(intervalMs);
  }
}
