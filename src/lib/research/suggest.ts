/**
 * Topic suggestion as the app sees it (startsim-nbold): asking for it, and what
 * Research > Topics says about the last run of each project.
 */
import { getRegisteredToken } from '@/infrastructure/auth';
import { formatBearer } from '@/lib/bearer';
import { readData } from '@/lib/board';
import type { EntityRecord } from '@/lib/foundry-api';
import type { ProjectChoice } from '@/lib/project-scope';

export const RUN_TYPE = 'suggestion_run';
/** A running pass writes a heartbeat before every model call; silence this long means it died. */
const QUIET_MS = 5 * 60_000;

export async function requestSuggestions(project: string): Promise<void> {
  const res = await fetch('/actions/suggest-topics', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: formatBearer(await getRegisteredToken()) },
    body: JSON.stringify({ project }),
  });
  if (!res.ok) throw new Error(`Could not start suggesting topics (${res.status}).`);
}

const field = (r: EntityRecord, name: string) => String(readData(r.data, name) ?? '');
const ageOf = (r: EntityRecord, now: number) => now - Date.parse(field(r, 'heartbeat_at'));

export const isRunning = (r: EntityRecord, now = Date.now()) => field(r, 'last_status') === 'running' && ageOf(r, now) < QUIET_MS;

export interface RunLine {
  path: string;
  failed: boolean;
  text: string;
}

/**
 * One line per project that has something to say. `active` is the switcher's
 * path (a project, a client, or null for All); with anything but one project
 * selected the line names the project.
 */
export function runLines(runs: EntityRecord[], projects: ProjectChoice[], active: string | null, now = Date.now()): RunLine[] {
  const one = projects.some((p) => p.path === active);
  return runs.flatMap((run) => {
    const path = field(run, 'scope_path');
    const project = projects.find((p) => p.path === path);
    if (!project || (active && path !== active && !path.startsWith(`${active}/`))) return [];
    const status = field(run, 'last_status');
    const failed = status === 'failed' || (status === 'running' && !isRunning(run, now));
    if (!failed && !['running', 'empty', 'partial'].includes(status)) return [];
    const reason = status === 'failed' ? field(run, 'message') : 'it stopped part-way. Add the source again.';
    const said = failed
      ? `Topics could not be suggested: ${reason}`
      : status === 'empty'
        ? 'No topics found. Add the source again to try once more.'
        : status === 'partial'
          ? 'Some documents gave no topics. Add the source again to retry.'
          : 'Suggesting topics…';
    return [{ path, failed, text: one ? said : `${project.label}: ${said}` }];
  });
}
