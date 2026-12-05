import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { RESOURCES, getResource } from '@/content/public/resources';
import { resourceMetadata } from '@/lib/public-seo';
import { ArticleView } from '@/components/public/article-view';

interface Props {
  params: Promise<{ slug: string }>;
}

/** Every article is known at build time; an unknown slug is a 404, not a render. */
export const dynamicParams = false;

export function generateStaticParams() {
  return RESOURCES.map((r) => ({ slug: r.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const article = getResource(slug);
  return article ? resourceMetadata(article) : { title: 'Not found', robots: { index: false } };
}

export default async function ResourcePage({ params }: Props) {
  const { slug } = await params;
  const article = getResource(slug);
  if (!article) notFound();
  return <ArticleView article={article} />;
}
