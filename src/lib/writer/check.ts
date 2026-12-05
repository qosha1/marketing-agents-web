/** The second look at a draft, against the same input, before anything is stored. Pure. */
import { UnusableAnswer } from '@/lib/suggest/prompt';

import { copiedRuns, misquotes } from './copied';
import { firstSentence, SYSTEM_PROMPT, type WrittenDraft } from './prompt';

export const CHECK_PROMPT = [
  'You check a draft against the input it was written from. You do not rewrite it: you list only what is wrong.',
  'The draft was written under these rules:',
  SYSTEM_PROMPT,
  'Go through the title, blog and LinkedIn post one sentence at a time. For each, find the words in the sources or the note that support it.',
  'Check who each statement is given to: what the source says in its own voice is not something a party it mentions said.',
  'Check what each number and group refers to: the people asked are not the people who answered a certain way.',
  'Check that no hedge, limit or condition on a fact was dropped, in the short post too.',
  'Rewording often shifts meaning, so look for it: no cause ("led to", "resulted in") where the source only gives what happened; "ask" is not "require", "before" is not "on or before"; a thing keeps the name the source gives it and gains no purpose; "those dates" and "this figure" point at the same thing as in the source; a detail said by or about one group is not moved to another.',
  'Check the verbs: what someone said, reported or proposed was not found, shown or decided.',
  'Remove any sentence about the input or about what a source leaves unsaid unless the source says that itself. Fix doubled words, and do not tack the same attribution on sentence after sentence.',
  'Then take the LinkedIn post again: for every figure or finding they keep, look for any caveat in the sources that limits it, and either add that caveat or remove the figure or finding.',
  'A blog that never states the sources\' main finding is wrong: mend its first sentence to state it, with what limits it.',
  'Where NOT A QUOTE lists a phrase, that is wrong too.',
  'Sentences that pass are not listed, however close or far they are from the source\'s wording.',
  'Answer with JSON only: {"fixes":[{"from":string,"to":string}]}. "from" is copied letter for letter from the draft. "to" replaces it, in your own words and not the source\'s sentence, or is empty to remove it. Nothing wrong means {"fixes":[]}.',
].join('\n');

export const REWORD_PROMPT = [
  'You are given a draft that repeats its sources\' wording. Reword it, keeping to these rules:',
  SYSTEM_PROMPT,
  'COPIED lists the phrases to get rid of. Rebuild every sentence that holds one: lead with a different part of it, merge or split sentences, change the order of the points. Swapping a word or two is not enough.',
  'A sentence that cannot be said another way without changing its meaning may be quoted exactly, as the article\'s words.',
  'Keep every fact, number, date, condition, hedge and attribution exactly as strong as it was. Add nothing.',
  'Before answering, hold each rebuilt sentence against the sources: the same people, the same figures, the same certainty.',
  'Answer with the whole draft in the same JSON shape.',
].join('\n');

export const REPHRASE_PROMPT = [
  'Some sentences of a draft still use their sources\' wording. Say each one again, keeping to these rules:',
  SYSTEM_PROMPT,
  'SENTENCES lists them. Give each a different construction: start somewhere else, split it or turn it round. Keep every fact, number, date, hedge and attribution exactly as strong. Add nothing.',
  'Answer with JSON only: {"fixes":[{"from":string,"to":string}]}, where "from" is the listed sentence letter for letter.',
].join('\n');

export const rephrasePrompt = (input: string, listed: string[]): string =>
  `${input}\nSENTENCES (JSON data): ${JSON.stringify(listed)}`;

export const copiedFrom = (draft: WrittenDraft, sources: string[]): string[] =>
  [draft.title, draft.blog, draft.linkedin].flatMap((part) => copiedRuns(part, sources));

export function checkPrompt(input: string, draft: WrittenDraft, sources: string[]): string {
  const { title, blog, linkedin, tags } = draft;
  const parts = [title, blog, linkedin];
  const listed = (label: string, found: string[]) => (found.length ? [`${label} (JSON data): ${JSON.stringify(found)}`] : []);
  return [
    input,
    `DRAFT TO CHECK (JSON data): ${JSON.stringify({ title, blog, linkedin, tags })}`,
    ...listed('COPIED', copiedFrom(draft, sources)),
    ...listed('NOT A QUOTE', parts.flatMap((part) => misquotes(part, sources))),
  ].join('\n');
}

/**
 * The check's fixes, applied here so that what passed keeps its wording. A fix
 * that matches nothing means a claim was flagged and cannot be mended: unusable.
 */
export function applyFixes(draft: WrittenDraft, answer: string, { mayMiss = false } = {}): WrittenDraft {
  let fixes: unknown;
  try {
    fixes = (JSON.parse(answer) as { fixes?: unknown } | null)?.fixes;
  } catch {
    throw new UnusableAnswer();
  }
  if (!Array.isArray(fixes)) throw new UnusableAnswer();
  const parts = { title: draft.title, blog: draft.blog, linkedin: draft.linkedin };
  const names = ['title', 'blog', 'linkedin'] as const;
  for (const fix of fixes as { from?: unknown; to?: unknown }[]) {
    const { from, to } = fix ?? {};
    if (typeof from !== 'string' || !from || typeof to !== 'string') throw new UnusableAnswer();
    const holding = names.filter((name) => parts[name].includes(from));
    // Already mended by an earlier fix of the same words is no failure.
    // A rewording that misses only leaves wording to be quoted; a flagged claim may not be missed.
    if (!holding.length && !mayMiss && !names.some((name) => to && parts[name].includes(to))) throw new UnusableAnswer();
    for (const name of holding) parts[name] = parts[name].split(from).join(to).replace(/ {2,}/g, ' ').trim();
  }
  if (!parts.title || !parts.blog || !parts.linkedin) throw new UnusableAnswer();
  return { ...draft, ...parts, metaDescription: firstSentence(parts.blog) };
}
