import type { ResourceArticle } from '../types';

export const contentPipelineSetupGuide: ResourceArticle = {
  slug: 'content-pipeline-setup-guide',
  title: 'How to set up an AI content pipeline: a practical guide',
  description:
    'A step-by-step guide to an AI content pipeline: define scopes, approve sources, choose content types, set review statuses and decide who approves what.',
  excerpt:
    'A content pipeline is a set of stages with clear hand-offs. This guide walks through what to define before you turn agents on, in the order that avoids rework.',
  category: 'Guides',
  keywords: ['content pipeline', 'AI content workflow', 'set up content pipeline', 'content operations'],
  publishedAt: '2026-12-02',
  updatedAt: '2026-12-02',
  readMinutes: 8,
  takeaways: [
    'Define the stages and the statuses first. Agents are easy to add once the hand-offs are clear.',
    'Decide the scope structure, the approved sources and the content types before you tune anything.',
    'Put an approval between topic and draft, and a review between draft and use.',
    'Start narrow with one scope and one content type, then widen once the review queue feels manageable.',
  ],
  body: `## What a content pipeline is

A content pipeline moves an idea from raw input to a reviewed piece. Each stage has an input, an owner (a person or an agent), an output and a status that says where the work stands. If you can point at a piece and say which stage it is in and who is waiting on whom, you have a pipeline. If not, you have a pile.

The shape used throughout this guide has five stages:

| Stage | Owner | Output | Example statuses |
|---|---|---|---|
| Intake | Agent | Items collected from sources | new |
| Curation | Agent, with person override | Items sorted by relevance | surfaced, acceptable, ignored, rejected |
| Topics | Agent proposes, person decides | Topics with an angle and sources | suggested, ready, rejected, written |
| Drafts | Agent writes, person reviews | Drafts in each format | ready for review, under review, approved, rejected |
| Use | Person | The piece, in your channels | published |

The statuses in the right-hand column are examples. Use words your team already says.

## Step 1: Decide the scopes

A scope is a unit of work with its own audience and standard: a client, a project or a campaign. Scopes can nest, so a client can hold several campaigns.

Decide the scopes first because everything else attaches to one. For each scope, write down in plain text:

- **Brand voice:** how it should sound, and what it should never sound like.
- **Priorities:** what matters most when two items compete.
- **Services or offers:** what you can legitimately talk about.
- **Guardrails:** claims you will not make, topics you avoid, words you do not use.

If you only run one brand, you still need one scope. Two or three sentences per field is enough to start.

## Step 2: Approve your sources

Agents read what you point them at. Build an approved list before you turn intake on.

For each source record the domain, how much you trust it (a tier), what kind of source it is, and how it will be collected (a feed or a search). Keep a mix: primary sources such as government bodies and institutions, independent press for context, and advisories for early signals.

Plan to retire sources as well as add them. Marking a source inactive removes it from the approved list while keeping its history. The guide to [choosing sources](/resources/choosing-sources-signal-vs-noise) covers how to decide what earns a place.

## Step 3: Choose your content types

A content type is a kind of piece with its own rhythm and standard. Common ones are a weekly brief that summarises the week, an evergreen piece that stays useful for months, and a general post for everything else.

Pick two at most to begin with. Each type needs its own review expectations: an evergreen piece should go deeper than a news brief, and a brief should be dated and tightly sourced.

For each type, decide which formats a draft carries. A typical set is the main piece, a LinkedIn version, a meta description with tags, and a list of sources.

## Step 4: Define statuses and decisions

Statuses are the vocabulary of the pipeline. Keep each list short and make every status mean one thing.

For topics, four is enough: suggested, ready, rejected, written. For drafts, name the review states your team actually uses, for example:

1. Ready for review: nobody has looked yet.
2. Under review: someone is reading it.
3. Approved: fit to use.
4. Rejected: not fit to use.
5. Not for publication now: sound, but not this time.
6. For repurpose: use the material elsewhere.

Be careful with words that sound alike. "Ready" can mean "ready for a reviewer" or "ready to post", and those are opposite states. Name them differently.

## Step 5: Place the approvals

Decide where a person must say yes. Two places do most of the work:

- **Before a draft is written.** Approving a topic is a cheap decision that saves expensive review time later. It also stops agents writing about things you do not care about.
- **Before a draft is used.** A reviewer reads, edits and sets the status.

Name an owner for each. If everyone can approve, nobody feels responsible. See [human-in-the-loop review](/resources/human-in-the-loop-review-brand-voice) for how to make the review step fast and consistent.

## Step 6: Start with one lane

Turn on one scope, one content type and a short source list. Run it for two or three cycles and watch three numbers: how many items intake collects, how many topics reach your queue, and how many drafts you approve without heavy edits.

If the queue is too large, tighten the sources or the relevance standard. If it is too thin, widen the sources. Add the next scope only when this one feels routine.

## A checklist before you switch agents on

- Each scope has brand voice, priorities, services and guardrails written down.
- The approved source list exists, with a tier and type for each source.
- Content types and their formats are defined.
- Topic and draft statuses are named and each means one thing.
- A person owns each approval.
- You can see who or what changed each record, and when.

## Where Marketing Agents fits

Marketing Agents is built on this shape: scopes, approved sources, topics, drafts and a review board, with the record types and statuses declared in a schema the app reads at load time. See the [product overview](/welcome) for how the stages map to the interface.`,
  faq: [
    {
      question: 'How many stages should a content pipeline have?',
      answer:
        'As few as make the hand-offs clear. Five is a common shape: intake, curation, topics, drafts and use. Add a stage only when work regularly gets stuck between two others.',
    },
    {
      question: 'Where should a person approve in an AI content pipeline?',
      answer:
        'At least before a draft is written, by approving the topic, and before a draft is used, by reviewing it. Those two places catch the most expensive mistakes for the least effort.',
    },
    {
      question: 'Should I start with many content types?',
      answer:
        'No. Start with one or two and a single scope. Add more once the review queue is manageable and your reviewers agree on the standard.',
    },
    {
      question: 'What should I write down before turning agents on?',
      answer:
        'For each scope: brand voice, priorities, services and guardrails. For the pipeline: approved sources, content types, status names and who owns each approval.',
    },
  ],
  related: ['choosing-sources-signal-vs-noise', 'human-in-the-loop-review-brand-voice', 'what-are-marketing-agents'],
  cta: {
    heading: 'Run this pipeline without building it yourself',
    body: 'Marketing Agents gives you scopes, approved sources, topics, drafts and a review board, already connected.',
  },
  howTo: {
    name: 'How to set up an AI content pipeline',
    steps: [
      {
        name: 'Decide the scopes',
        text: 'Define each client, project or campaign as a scope and write down its brand voice, priorities, services and guardrails.',
      },
      {
        name: 'Approve your sources',
        text: 'Build a list of approved sources with a domain, a trust tier, a type and a collection method before turning intake on.',
      },
      {
        name: 'Choose your content types',
        text: 'Pick one or two content types, such as a weekly brief and an evergreen piece, and define which formats each draft carries.',
      },
      {
        name: 'Define statuses and decisions',
        text: 'Name a short list of topic and draft statuses so that each one means a single thing.',
      },
      {
        name: 'Place the approvals',
        text: 'Require a person to approve a topic before a draft is written and to review a draft before it is used, and name an owner for each.',
      },
      {
        name: 'Start with one lane',
        text: 'Run a single scope with one content type and a short source list for two or three cycles, then widen.',
      },
    ],
  },
};
