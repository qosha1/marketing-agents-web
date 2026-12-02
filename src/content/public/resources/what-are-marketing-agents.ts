import type { ResourceArticle } from '../types';

export const whatAreMarketingAgents: ResourceArticle = {
  slug: 'what-are-marketing-agents',
  title: 'What are marketing agents, and how are they different from automation?',
  description:
    'Marketing agents are AI systems that handle open-ended steps like reading, sorting and drafting. How they differ from rules-based automation and where people decide.',
  excerpt:
    'Automation follows rules you wrote. Agents handle the steps where the input is messy and a judgement is needed. Here is where each belongs in a marketing workflow.',
  category: 'Concepts',
  keywords: ['marketing agents', 'AI agents for marketing', 'marketing automation vs AI agents', 'human in the loop'],
  publishedAt: '2026-12-02',
  updatedAt: '2026-12-02',
  readMinutes: 6,
  takeaways: [
    'Automation runs fixed rules on structured input. An agent reads unstructured input and decides what to do with it.',
    'Agents suit the early, messy steps of content work: reading sources, sorting relevance, proposing topics, producing first drafts.',
    'Rules still win for scheduling, routing and publishing, where the right answer is known in advance.',
    'A marketing agent is only as safe as the review step around it. Put approvals where a wrong output would cost you.',
  ],
  body: `## The short definition

A **marketing agent** is an AI system given a narrow job in your content workflow, such as reading incoming articles and deciding which are relevant, and the ability to act on its own to finish that job. It takes in text, makes a judgement, and produces a result that the next step can use.

That is different from a prompt box, where a person asks and the model answers once. An agent sits inside a process. It runs when something arrives, it hands its output to the next stage, and it leaves a record of what it did.

## Agents and automation compared

Marketing teams already use automation for scheduling, email sequences and routing leads. Those tools work because every input has a known shape and every outcome was decided in advance. Agents are for the steps where that is not true.

| | Rules-based automation | Marketing agent |
|---|---|---|
| Input | Structured: fields, forms, events | Unstructured: articles, posts, notes |
| Decision | Fixed rule you wrote | Judgement from instructions and examples |
| Output | Same every time | Varies, and can be wrong |
| Good at | Scheduling, routing, syncing | Reading, sorting, summarising, drafting |
| Failure mode | Does exactly what it was told, even when that is wrong | Plausible output that needs checking |
| Review needed | Test the rule once | Review the output, continuously |

The last row matters most. A broken rule fails the same way every time, so you find it. An agent can be right nine times and wrong on the tenth, in a way that reads fine. That is why agent output needs a human checkpoint and a record.

## Where agents fit in a content workflow

Content work has a front half and a back half.

- **Front half, open-ended:** find what happened, decide whether it matters to your audience, pick an angle, write a first draft.
- **Back half, rule-bound:** schedule, format, send, publish, report.

Agents earn their place in the front half, where a person would otherwise read dozens of items to find the few that matter. Automation keeps the back half. A practical split looks like this:

1. An agent collects items from sources you approved and notes which it has already seen.
2. An agent classifies each item: relevant, not relevant, worth citing.
3. An agent proposes topics from the items that passed, each with an angle and its supporting sources.
4. A person approves or rejects each topic.
5. An agent writes drafts for approved topics only.
6. A person reviews each draft, edits it, and decides its status.
7. Rules take over for scheduling and distribution.

Steps 4 and 6 are the human checkpoints. The product described on the [Marketing Agents home page](/welcome) is built around exactly this shape: agents in the front half, a review board where the decisions are made.

> An agent that can act is more useful and more risky than one that can only suggest. Give it the narrowest action that does the job, and put a person before any step you cannot undo.

## What to ask before you add an agent

- **What is its one job?** If you cannot state it in a sentence, it is two agents.
- **What does it read, and who approved that input?** An agent is only as trustworthy as its sources. See [how to choose sources](/resources/choosing-sources-signal-vs-noise).
- **Where does its output go next?** Another agent, or a person?
- **What does a wrong output cost?** A mislabelled news item costs a moment. A wrong claim in a published brief costs trust.
- **Can you see what it did?** You need a log of what changed, who or what changed it, and when.

## Common mistakes

**Calling a chain of prompts an agent.** If nothing triggers it and nothing records what it did, it is a script with a model in it. That may be fine, but you will not get the oversight an agent workflow needs.

**Skipping review because the first ten outputs were good.** Quality drifts when sources change, when a topic is unusual, or when the instructions meet a case they did not anticipate. Keep the checkpoint.

**Letting the agent decide what counts as relevant, with no written standard.** Relevance is a business judgement. Write it down where the agents and the reviewers can both see it. The guide to [human-in-the-loop review](/resources/human-in-the-loop-review-brand-voice) covers how.

## Summary

Use rules where the answer is known and agents where reading and judgement are needed. Keep people at the decisions that matter. For the vocabulary used here, see the [glossary](/resources/marketing-agents-glossary).`,
  faq: [
    {
      question: 'Are marketing agents the same as marketing automation?',
      answer:
        'No. Marketing automation runs rules you defined on structured input, such as sending an email when a form is submitted. A marketing agent reads unstructured input, such as an article, and makes a judgement about it. Most workflows use both.',
    },
    {
      question: 'Do marketing agents replace marketers?',
      answer:
        'They replace the reading and first-draft work that comes before a decision, not the decision. People still choose which topics are worth writing and whether a draft is fit to use.',
    },
    {
      question: 'Can an agent be wrong?',
      answer:
        'Yes. Agents produce plausible output that can be incorrect or off-brand. That is why a workflow needs review steps, visible sources and a record of every change.',
    },
    {
      question: 'Which marketing tasks suit agents best?',
      answer:
        'Tasks with messy input and a clear goal: collecting and classifying sources, proposing topics, writing first drafts and producing variants such as a LinkedIn version of a brief.',
    },
  ],
  related: ['content-pipeline-setup-guide', 'human-in-the-loop-review-brand-voice', 'marketing-agents-glossary'],
  cta: {
    heading: 'See the agent and review workflow in one place',
    body: 'Marketing Agents runs the reading, sorting and first draft, and puts every decision on a board your team controls.',
  },
};
