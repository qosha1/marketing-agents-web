// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { copiedRuns, misquotes } from '../copied';
import { copiedSentences, quoteLeftovers } from '../quoting';

const SOURCE = 'The producers were not chosen at random, so the figures should not be read as a rate. Others vary.';
const draft = (blog: string) => ({ title: 'T', blog, linkedin: 'L', metaDescription: 'm', tags: [] });

describe('wording still copied at the end', () => {
  it('is quoted in the source’s own letters and attributed, once per sentence', () => {
    const got = quoteLeftovers(draft('Note that the producers were not chosen at random so the figures should not be read as a rate at all.'), [SOURCE]);
    expect(got.blog).toBe(
      'Note that “The producers were not chosen at random, so the figures should not be read as a rate” (the source’s words) at all.',
    );
    expect(copiedRuns(got.blog, [SOURCE])).toEqual([]);
    expect(misquotes(got.blog, [SOURCE])).toEqual([]);
    expect(got.metaDescription).toBe(got.blog);
  });

  it('leaves own wording and existing quotes alone', () => {
    const own = draft('These producers were picked, not sampled. “The producers were not chosen at random, so the figures” stands.');
    expect(quoteLeftovers(own, [SOURCE])).toEqual({ ...own, metaDescription: 'These producers were picked, not sampled.' });
  });

  it('lists the sentences that hold it, for one targeted rewrite', () => {
    const blog = 'Fine words here. So the producers were not chosen at random, so the figures should not be read as a rate. End.';
    expect(copiedSentences(draft(blog), [SOURCE])).toEqual([
      'So the producers were not chosen at random, so the figures should not be read as a rate.',
    ]);
  });
});
