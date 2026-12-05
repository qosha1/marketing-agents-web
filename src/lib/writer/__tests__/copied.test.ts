// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { copiedRuns, misquotes } from '../copied';

const SOURCE = 'The office says the rule may apply from 1 September 2027. Firms get a further six months.';

describe('wording taken from a source', () => {
  it('finds each unquoted run, whatever its punctuation and case', () => {
    const draft = 'Note: the Office says, the rule may apply from 1 September 2027 and more.';
    expect(copiedRuns(draft, [SOURCE])).toEqual(['the Office says, the rule may apply from 1 September 2027']);
  });

  it('does not count a quoted passage, or a run shorter than eight words', () => {
    expect(copiedRuns('It said “the rule may apply from 1 September 2027”.', [SOURCE])).toEqual([]);
    expect(copiedRuns('It said "the rule may apply from 1 September 2027".', [SOURCE])).toEqual([]);
    expect(copiedRuns('Small firms get a further six weeks.', [SOURCE])).toEqual([]);
  });

  it('does not join the words on either side of a quote', () => {
    expect(copiedRuns('the rule may “perhaps” apply from 1 September 2027', [SOURCE])).toEqual([]);
  });

  it('names a quotation that is in no source', () => {
    expect(misquotes('It said “the rule will apply from 1 September”.', [SOURCE])).toEqual(['the rule will apply from 1 September']);
    expect(misquotes('It said “the rule may apply,” then stopped.', [SOURCE])).toEqual([]);
  });
});
