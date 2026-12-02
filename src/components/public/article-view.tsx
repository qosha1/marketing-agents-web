import Link from 'next/link';
import { MarkdownRenderer, TableOfContents, JsonLd } from '@startsimpli/ui/blog';
import type { ResourceArticle } from '@/content/public/types';
import { relatedResources } from '@/content/public/resources';
import { LANDING_PATH, RESOURCES_PATH } from '@/lib/public-site';
import { resourceJsonLd } from '@/lib/public-seo';
import { CtaBand, FaqList, ResourceCard } from './blocks';

function formatDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/**
 * One resource page, built from a ResourceArticle: breadcrumb, h1, meta line,
 * key takeaways, table of contents rail, markdown body (tables and callouts come
 * from the shared renderer), FAQ, related resources and the closing CTA.
 */
export function ArticleView({ article }: { article: ResourceArticle }) {
  const related = relatedResources(article);
  return (
    <>
      <JsonLd data={resourceJsonLd(article)} />
      <article className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <nav aria-label="Breadcrumb" className="mb-6 text-sm">
          <ol className="flex flex-wrap items-center gap-2 text-foreground/70">
            <li><Link href={LANDING_PATH} className="underline-offset-2 hover:underline">Home</Link></li>
            <li aria-hidden="true">/</li>
            <li><Link href={RESOURCES_PATH} className="underline-offset-2 hover:underline">Resources</Link></li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-foreground">{article.title}</li>
          </ol>
        </nav>

        <header className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary-700">{article.category}</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">{article.title}</h1>
          <p className="mt-4 text-lg text-foreground/80">{article.excerpt}</p>
          <p className="mt-4 text-sm text-foreground/70">
            Updated <time dateTime={article.updatedAt}>{formatDate(article.updatedAt)}</time> · {article.readMinutes} min read
          </p>
        </header>

        <div className="mt-10 grid gap-10 lg:grid-cols-12">
          <aside className="hidden lg:col-span-3 lg:block" aria-label="On this page">
            <div className="sticky top-24">
              <TableOfContents content={article.body} />
            </div>
          </aside>

          <div className="min-w-0 lg:col-span-9">
            <section aria-labelledby="takeaways" className="mb-10 max-w-3xl rounded-xl border border-primary-200 bg-primary-50 p-6">
              <h2 id="takeaways" className="text-base font-semibold text-primary-900">Key takeaways</h2>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-primary-900">
                {article.takeaways.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </section>

            <div className="max-w-3xl [&_a]:text-primary-700 [&_.prose]:text-base">
              <MarkdownRenderer content={article.body} />
            </div>

            {article.faq.length > 0 && (
              <section aria-labelledby="faq" className="mt-14 max-w-3xl">
                <h2 id="faq" className="mb-4 text-2xl font-bold text-foreground">Frequently asked questions</h2>
                <FaqList items={article.faq} />
              </section>
            )}

            {related.length > 0 && (
              <section aria-labelledby="keep-reading" className="mt-14">
                <h2 id="keep-reading" className="mb-4 text-2xl font-bold text-foreground">Keep reading</h2>
                <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {related.map((r) => (
                    <ResourceCard key={r.slug} article={r} />
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      </article>
      <CtaBand cta={article.cta} labelledBy="article-cta" />
    </>
  );
}
