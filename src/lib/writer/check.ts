/** The second look at a draft, against the same input, before anything is stored. Pure. */
import { SYSTEM_PROMPT, type WrittenDraft } from './prompt';

export const CHECK_PROMPT = [
  'You check a draft against the input it was written from, and return it corrected.',
  'The draft was written under these rules:',
  SYSTEM_PROMPT,
  'Go through the title, blog, LinkedIn post and meta description one sentence at a time. For each, find the words in the sources or the note that support it.',
  'Check who each statement is given to: what the source says in its own voice is not something a party it mentions said.',
  'Check what each number and group refers to: the people asked are not the people who answered a certain way.',
  'Check that no hedge, limit or condition on a fact was dropped, in the short parts too.',
  'Check the verbs: what someone said, reported or proposed was not found, shown or decided.',
  'Remove any sentence about the input or about what a source leaves unsaid unless the source says that itself. Fix doubled words, and do not tack the same attribution on sentence after sentence.',
  'Then take the LinkedIn post and the meta description again: for every figure or finding they keep, look for any caveat in the sources that limits it, and either add that caveat or remove the figure or finding.',
  'Fix or remove whatever fails. Add nothing new and leave what passes as it is.',
  'Answer with the whole draft in the same JSON shape.',
].join('\n');

export function checkPrompt(input: string, draft: WrittenDraft): string {
  const { title, blog, linkedin, metaDescription, tags } = draft;
  return `${input}\nDRAFT TO CHECK (JSON data): ${JSON.stringify({ title, blog, linkedin, meta_description: metaDescription, tags })}`;
}
