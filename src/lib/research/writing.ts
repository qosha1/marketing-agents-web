/** What a topic page says about our writer's last run (startsim-ho9us). */
import { readData } from '@/lib/board';
import { listEntities, type EntityRecord } from '@/lib/foundry-api';

export const WRITING_RUN_TYPE = 'writing_run';
/** The run writes a heartbeat before the model call, which gives up after two minutes. */
const QUIET_MS = 5 * 60_000;

export const WRITING_TEXT = 'Writing the draft from these documents. It opens here when it is ready (about 2 minutes).';

export async function latestRun(topicId: string): Promise<EntityRecord | null> {
  const found = await listEntities(WRITING_RUN_TYPE, 1, { 'attr.topic_ref': topicId });
  return found.results.find((r) => String(readData(r.data, 'topic_ref')) === topicId) ?? null;
}

export function writingLine(run: EntityRecord | null | undefined, now = Date.now()): { failed: boolean; text: string } | null {
  if (!run) return null;
  const field = (name: string) => String(readData(run.data, name) ?? '');
  const status = field('last_status');
  if (status === 'running' && now - Date.parse(field('heartbeat_at')) < QUIET_MS) return { failed: false, text: WRITING_TEXT };
  if (status !== 'running' && status !== 'failed') return null;
  const reason = status === 'failed' ? field('message') : 'it stopped part-way.';
  return { failed: true, text: `The draft could not be written: ${reason} Press Start content to try again.` };
}
