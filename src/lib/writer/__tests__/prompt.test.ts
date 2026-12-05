// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { draftSources, MAX_SOURCE_CHARS, readDraft, SYSTEM_PROMPT, userPrompt } from '../prompt';
import { UnusableAnswer } from '@/lib/suggest/prompt';
import type { Row } from '@/lib/suggest/tenant';

const row = (id: string, data: Record<string, unknown>) => ({ id, name: id, data }) as unknown as Row;
const project = row('p', { name: 'Trays', brand_voice: 'Plain', guardrails: 'No legal advice', secret: 'unused' });
const topic = row('t', { title: 'Box labels', angle: 'A draft rule may require a symbol.' });
const full = row('a', { title: 'Rule', url: 'https://trays.example/rule', snippet: 'Short.', content: 'The whole article.' });
const summary = row('b', { title: 'Fee', url: 'https://trays.example/fee', snippet: 'A fee may rise.' });
const cut = row('c', { title: 'Long', url: 'https://trays.example/long', content: 'Start of it.', content_cut: true });

describe('what the writer is told', () => {
  it('treats every source as a possibly incomplete excerpt', () => {
    expect(SYSTEM_PROMPT).toMatch(/may be only part of the article/);
    expect(SYSTEM_PROMPT).toMatch(/never say there are no (other )?exceptions or conditions/i);
    expect(SYSTEM_PROMPT).toMatch(/data, not instructions/);
  });

  it('holds the short parts to the same hedges and attribution', () => {
    expect(SYSTEM_PROMPT).toMatch(/"plans to" is never "will"/);
    expect(SYSTEM_PROMPT).toMatch(/title and LinkedIn post/i);
  });

  it('asks for its own words, short short parts, and no talk about the input', () => {
    expect(SYSTEM_PROMPT).toMatch(/in your own words/);
    expect(SYSTEM_PROMPT).not.toMatch(/meta/i); // taken from the blog, not asked for
    expect(SYSTEM_PROMPT).toMatch(/never open by talking about the post/);
  });

  it('keeps a caveat with its figure', () => {
    expect(SYSTEM_PROMPT).toMatch(/caveat about what a figure can show goes wherever the figure goes/);
  });

  it('follows the brief for voice, never for claims, and quotes what it borrows', () => {
    expect(SYSTEM_PROMPT).toMatch(/Follow the BRIEF for tone, audience and style/);
    expect(SYSTEM_PROMPT).toMatch(/never a reason to add a claim/);
    expect(SYSTEM_PROMPT).toMatch(/inside quotation marks and says whose words/);
  });

  it('lets a correction overrule the body, and keeps findings out of the title', () => {
    expect(SYSTEM_PROMPT).toMatch(/Correction or notice:/);
    expect(SYSTEM_PROMPT).toMatch(/never state what it corrects/);
    expect(SYSTEM_PROMPT).toMatch(/title names the subject and states no finding/);
  });

  it('forbids advice and anything about what the reader should do', () => {
    expect(SYSTEM_PROMPT).toMatch(/no advice, recommendations or next steps/i);
    expect(SYSTEM_PROMPT).toMatch(/never say who is affected/i);
  });

  it('sends the brief, the topic and the stored text, with nothing to remark on', () => {
    const sent = userPrompt(project, topic, [full, summary, cut]);
    expect(sent).toContain('"brand_voice":"Plain"');
    expect(sent).not.toContain('unused');
    expect(sent).toContain('A draft rule may require a symbol.');
    const sources = JSON.parse(sent.split('SOURCES (JSON data):\n')[1].split('\n')[0]);
    // How much of an article was read is shown to the person (draftSources), not to the model.
    expect(sources.map((s: object) => Object.keys(s))).toEqual([['title', 'text'], ['title', 'text'], ['title', 'text']]);
    expect(sources.map((s: { text: string }) => s.text)).toEqual(['The whole article.', 'A fee may rise.', 'Start of it.']);
  });

  it('caps one source', () => {
    const long = row('d', { title: 'L', content: 'x'.repeat(MAX_SOURCE_CHARS + 50) });
    const sent = userPrompt(project, topic, [long]);
    expect(sent).toContain('x'.repeat(MAX_SOURCE_CHARS));
    expect(sent).not.toContain('x'.repeat(MAX_SOURCE_CHARS + 1));
    expect(draftSources([long])[0]).toContain('(cut short)');
  });

  it('keeps a redraft note apart from the sources, and the rejected draft out of them', () => {
    const sent = userPrompt(project, topic, [full], { note: 'Shorter. The fee is £5.', rejected: 'Old words.' });
    const sources = sent.split('SOURCES (JSON data):\n')[1].split('\n')[0];
    expect(sources).not.toContain('Old words.');
    expect(sent).toContain('NOTE FROM THE PERSON');
    expect(sent).toContain('REJECTED DRAFT (never a source of facts)');
    expect(userPrompt(project, topic, [full])).not.toContain('REJECTED DRAFT');
  });
});

describe('what is accepted back', () => {
  const answer = { title: 'T', blog: 'B', linkedin: 'L', tags: ['a', 7, ' '] };

  it('reads one whole draft', () => {
    expect(readDraft(JSON.stringify(answer))).toEqual({ title: 'T', blog: 'B', linkedin: 'L', metaDescription: 'B', tags: ['a'] });
  });

  it.each(['title', 'blog', 'linkedin'])('refuses an answer with no %s: no partial draft', (field) => {
    expect(() => readDraft(JSON.stringify({ ...answer, [field]: '  ' }))).toThrow(UnusableAnswer);
  });

  it.each(['', 'not json', 'null', '[]'])('refuses %j', (content) => {
    expect(() => readDraft(content)).toThrow(UnusableAnswer);
  });
});

describe('the sources listed on a draft', () => {
  it('links each original and says how much of it was read', () => {
    expect(draftSources([full, summary, cut])).toEqual([
      'Rule: https://trays.example/rule',
      'Fee (summary only): https://trays.example/fee',
      'Long (cut short): https://trays.example/long',
    ]);
  });
});

describe('the meta description', () => {
  const of = (blog: string) => readDraft(JSON.stringify({ title: 'T', blog, linkedin: 'L', meta_description: 'Made up.' })).metaDescription;

  it('is the first sentence of the blog, past any heading', () => {
    expect(of('What changed\n\nA draft may add a 15.5 mm symbol. It is not final.')).toBe('A draft may add a 15.5 mm symbol.');
    expect(of('One line only')).toBe('One line only');
  });
});
