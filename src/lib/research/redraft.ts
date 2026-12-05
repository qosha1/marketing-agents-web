/** Ask the server whether a rejected topic can be written again here (startsim-ho9us). */
import { formatBearer } from '@/lib/bearer';
import { getRegisteredToken } from '@/infrastructure/auth';

/** "No" when it cannot be asked: the app then behaves as it did before. */
export async function canRedraft(): Promise<boolean> {
  try {
    const res = await fetch('/actions/generate-drafts', {
      headers: { authorization: formatBearer(await getRegisteredToken()) },
    });
    return res.ok && ((await res.json()) as { redraft?: unknown }).redraft === true;
  } catch {
    return false;
  }
}
