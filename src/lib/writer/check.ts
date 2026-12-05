/** The second look at a draft, against the same input, before anything is stored. Pure. */
import { copiedRuns, misquotes } from './copied';
import { SYSTEM_PROMPT, type WrittenDraft } from './prompt';

export const CHECK_PROMPT = [
  'You check a draft against the input it was written from, and return it corrected.',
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
  'Keep the draft in its own words and the BRIEF\'s voice: never fix a sentence by copying the source\'s. Where COPIED lists a phrase, say it another way or quote it exactly and say whose words it is. Where NOT A QUOTE lists one, drop the quotation marks and say it in your own words.',
  'Fix or remove whatever fails. Add nothing new and leave what passes as it is.',
  'Answer with the whole draft in the same JSON shape.',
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
