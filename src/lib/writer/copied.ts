/** Wording a draft took from its sources, found by code so the checking pass can be told. Pure. */

/** Shorter runs are mostly names and set terms, which have no other wording. */
const SHORTEST_RUN = 8;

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

/** Each longest unquoted stretch of the draft that a source also has, as the draft spells it. */
export function copiedRuns(draft: string, sources: string[]): string[] {
  const held = sources.map(spaced);
  const found: string[] = [];
  // Quoted passages are marked already; what stands on either side stays apart.
  for (const part of draft.replace(QUOTED, '\u0000').split('\u0000')) {
    const all = words(part);
    let covered = 0;
    for (let from = 0; from < all.length; from += 1) {
      let to = from;
      let run = ' ';
      while (to < all.length && held.some((s) => s.includes(`${run}${all[to].plain} `))) run += `${all[to++].plain} `;
      if (to - from >= SHORTEST_RUN && to > covered) {
        found.push(part.slice(all[from].start, all[to - 1].end));
        covered = to;
      }
    }
  }
  return found;
}

export function misquotes(draft: string, sources: string[]): string[] {
  const held = sources.map(spaced);
  return [...draft.matchAll(QUOTED)]
    .map((m) => m[1] ?? m[2])
    .filter((quote) => words(quote).length > 0 && !held.some((s) => s.includes(spaced(quote))));
}

/** The stretch of a source that says these words, as the source spells it. */
export function sourceWording(run: string, sources: string[]): string | null {
  const wanted = words(run).map((w) => w.plain);
  for (const source of sources) {
    const all = words(source);
    const at = all.findIndex((_, from) => wanted.every((plain, i) => all[from + i]?.plain === plain));
    if (at >= 0 && wanted.length) return source.slice(all[at].start, all[at + wanted.length - 1].end);
  }
  return null;
}
