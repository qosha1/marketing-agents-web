/** A whole or near-whole source sentence copied unquoted, found by code. Pure. */

/** With fewer words of its own, a sentence is a heading, a set phrase or a list of names. */
const SHORTEST_SENTENCE = 4;
const LITTLE = new Set('a an and are as at be by for in is it of on or the to was were with'.split(' '));
/** Words count as copied in stretches of this many; fewer happen by themselves. */
const STRETCH = 4;
/** This much of a source sentence, copied, is near enough the whole of it. */
const NEAR_WHOLE = 0.7;

const QUOTED = /“([^”]*)”|"([^"]*)"/g;

interface Word {
  plain: string;
  start: number;
  end: number;
}

const words = (text: string): Word[] =>
  [...text.matchAll(/[\p{L}\p{N}£$€%]+(?:[’'][\p{L}]+)*/gu)].map((m) => ({
    plain: m[0].toLowerCase().replace(/’/g, "'"),
    start: m.index,
    end: m.index + m[0].length,
  }));

const spaced = (text: string) => ` ${words(text).map((w) => w.plain).join(' ')} `;

const SEGMENTER = new Intl.Segmenter('en', { granularity: 'sentence' });

/** Written short before a name or number, so the full stop ends nothing. */
const SHORT = /\b(?:Gov|Sen|Rep|Dr|Mr|Mrs|Ms|Prof|St|Lt|Gen|Jan|Feb|Aug|Sept|Sep|Oct|Nov|Dec|No|vs)\.\s*$/;

/** The sentences of one line, with where each starts. */
function split(line: string): { text: string; at: number }[] {
  const found: { text: string; at: number }[] = [];
  for (const { segment, index } of SEGMENTER.segment(line)) {
    const last = found[found.length - 1];
    if (last && SHORT.test(last.text)) last.text += segment;
    else found.push({ text: segment, at: index });
  }
  return found;
}

const sentences = (text: string): string[] =>
  text.split('\n').flatMap((line) => split(line).map((s) => s.text.trim()).filter(Boolean));

/** A name, title or little joining word: there is no other way to put it. */
const fixed = (text: string, word: Word, index: number) =>
  LITTLE.has(word.plain) || (index > 0 && /^\p{Lu}/u.test(text.slice(word.start, word.end)));

/**
 * How much of a source sentence stands, in stretches, in these unquoted words.
 * Names, titles and joining words have no other wording, so they count neither way.
 */
function shareHeld(source: string[], names: Set<number>, draft: string[]): number {
  const held = ` ${draft.join(' ')} `;
  const covered = new Set<number>();
  for (let from = 0; from + STRETCH <= source.length; from += 1) {
    if (!held.includes(` ${source.slice(from, from + STRETCH).join(' ')} `)) continue;
    for (let i = from; i < from + STRETCH; i += 1) covered.add(i);
  }
  return [...covered].filter((i) => !names.has(i)).length / (source.length - names.size);
}

export interface Copy {
  /** The draft's sentence, letter for letter. */
  sentence: string;
  /** The source sentence it copies. */
  original: string;
}

/** Each sentence of these parts that copies a source sentence, whole or near it. */
export function copiedSentences(parts: string[], sources: string[]): Copy[] {
  const held = sources
    .flatMap(sentences)
    .map((original) => {
      const all = words(original);
      return { original, said: all.map((w) => w.plain), names: new Set(all.flatMap((w, i) => (fixed(original, w, i) ? [i] : []))) };
    })
    .filter(({ said, names }) => said.length - names.size >= SHORTEST_SENTENCE);
  const found = parts.flatMap((part) => {
    // Quoted passages are marked already. Blanked, not removed, so places stay;
    // and before splitting, as one quote may hold several sentences.
    const blanked = part.replace(QUOTED, (quote) => '|'.repeat(quote.length));
    return part.split('\n').reduce<{ at: number; out: Copy[] }>(
      ({ at, out }, line) => {
        for (const { text: segment, at: index } of split(blanked.slice(at, at + line.length))) {
          const own = words(segment).map((w) => w.plain);
          const copied = held.find(({ said, names }) => shareHeld(said, names, own) >= NEAR_WHOLE);
          if (copied) out.push({ sentence: line.slice(index, index + segment.length).trim(), original: copied.original });
        }
        return { at: at + line.length + 1, out };
      },
      { at: 0, out: [] },
    ).out;
  });
  return [...new Map(found.map((copy) => [copy.sentence, copy])).values()];
}

export function misquotes(draft: string, sources: string[]): string[] {
  const held = sources.map(spaced);
  return [...draft.matchAll(QUOTED)]
    .map((m) => m[1] ?? m[2])
    .filter((quote) => words(quote).length > 0 && !held.some((s) => s.includes(spaced(quote))));
}
