/**
 * Metadata and JSON-LD for the public site. Generators from @startsimpli/api/blog
 * are reused where they fit (Article, BreadcrumbList, FAQPage, WebPage, ItemList,
 * CollectionPage); HowTo and DefinedTermSet are not in the shared package, so
 * they are built here.
 */
import type { Metadata } from 'next';
import { createStructuredData } from '@startsimpli/api/blog';
import type { ResourceArticle } from '@/content/public/types';
import {
  LANDING_PATH,
  RESOURCES_PATH,
  SITE_NAME,
  absoluteUrl,
  siteUrl,
} from '@/lib/public-site';

export function structuredData() {
  return createStructuredData({
    siteName: SITE_NAME,
    baseUrl: siteUrl(),
    logoUrl: absoluteUrl('/logo.svg'),
  });
}

const INDEXABLE: NonNullable<Metadata['robots']> = {
  index: true,
  follow: true,
  googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
};

interface PageMetaInput {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
  type?: 'website' | 'article';
  publishedTime?: string;
  modifiedTime?: string;
}

/** Title, description, canonical, Open Graph, Twitter and robots for one public page. */
export function pageMetadata(input: PageMetaInput): Metadata {
  const url = absoluteUrl(input.path);
  return {
    title: input.title,
    description: input.description,
    keywords: input.keywords,
    alternates: { canonical: url },
    openGraph: {
      title: input.title,
      description: input.description,
      url,
      siteName: SITE_NAME,
      type: input.type ?? 'website',
      locale: 'en_US',
      ...(input.type === 'article'
        ? { publishedTime: input.publishedTime, modifiedTime: input.modifiedTime }
        : {}),
    },
    twitter: { card: 'summary', title: input.title, description: input.description },
    robots: INDEXABLE,
  };
}

export function resourceMetadata(article: ResourceArticle): Metadata {
  return pageMetadata({
    title: article.title,
    description: article.description,
    path: `${RESOURCES_PATH}/${article.slug}`,
    keywords: article.keywords,
    type: 'article',
    publishedTime: article.publishedAt,
    modifiedTime: article.updatedAt,
  });
}

export function wordCount(markdown: string): number {
  return markdown.split(/\s+/).filter(Boolean).length;
}

/** Everything a resource page emits: Article, BreadcrumbList, FAQPage, plus HowTo / DefinedTermSet when the article has them. */
export function resourceJsonLd(article: ResourceArticle): object[] {
  const sd = structuredData();
  const url = absoluteUrl(`${RESOURCES_PATH}/${article.slug}`);
  const nodes: object[] = [
    sd.article(
      {
        headline: article.title,
        description: article.description,
        author: `${SITE_NAME} Team`,
        datePublished: article.publishedAt,
        dateModified: article.updatedAt,
        wordCount: wordCount(article.body),
        articleSection: article.category,
        keywords: article.keywords,
      },
      url,
    ),
    sd.breadcrumb([
      { name: 'Home', url: absoluteUrl(LANDING_PATH) },
      { name: 'Resources', url: absoluteUrl(RESOURCES_PATH) },
      { name: article.title, url },
    ]),
  ];
  if (article.faq.length > 0) nodes.push(sd.faq(article.faq));
  if (article.howTo) {
    nodes.push({
      '@context': 'https://schema.org',
      '@type': 'HowTo',
      name: article.howTo.name,
      description: article.description,
      step: article.howTo.steps.map((s, i) => ({
        '@type': 'HowToStep',
        position: i + 1,
        name: s.name,
        text: s.text,
      })),
    });
  }
  if (article.glossary) {
    nodes.push({
      '@context': 'https://schema.org',
      '@type': 'DefinedTermSet',
      name: article.title,
      url,
      hasDefinedTerm: article.glossary.map((g) => ({
        '@type': 'DefinedTerm',
        name: g.term,
        description: g.definition,
        inDefinedTermSet: url,
      })),
    });
  }
  return nodes;
}

export function resourcesIndexJsonLd(articles: readonly ResourceArticle[]): object[] {
  const sd = structuredData();
  const url = absoluteUrl(RESOURCES_PATH);
  const name = `${SITE_NAME} resources`;
  const description = 'Guides and references on marketing agents, content pipelines and human review.';
  const items = articles.map((a, i) => ({
    name: a.title,
    description: a.excerpt,
    url: absoluteUrl(`${RESOURCES_PATH}/${a.slug}`),
    datePublished: a.publishedAt,
    position: i + 1,
  }));
  return [
    sd.collectionPage(name, description, url, items),
    sd.itemList(name, description, items, url),
    sd.breadcrumb([
      { name: 'Home', url: absoluteUrl(LANDING_PATH) },
      { name: 'Resources', url },
    ]),
  ];
}

export function landingJsonLd(faq: Array<{ question: string; answer: string }>, description: string): object[] {
  const sd = structuredData();
  return [
    sd.organization(),
    sd.website(),
    sd.webPage(SITE_NAME, description, absoluteUrl(LANDING_PATH)),
    sd.faq(faq),
  ];
}
