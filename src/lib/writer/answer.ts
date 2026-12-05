/** Start our writer for a gated topic and say how that went (startsim-ho9us). */
import { NextResponse } from 'next/server';

import type { ModelPort } from '@/lib/suggest/model';
import { tenantAs } from '@/lib/suggest/tenant';

import { prepareDraft, type DraftRequest, type PreparedDraft } from './run';

const REFUSED = {
  forbidden: [403, 'You cannot write drafts here.'],
  not_found: [404, 'This topic has no project to write for.'],
  no_sources: [422, 'This topic has no collected source to write from.'],
} as const;

export async function writeOurselves(model: ModelPort, auth: string, request: DraftRequest) {
  let prepared: PreparedDraft;
  try {
    prepared = await prepareDraft({ tenant: tenantAs(auth), model }, request);
  } catch (error) {
    console.error('[generate-drafts] could not start writing', { topic: request.topicId, kind: (error as Error).constructor.name });
    return NextResponse.json({ error: 'Could not start writing the draft.' }, { status: 502 });
  }
  if (prepared.status === 'started') {
    void prepared.work();
    return NextResponse.json({ ok: true, deduped: false }, { status: 202 });
  }
  if (prepared.status === 'queued') return NextResponse.json({ ok: true, deduped: true }, { status: 202 });
  const [status, error] = REFUSED[prepared.status];
  return NextResponse.json({ error }, { status });
}
