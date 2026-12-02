import type { ResourceArticle } from '../types';
import { whatAreMarketingAgents } from './what-are-marketing-agents';
import { contentPipelineSetupGuide } from './content-pipeline-setup-guide';
import { humanInTheLoopReview } from './human-in-the-loop-review-brand-voice';
import { choosingSources } from './choosing-sources-signal-vs-noise';
import { marketingAgentsGlossary } from './marketing-agents-glossary';

/**
 * The resource registry. To publish an article, add its file here: the index,
 * the article route, the sitemap and the related-links all read this list.
 */
export const RESOURCES: readonly ResourceArticle[] = [
  whatAreMarketingAgents,
  contentPipelineSetupGuide,
  humanInTheLoopReview,
  choosingSources,
  marketingAgentsGlossary,
];

export function getResource(slug: string): ResourceArticle | undefined {
  return RESOURCES.find((r) => r.slug === slug);
}

export function relatedResources(article: ResourceArticle): ResourceArticle[] {
  return article.related.flatMap((slug) => {
    const found = getResource(slug);
    return found ? [found] : [];
  });
}
