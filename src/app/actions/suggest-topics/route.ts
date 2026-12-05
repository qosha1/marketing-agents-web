/**
 * Suggest topics for one project from its documents (startsim-nbold). Runs with
 * the caller's own bearer; 202 and carries on after the answer, as Translate
 * does. The model and the gate are read here, never from the request.
 * (/actions/*, not /api/*: nginx sends /api/* to Django.)
 */
import { NextResponse } from 'next/server';

import { contentModel } from '@/lib/suggest/model';
import { prepareSuggestion, type Prepared } from '@/lib/suggest/run';
import { TenantError, tenantAs } from '@/lib/suggest/tenant';

export const dynamic = 'force-dynamic';

const HTTP: Record<Prepared['status'], number> = { off: 200, not_found: 404, forbidden: 403, queued: 202, started: 202 };

export async function POST(request: Request) {
  const auth = request.headers.get('authorization');
  if (!auth) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { project?: unknown } | null;
  const project = typeof body?.project === 'string' ? body.project.trim() : '';
  if (!project) return NextResponse.json({ error: 'Missing project.' }, { status: 400 });

  let prepared: Prepared;
  try {
    prepared = await prepareSuggestion({ tenant: tenantAs(auth), model: contentModel() }, project);
  } catch (error) {
    const status = error instanceof TenantError && error.status === 401 ? 401 : 502;
    return NextResponse.json({ error: 'Could not start suggesting topics.' }, { status });
  }
  if (prepared.status === 'started') void prepared.work();
  return NextResponse.json({ status: prepared.status }, { status: HTTP[prepared.status] });
}
