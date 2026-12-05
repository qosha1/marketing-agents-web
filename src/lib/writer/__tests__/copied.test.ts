// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { copiedSentences, misquotes } from '../copied';

const SOURCE = 'The office says the rule may apply from 1 September 2027. Firms get a further six months.';
const found = (draft: string) => copiedSentences([draft], [SOURCE]).map((copy) => copy.sentence);

describe('a source sentence copied', () => {
  it('is found whole, whatever its punctuation and case', () => {
    expect(found('Fine. The Office says, the rule may apply from 1 September 2027!')).toEqual([
      'The Office says, the rule may apply from 1 September 2027!',
    ]);
    expect(found('Note that firms get a further six months.')).toEqual(['Note that firms get a further six months.']);
  });

  it('says which source sentence was copied', () => {
    expect(copiedSentences(['Note that firms get a further six months.'], [SOURCE])[0].original).toBe('Firms get a further six months.');
  });

  it('is found near whole, with a word changed', () => {
    expect(found('The office states the rule may apply from 1 September 2027.')).toHaveLength(1);
  });

  it('is not a repeated name, date or short phrase', () => {
    expect(found('Nothing is fixed, but the rule may apply from next year.')).toEqual([]);
    expect(found('From 1 September 2027, says the office, sellers might have to comply.')).toEqual([]);
  });

  it('is not a sentence that is mostly official names', () => {
    const list = 'The schemes are the Forest Stewardship Council and the Programme for Endorsement of Forest Certification.';
    expect(copiedSentences([list], [list])).toEqual([]);
  });

  it('is not cut short at a title or month written short', () => {
    const said = 'The measure became law in late September under outgoing Gov. Gavin Newsom of California.';
    expect(copiedSentences([said], [said])).toEqual([{ sentence: said, original: said }]);
  });

  it('is not what stands in quotation marks', () => {
    expect(found('It said “the office says the rule may apply from 1 September 2027”.')).toEqual([]);
    expect(found('It said "The office says the rule may apply from 1 September 2027. Firms get a further six months."')).toEqual([]);
  });

  it('names a quotation that is in no source', () => {
    expect(misquotes('It said “the rule will apply from 1 September”.', [SOURCE])).toEqual(['the rule will apply from 1 September']);
    expect(misquotes('It said “the rule may apply,” then stopped.', [SOURCE])).toEqual([]);
  });
});
