/** A whole or near-whole source sentence copied unquoted, found by code. Pure. */

/** Shorter sentences are headings and set phrases, which have no other wording. */
const SHORTEST_SENTENCE = 6;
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

const sentences = (text: string): string[] =>
  text.split('\n').flatMap((line) => [...SEGMENTER.segment(line)].map((s) => s.segment.trim()).filter(Boolean));

/** How much of a source sentence stands, in stretches, in these unquoted words. */
function shareHeld(source: string[], draft: string[]): number {
  const held = ` ${draft.join(' ')} `;
  const covered = new Set<number>();
  for (let from = 0; from + STRETCH <= source.length; from += 1) {
    if (!held.includes(` ${source.slice(from, from + STRETCH).join(' ')} `)) continue;
    for (let i = from; i < from + STRETCH; i += 1) covered.add(i);
  }
  return covered.size / source.length;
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
    .map((original) => ({ original, said: words(original).map((w) => w.plain) }))
    .filter(({ said }) => said.length >= SHORTEST_SENTENCE);
  const found = parts.flatMap((part) => {
    // Quoted passages are marked already. Blanked, not removed, so places stay;
    // and before splitting, as one quote may hold several sentences.
    const blanked = part.replace(QUOTED, (quote) => '|'.repeat(quote.length));
    return part.split('\n').reduce<{ at: number; out: Copy[] }>(
      ({ at, out }, line) => {
        for (const { segment, index } of SEGMENTER.segment(blanked.slice(at, at + line.length))) {
          const own = words(segment).map((w) => w.plain);
          const copied = held.find(({ said }) => shareHeld(said, own) >= NEAR_WHOLE);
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
