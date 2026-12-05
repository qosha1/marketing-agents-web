import type { LandingContent } from './types';

/**
 * Landing page copy. Every claim here is something the product does today, read
 * from the app and its declared schema: six record types (client, scope, source,
 * news item, topic, draft), the status vocabularies on them, the approve-before-
 * write gate, the review board and table, tracked changes, the activity log and
 * English/Arabic/Chinese drafts. Keep it that way: no numbers, customers or
 * integrations that the codebase does not show.
 */
export const landing: LandingContent = {
  meta: {
    title: 'AI marketing agents with a person in the loop',
    description:
      'A team of agents that watch your sources, pick what matters, propose topics and write drafts. Your team approves topics and reviews every draft on a board.',
    keywords: [
      'AI marketing agents',
      'content pipeline',
      'marketing automation with human review',
      'AI content drafts',
      'content curation',
    ],
  },
  hero: {
    eyebrow: 'AI marketing agents',
    headline: 'Agents do the reading and the first draft. Your team makes the calls.',
    subhead:
      'Marketing Agents watches the sources you trust, sorts what matters from what does not, proposes topics, and writes drafts for each one. Nothing gets written until a person approves the topic, and every draft waits for review on a board your team already knows how to use.',
    primaryCta: 'Get started',
    secondaryCta: { label: 'How it works', href: '#how-it-works' },
    facts: [
      'Topics are approved by a person before any draft is written',
      'Every draft carries its sources, a review status and an edit history',
      'Set up per client, project or campaign',
    ],
  },
  problem: {
    heading: 'Staying current costs more hours than writing',
    intro:
      'Most of a content week goes to the work before the writing: finding what happened, deciding whether it matters to your audience, and turning it into something specific enough to publish.',
    points: [
      {
        icon: 'inbox',
        title: 'Too many inputs',
        body: 'News, regulator updates, competitor posts and newsletters arrive all day. Someone has to read them to know which five matter.',
      },
      {
        icon: 'shuffle',
        title: 'Judgement buried in tabs',
        body: 'What counts as relevant lives in one person’s head and a spreadsheet. When they are away, the standard changes.',
      },
      {
        icon: 'file-warning',
        title: 'Automation without review',
        body: 'Tools that generate and post on their own save time until the first off-brand or unsourced piece goes out under your name.',
      },
    ],
  },
  how: {
    heading: 'How it works',
    intro: 'Three stages. Agents run the first two. People own the third.',
    steps: [
      {
        title: 'Agents read your sources',
        body: 'You keep a list of approved sources, from government bodies and institutions to independent press and advisories. Agents collect new items from them, remember what they have already seen, and sort each item: surfaced, acceptable, ignored or rejected.',
      },
      {
        title: 'Agents propose topics and write drafts',
        body: 'From the items that pass, agents propose topics with an angle, a market, a content type and the sources behind it. When your team approves a topic, the writer produces a draft: the main piece, a LinkedIn version and SEO metadata, with its sources attached.',
      },
      {
        title: 'Your team reviews and approves',
        body: 'Topics and drafts sit on a board and in a table. Reviewers read, edit with tracked changes, and move each draft to approved, rejected, not for publication or for repurpose. The activity log records every change by person or by agent.',
      },
    ],
  },
  capabilities: {
    heading: 'What you get',
    intro: 'The product is a configurable pipeline with a review surface, not a single prompt box.',
    items: [
      {
        icon: 'radar',
        title: 'Source intake',
        body: 'Approved sources with a tier and a type, collected through feeds and search. Repeat sightings of the same story are counted, not duplicated.',
      },
      {
        icon: 'filter',
        title: 'Classification and curation',
        body: 'Each item gets a status as it moves through the pipeline, so you can see what is new, what was surfaced, what was accepted and what was cited.',
      },
      {
        icon: 'lightbulb',
        title: 'Topic generation',
        body: 'Proposed topics come with an angle, a market, a ranking and up to three supporting sources, so approving one is a quick decision.',
      },
      {
        icon: 'pen-line',
        title: 'Drafts in several formats',
        body: 'Weekly briefs, evergreen pieces and general posts, each with a LinkedIn version, an SEO description and tags, and a list of sources.',
      },
      {
        icon: 'languages',
        title: 'Translation',
        body: 'Approved drafts can be translated into Arabic and Chinese, and the translation is a separate record you can review on its own.',
      },
      {
        icon: 'layout-dashboard',
        title: 'Board, table and dashboard',
        body: 'Switch between a kanban board and a filterable table for any record type. A dashboard shows what needs a person and whether intake is still running.',
      },
    ],
  },
  trust: {
    heading: 'A person stays in the loop, by design',
    intro:
      'The pipeline is built so that agents prepare and people decide. These controls are part of the product, not settings you have to remember to turn on.',
    points: [
      {
        icon: 'shield-check',
        title: 'Approval comes before writing',
        body: 'The writer only runs for a topic a person has approved, and the server checks that again, so a stray click or a second tab cannot start it early or twice.',
      },
      {
        icon: 'book-open-check',
        title: 'Sources are visible and checked',
        body: 'Each draft lists the sources it cites, and each cited source is marked approved or unverified against your own source list.',
      },
      {
        icon: 'git-compare',
        title: 'Edits are tracked',
        body: 'Reviewers change a draft with tracked changes, and every edit is kept in a history you can read and restore from.',
      },
      {
        icon: 'history',
        title: 'Every change has an author',
        body: 'The activity log shows who changed what and when, and tells a person’s edit apart from an agent’s.',
      },
      {
        icon: 'folder-tree',
        title: 'Work stays in its scope',
        body: 'Clients, projects and campaigns are organised as a tree of scopes with their own brand voice, priorities and guardrails written down, so one client’s work does not blend into another’s.',
      },
      {
        icon: 'server',
        title: 'Your own managed workspace',
        body: 'Each workspace runs as its own tenant with its own data and API, signed in through central authentication.',
      },
    ],
  },
  useCases: {
    heading: 'Who it is for',
    intro: 'Teams that publish on a rhythm and need the reading, the sorting and the first draft done before the meeting.',
    items: [
      {
        audience: 'Marketing leads',
        body: 'Run a weekly brief or a steady evergreen programme without a person spending a day a week on monitoring. You approve the topics worth writing and review the drafts when they land.',
      },
      {
        audience: 'Founders',
        body: 'Keep a credible, sourced presence on LinkedIn and your blog when there is no content team. Each draft arrives with its sources so you can check it quickly.',
      },
      {
        audience: 'Agencies and consultancies',
        body: 'Give each client its own scope with its own voice and guardrails, and review all of them in one place.',
      },
      {
        audience: 'Teams in regulated or fast-moving fields',
        body: 'Restrict intake to sources you have approved, keep an audit trail of edits, and require a person to approve both topics and drafts.',
      },
    ],
  },
  faq: [
    {
      question: 'What is Marketing Agents?',
      answer:
        'It is a platform where a team of AI agents collects items from your approved sources, sorts them, proposes topics and writes drafts, while your team approves topics and reviews the drafts in a board and table interface.',
    },
    {
      question: 'Will it publish anything without my approval?',
      answer:
        'Agents do not start writing until a person has approved the topic. Each draft then carries a review status that a person sets. The review step is part of the workflow, not an option.',
    },
    {
      question: 'What kinds of content does it produce?',
      answer:
        'Weekly briefs, evergreen pieces and general posts. Each draft has a main body, a LinkedIn version, an SEO description with tags, and the list of sources it relies on.',
    },
    {
      question: 'Can we use our own sources?',
      answer:
        'Yes. Sources are records you maintain, with a domain, a tier, a type and a feed or search adapter. Retiring a source stops it counting as approved without deleting its history.',
    },
    {
      question: 'How does it handle brand voice and client separation?',
      answer:
        'Clients, projects and campaigns are scopes in a tree. Each scope holds written brand voice, priorities, services and guardrails, and topics and drafts belong to a scope.',
    },
    {
      question: 'Can we change the workflow?',
      answer:
        'The app reads its record types, statuses and content kinds from a declared schema when it loads. Adding a content kind or a status is a schema change, and the board, table and navigation pick it up without a code change.',
    },
    {
      question: 'Which languages are supported?',
      answer:
        'Approved drafts can be translated into Arabic and Chinese. Each translation is stored as its own draft, so it can be reviewed separately.',
    },
    {
      question: 'How do I get started?',
      answer:
        'Select Get started to create an account or sign in. You sign in through the central sign-in page and return to your workspace.',
    },
  ],
  finalCta: {
    heading: 'See your next brief on the board',
    body: 'Sign in to open your workspace, or create an account to get started.',
  },
};
