import type { ResourceArticle } from '../types';

export const choosingSources: ResourceArticle = {
  slug: 'choosing-sources-signal-vs-noise',
  title: 'How to choose content sources and separate signal from noise',
  description:
    'Build an approved source list: tier sources by trust, mix primary and secondary, set a relevance standard, and retire sources that stop earning their place.',
  excerpt:
    'The quality of an agent-written draft is capped by the sources it reads. Here is how to pick sources, rank them and decide what counts as relevant.',
  category: 'Guides',
  keywords: ['content sources', 'content curation', 'signal vs noise', 'approved sources', 'source tiers'],
  publishedAt: '2026-12-02',
  updatedAt: '2026-12-02',
  readMinutes: 6,
  takeaways: [
    'Agents inherit the quality of their sources. Approve sources deliberately and keep the list editable.',
    'Mix primary sources, independent press and advisories, and give each a trust tier.',
    'Write a relevance standard before you tune filters, and sort items into clear statuses.',
    'Review the list on a schedule. Retire sources that add noise, and keep their history.',
  ],
  body: `## Sources set the ceiling

An agent can summarise, rank and draft, but it cannot make a weak source strong. If the input is thin, partisan or repeated across ten outlets, the output will be too. Source selection is the highest-leverage setting in a content pipeline and the one most often left at the default.

## Types of source and what each is for

| Source type | Examples | Strength | Watch out for |
|---|---|---|---|
| Government body | Regulators, ministries, official registers | Authoritative, citable | Slow, dense, easy to misread |
| Institution | Universities, industry associations, standards bodies | Context and evidence | May lag events |
| State wire | Official news agencies | Fast, factual first reports | Framing can reflect the publisher |
| Independent press | Newspapers, trade publications | Analysis and reaction | Opinion mixed with fact |
| Advisory | Consultancy and law-firm notes | Early signals, practical reading | Marketing intent |

Use more than one type. A brief built only from press commentary has no ground truth, and one built only from regulators has no context.

## Give each source a tier

A tier is a number that says how far you trust a source when it stands alone. Keep the scale small, for example 1 to 4, and write down what each level means:

- **Tier 1:** primary and authoritative. Cite directly.
- **Tier 2:** reliable and established. Cite, ideally with a tier 1 corroboration.
- **Tier 3:** useful context. Use for leads, not as the only citation.
- **Tier 4:** signal only. Never cite alone.

The tier is for your reviewers as much as for agents. When a draft rests on one tier 4 source, the reviewer knows to look harder.

## Write the relevance standard

Before you tune anything, answer in writing:

- Who is the audience, and what decision are they trying to make?
- Which markets, regions and topics are in scope?
- What makes an item worth a brief: a change in rules, a number that moves, a named competitor?
- What is out of scope even if it is interesting?

This is the standard agents sort against and reviewers check against. Without it, "relevant" means whatever the model thinks.

## Sort items through clear statuses

Each collected item should be in one visible state. A workable set:

| Status | Meaning |
|---|---|
| New | Collected, not yet sorted |
| Surfaced | Flagged as possibly relevant |
| Acceptable | Passed the relevance standard; can feed topics |
| Cited | Used in a draft |
| Ignored | Not relevant |
| Rejected | Wrong, low quality or off-limits |

Two things make this work. First, a person can overrule an agent in either direction: accept something it ignored, reject something it surfaced. Second, the same story arriving from several sources should be counted as repeat sightings of one item, not several items.

## How to tell signal from noise

- **Is it new information or a re-statement?** Prefer the original over the roundup.
- **Does it change a decision?** A fact your audience cannot act on is background.
- **Can you trace it to a primary source?** If not, treat it as a lead.
- **Is the publisher selling something?** Advisory sources are useful and interested at once.
- **Would you be comfortable citing it by name?** If not, it should not feed a draft.

## Maintain the list

Put a review on the calendar, monthly at first. For each source ask whether it produced items that reached approved drafts. If a source mostly produces ignored or rejected items, retire it. Mark it inactive rather than deleting it, so you keep the record of why it was there.

Show each cited source in a draft as approved or unverified against the list. That makes drift visible: if reviewers keep seeing unverified sources, either the agents are reaching beyond the list or the list is missing something you actually trust.

## Where this fits

Source approval is Step 2 of the [content pipeline setup guide](/resources/content-pipeline-setup-guide). In Marketing Agents the approved list is a set of records you edit directly, and it is the list the review step checks cited sources against.`,
  faq: [
    {
      question: 'How many sources should I start with?',
      answer:
        'Start with a short list you can name and defend, usually a handful of primary sources plus a few independent outlets. Add sources when you see a gap, not to increase volume.',
    },
    {
      question: 'What is a source tier?',
      answer:
        'A tier is a small number that records how far you trust a source on its own. It tells reviewers how carefully to check a draft that relies on it.',
    },
    {
      question: 'How do I stop agents citing low-quality sources?',
      answer:
        'Restrict intake to an approved list, mark each cited source as approved or unverified in the draft, and have reviewers send back drafts that rely on unverified sources.',
    },
    {
      question: 'Should I delete sources that stop being useful?',
      answer:
        'Mark them inactive instead. They stop counting as approved, and you keep the history of why they were added and why they were retired.',
    },
  ],
  related: ['content-pipeline-setup-guide', 'human-in-the-loop-review-brand-voice', 'marketing-agents-glossary'],
  cta: {
    heading: 'Keep one approved source list that drives everything',
    body: 'In Marketing Agents your source records decide what agents collect and what reviewers accept.',
  },
};
