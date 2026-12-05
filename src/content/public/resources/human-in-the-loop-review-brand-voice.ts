import type { ResourceArticle } from '../types';

export const humanInTheLoopReview: ResourceArticle = {
  slug: 'human-in-the-loop-review-brand-voice',
  title: 'Human-in-the-loop review that keeps your brand voice',
  description:
    'How to design the review step for AI-written drafts: where to approve, what reviewers check, how to track edits and how to keep one voice across clients.',
  excerpt:
    'Review is where agent output becomes your content. These are the checks, the records and the habits that keep the voice consistent without slowing the team down.',
  category: 'Guides',
  keywords: ['human in the loop', 'AI content review', 'brand voice', 'content approval workflow', 'tracked changes'],
  publishedAt: '2026-12-02',
  updatedAt: '2026-12-02',
  readMinutes: 7,
  takeaways: [
    'Review at two points: approve the topic before writing, and review the draft before use.',
    'Write the standard down once, per scope, so every reviewer applies the same one.',
    'Check sources first, then claims, then voice. Edits should be visible as tracked changes.',
    'Keep a history of every change and who or what made it. It is how you learn what to fix upstream.',
  ],
  body: `## Why review is the product, not an extra

An agent can produce a competent draft in minutes. Whether that draft is yours is decided in review. A workflow that skips or rushes review is not saving time; it is moving the cost to the moment something wrong is published.

Human-in-the-loop does not mean a person re-does the work. It means a person makes the decisions that carry risk, with the evidence in front of them.

## Two gates, not one

Put an approval at each of these points.

**Gate 1: the topic.** Before any draft is written, a person decides whether the topic is worth writing. This is the cheapest control you have. It keeps agents from producing drafts about things you would never publish, and it shrinks the review queue before it exists. In Marketing Agents the writer only runs for a topic a person has approved, and the server re-checks that when the request arrives.

**Gate 2: the draft.** A reviewer reads, edits and sets a status. Typical outcomes:

| Status | Meaning | What happens next |
|---|---|---|
| Approved | Fit to use as it stands | Goes to your channels |
| Rejected | Not fit to use | Note the reason; it feeds back into sources and standards |
| Not for publication now | Sound but wrong timing or audience | Kept, not used |
| For repurpose | The material is useful elsewhere | Re-cut into another format |

## Write the standard down

Brand voice kept in someone's head produces drift as soon as a second reviewer joins. Record it per scope, where the reviewers can see it while they work. Four short fields cover most needs:

1. **Voice:** for example "measured and plain, no superlatives".
2. **Priorities:** what to lead with when several items compete.
3. **Services:** what you may legitimately offer or mention.
4. **Guardrails:** claims you do not make, topics you avoid, terms you do not use.

Keep each field short enough to read in under a minute. A standard nobody reads is not a standard.

## What a reviewer checks, in order

Order matters because the early checks can make the later ones moot.

1. **Sources.** Does every claim trace to a source, and is each source on your approved list? A draft that cites unverified sources should be sent back before any edit.
2. **Claims.** Are the numbers, dates and names right against the source? Agents are fluent, which makes errors easy to miss.
3. **Fit.** Is this for the right audience and the right scope? Does it respect the guardrails?
4. **Voice.** Does it sound like you? Fix this last, because earlier checks may change the text.
5. **Format.** Are the LinkedIn version, the SEO description and the tags consistent with the main piece?

## Make edits visible

Edit with tracked changes rather than overwriting. Visible edits let a second reviewer see what the first changed, and they show you patterns. If reviewers keep deleting the same kind of sentence, that is an instruction to fix upstream, in the standard or in the source list, rather than something to fix by hand each week.

Keep a history of each draft so any version can be restored, and a log across all records that shows who or what changed what. The log should distinguish a person's edit from an agent's, because you will want to ask different questions about each.

## Keep the queue manageable

Review fails when the queue grows faster than people can read it. Three habits help:

- **Review by status, not by pile.** A board with one column per status shows what is waiting and what is stuck.
- **Compare candidates side by side** when a topic produced more than one draft, and pick one rather than merging three.
- **Use the keyboard.** Moving to the next draft and setting its status without the mouse is a real saving across a few dozen drafts.

## Multiple reviewers and multiple clients

Give each client or campaign its own scope so a reviewer working on one cannot accidentally apply the wrong voice. Assign a record to a named person so it is clear who owns the decision. When translations are produced from an approved draft, review them as separate drafts: a translation can be faithful and still read wrong to a native speaker.

## What to measure

- **Time in review:** from ready for review to a decision.
- **Approval rate without heavy edits:** a rising rate says the upstream standard is working.
- **Rejection reasons:** group them; the biggest group is your next fix.
- **Unverified-source rate:** how often drafts cite sources outside your list.

For how the earlier stages feed review, see the [content pipeline setup guide](/resources/content-pipeline-setup-guide).`,
  faq: [
    {
      question: 'What does human-in-the-loop mean for AI content?',
      answer:
        'It means a person makes the decisions that carry risk, such as approving a topic and approving a draft, while the agents do the reading and first drafting. The person sees the sources and the edit history when deciding.',
    },
    {
      question: 'How do I keep brand voice consistent across reviewers?',
      answer:
        'Write the voice, priorities, services and guardrails down once for each client, project or campaign, keep them next to the work, and have every reviewer check against the same text.',
    },
    {
      question: 'Should reviewers edit drafts directly?',
      answer:
        'Yes, with tracked changes, so that edits are visible to the next reviewer and so repeated corrections can be turned into upstream fixes.',
    },
    {
      question: 'Why approve topics before drafts are written?',
      answer:
        'It is the cheapest decision in the pipeline. It stops drafts being written on topics you would not publish and keeps the review queue small.',
    },
  ],
  related: ['content-pipeline-setup-guide', 'what-are-marketing-agents', 'marketing-agents-glossary'],
  cta: {
    heading: 'Review drafts with their sources and history beside them',
    body: 'Marketing Agents puts topics and drafts on a board with tracked changes, source checks and a log of every edit.',
  },
};
