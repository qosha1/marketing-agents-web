/**
 * Shapes of the public site's content. Adding a resource article is adding one
 * object that satisfies `ResourceArticle` and listing it in `resources/index.ts`;
 * no route or component changes. `__tests__/content.test.ts` validates every entry.
 */

export type ResourceCategory = 'Concepts' | 'Guides' | 'Reference';

export interface FaqItem {
  question: string;
  answer: string;
}

export interface CtaBlock {
  heading: string;
  body: string;
}

export interface HowToStep {
  name: string;
  text: string;
}

export interface GlossaryTerm {
  term: string;
  definition: string;
}

export interface ResourceArticle {
  /** URL segment under /resources. Lowercase letters, digits and hyphens. */
  slug: string;
  /** The page <h1> and the SERP title (the site name is appended by the layout template). */
  title: string;
  /** Meta description, 70 to 170 characters. */
  description: string;
  /** One or two sentences for index cards and the hero. */
  excerpt: string;
  category: ResourceCategory;
  keywords: string[];
  /** ISO dates (YYYY-MM-DD). */
  publishedAt: string;
  updatedAt: string;
  readMinutes: number;
  /** The short answer: 3 to 5 bullets shown above the body. */
  takeaways: string[];
  /** Markdown (GFM). Sections are `##`; tables and blockquote callouts are allowed. */
  body: string;
  faq: FaqItem[];
  /** Slugs of other resources, shown as "Keep reading". */
  related: string[];
  cta: CtaBlock;
  /** When present the page also emits HowTo JSON-LD. */
  howTo?: { name: string; steps: HowToStep[] };
  /** When present the page also emits DefinedTermSet JSON-LD. */
  glossary?: GlossaryTerm[];
}

export interface LandingStep {
  title: string;
  body: string;
}

export interface LandingCard {
  title: string;
  body: string;
  /** Name of a lucide icon registered in components/public/icons.ts. */
  icon: string;
}

export interface LandingContent {
  meta: { title: string; description: string; keywords: string[] };
  hero: {
    eyebrow: string;
    headline: string;
    subhead: string;
    primaryCta: string;
    secondaryCta: { label: string; href: string };
    facts: string[];
  };
  problem: { heading: string; intro: string; points: LandingCard[] };
  how: { heading: string; intro: string; steps: LandingStep[] };
  capabilities: { heading: string; intro: string; items: LandingCard[] };
  trust: { heading: string; intro: string; points: LandingCard[] };
  useCases: { heading: string; intro: string; items: Array<{ audience: string; body: string }> };
  faq: FaqItem[];
  finalCta: CtaBlock;
}
