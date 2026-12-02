import type { GlossaryTerm, ResourceArticle } from '../types';

const terms: GlossaryTerm[] = [
  { term: 'Agent', definition: 'An AI system given one narrow job in a workflow, such as classifying items or drafting a post, that acts on its own and hands its output to the next stage.' },
  { term: 'Approved source', definition: 'A source you have chosen to rely on, recorded with a domain, a trust tier and a type. Drafts are checked against this list.' },
  { term: 'Board', definition: 'A kanban view of records grouped into columns by status, used to see what is waiting at each stage.' },
  { term: 'Brand voice', definition: 'The written description of how your content should sound and what it should avoid, kept alongside the work so every reviewer applies the same standard.' },
  { term: 'Client', definition: 'The organisation you produce content for. In Marketing Agents a client record holds prose such as brand voice and services.' },
  { term: 'Content type', definition: 'A kind of piece with its own rhythm and standard, for example a weekly brief, an evergreen piece or a general post.' },
  { term: 'Curation', definition: 'The stage where collected items are sorted by relevance, for example into surfaced, acceptable, ignored or rejected.' },
  { term: 'Declared schema', definition: 'The definition of a workspace’s record types, fields, statuses and relationships, which the app reads when it loads so that changes need no code change.' },
  { term: 'Draft', definition: 'A written piece produced for an approved topic, with a main body, channel versions, SEO metadata and a list of sources.' },
  { term: 'Evergreen content', definition: 'A piece meant to stay useful for months, as opposed to a time-bound news brief.' },
  { term: 'Guardrails', definition: 'Written limits for a scope: claims not to make, topics to avoid and terms not to use.' },
  { term: 'Human in the loop', definition: 'A design in which a person makes the decisions that carry risk, with the sources and history in front of them, while software does the preparatory work.' },
  { term: 'Ingestion', definition: 'The collection of new items from sources into the pipeline, including noting items that have been seen before.' },
  { term: 'News item', definition: 'A single collected article or post, stored with its URL, publisher, dates and a status that records how it was sorted.' },
  { term: 'Pipeline', definition: 'The ordered stages that take raw input to a reviewed piece, each with an owner, an output and a status.' },
  { term: 'Review status', definition: 'The state of a draft in review, such as ready for review, under review, approved, rejected, not for publication or for repurpose.' },
  { term: 'Scope', definition: 'A client, project or campaign in a tree of scopes. Topics and drafts belong to a scope, and each scope can carry its own voice and guardrails.' },
  { term: 'Source tier', definition: 'A small number recording how far a source can be trusted when it stands alone.' },
  { term: 'Tenant', definition: 'A workspace that runs with its own data and API, separate from other workspaces.' },
  { term: 'Topic', definition: 'A proposed subject for content, with an angle, a market, a content type and supporting sources, waiting for a person to approve or reject it.' },
  { term: 'Tracked changes', definition: 'Edits shown as visible insertions and deletions instead of overwriting the text, so another reviewer can see what changed.' },
];

const tableRows = terms.map((t) => `| ${t.term} | ${t.definition} |`).join('\n');

export const marketingAgentsGlossary: ResourceArticle = {
  slug: 'marketing-agents-glossary',
  title: 'Marketing agents glossary: terms for AI content workflows',
  description:
    'Plain definitions of the terms used in AI marketing workflows: agent, pipeline, scope, approved source, topic, draft, review status and human in the loop.',
  excerpt: 'Short definitions of the terms used across these guides and in the product, in alphabetical order.',
  category: 'Reference',
  keywords: ['marketing agents glossary', 'AI content terms', 'content pipeline terminology'],
  publishedAt: '2026-12-02',
  updatedAt: '2026-12-02',
  readMinutes: 4,
  takeaways: [
    'Each term has one meaning in these guides and in the product.',
    'Status words such as ready and approved are easy to confuse, so check the definition before you rely on one.',
  ],
  body: `## How to use this glossary

The terms below are the ones used across the guides and in the Marketing Agents interface. They are listed alphabetically. For how they fit together, start with [what marketing agents are](/resources/what-are-marketing-agents) and the [content pipeline setup guide](/resources/content-pipeline-setup-guide).

## Terms

| Term | Definition |
|---|---|
${tableRows}

## A note on statuses

Words like "ready" and "approved" are the most common source of confusion. In a review workflow, "ready for review" means nobody has looked at a draft yet, while "approved" means a person has decided it is fit to use. Name them differently, and never let one stand in for the other.`,
  faq: [
    {
      question: 'What is the difference between a topic and a draft?',
      answer:
        'A topic is a proposed subject waiting for a decision. A draft is the written piece produced after a person approves the topic.',
    },
    {
      question: 'What is a scope?',
      answer:
        'A scope is a client, project or campaign in a tree. Topics and drafts belong to a scope, and each scope can carry its own brand voice and guardrails.',
    },
    {
      question: 'What does human in the loop mean?',
      answer:
        'A person makes the decisions that carry risk, such as approving a topic or a draft, while agents do the reading and the first drafting.',
    },
  ],
  related: ['what-are-marketing-agents', 'content-pipeline-setup-guide', 'choosing-sources-signal-vs-noise'],
  cta: {
    heading: 'Put these terms to work',
    body: 'Marketing Agents is the workspace where scopes, sources, topics and drafts are already defined and connected.',
  },
  glossary: terms,
};
