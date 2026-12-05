/**
 * Which writer drafts a topic (startsim-ho9us), decided on the server.
 *
 * A configured webhook address wins. A tenant that keeps documents per project
 * gets our own writer or a refusal, never the built-in address. Only a
 * shared-corpus production deployment falls back to that address, as before.
 * Anything that cannot be established is a refusal.
 *
 * `LIVE_WRITER_URL` is a live customer's writer: it takes unauthenticated posts
 * and writes into their tenant. A development server with the setting unset once
 * reached it (2026-10-06), so only a production build may fall back to it.
 */
import type { ModelPort } from '@/lib/suggest/model';
import { keepsDocumentsPerProject, type TypeDef } from '@/lib/suggest/tenant';

export const LIVE_WRITER_URL = 'https://debugg.app.n8n.cloud/webhook/ogmc-generate-drafts-7h3k9x2q';

export type WriterChoice =
  | { kind: 'relay'; url: string }
  | { kind: 'own'; model: ModelPort }
  | { kind: 'refuse'; status: 401 | 502 | 503; error: string };

const NONE: WriterChoice = { kind: 'refuse', status: 503, error: 'No writer is configured for this environment.' };

export async function chooseWriter(input: {
  webhook: string | undefined;
  production: boolean;
  model: ModelPort | null;
  auth: string | null;
  types: () => Promise<TypeDef[]>;
}): Promise<WriterChoice> {
  const configured = input.webhook?.trim();
  if (configured) return { kind: 'relay', url: configured };
  // Nothing could come of reading the tenant: no model, and no address to fall back to.
  if (!input.model && !input.production) return NONE;
  if (!input.auth) return { kind: 'refuse', status: 401, error: 'Not signed in.' };

  const types = await input.types().catch(() => []);
  if (!types.some((t) => t.key === 'topic')) {
    return { kind: 'refuse', status: 502, error: 'Could not tell which writer to use. Try again.' };
  }
  if (keepsDocumentsPerProject(types)) return input.model ? { kind: 'own', model: input.model } : NONE;
  return input.production ? { kind: 'relay', url: LIVE_WRITER_URL } : NONE;
}
