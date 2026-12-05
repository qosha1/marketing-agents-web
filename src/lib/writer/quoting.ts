/** What is done about wording still copied after rewording: aim at its sentences, then quote what stays. Pure. */
import { copiedRuns, sourceWording } from './copied';
import { firstSentence, type WrittenDraft } from './prompt';

const ATTRIBUTION = ' (the source’s words)';

const sentences = (text: string): string[] =>
  text.split('\n').flatMap((line) =>
    [...new Intl.Segmenter('en', { granularity: 'sentence' }).segment(line)].map((s) => s.segment.trim()).filter(Boolean),
  );

/** Each sentence of the blog and post that holds copied wording. */
export const copiedSentences = (draft: WrittenDraft, sources: string[]): string[] =>
  [...new Set([draft.blog, draft.linkedin].flatMap(sentences).filter((s) => copiedRuns(s, sources).length > 0))];

function quoted(sentence: string, sources: string[]): string {
  let out = sentence;
  const runs = copiedRuns(sentence, sources);
  runs.forEach((run) => {
    // The source's own letters, so that what stands in quotation marks is exact.
    out = out.replace(run, () => `“${sourceWording(run, sources) ?? run}”`);
  });
  if (!runs.length) return out;
  const last = out.lastIndexOf('”') + 1;
  return `${out.slice(0, last)}${ATTRIBUTION}${out.slice(last)}`;
}

/** The last step, in code: nothing copied is stored unmarked. The title is left as written. */
export function quoteLeftovers(draft: WrittenDraft, sources: string[]): WrittenDraft {
  // By paragraph, not sentence: a copied run may cross from one into the next.
  const mark = (part: string) => part.split('\n').map((line) => quoted(line, sources)).join('\n');
  const blog = mark(draft.blog);
  return { ...draft, blog, linkedin: mark(draft.linkedin), metaDescription: firstSentence(blog) };
}
