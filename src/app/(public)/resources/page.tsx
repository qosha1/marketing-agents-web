import type { Metadata } from 'next';
import { JsonLd } from '@startsimpli/ui/blog';
import { RESOURCES } from '@/content/public/resources';
import { RESOURCES_PATH } from '@/lib/public-site';
import { pageMetadata, resourcesIndexJsonLd } from '@/lib/public-seo';
import { CtaBand, ResourceCard } from '@/components/public/blocks';

const TITLE = 'Resources: guides on marketing agents and content pipelines';
const DESCRIPTION =
  'Guides and references on marketing agents, content pipelines, source selection and human review, from the team behind Marketing Agents.';

export const metadata: Metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: RESOURCES_PATH,
  keywords: ['marketing agents guides', 'content pipeline guide', 'AI content review'],
});

export default function ResourcesIndexPage() {
  return (
    <>
      <JsonLd data={resourcesIndexJsonLd(RESOURCES)} />
      <section aria-labelledby="resources-heading" className="bg-gradient-to-b from-primary-50 to-background">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <p className="text-sm font-semibold uppercase tracking-wide text-primary-700">Resources</p>
          <h1 id="resources-heading" className="mt-3 max-w-3xl text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Guides on marketing agents, content pipelines and review
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-foreground/80">
            Practical reading for marketing leads and founders setting up agent-assisted content work: what agents are
            for, how to build the pipeline, and how to keep people in control.
          </p>
        </div>
      </section>
      <section aria-label="All resources" className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {RESOURCES.map((article) => (
            <ResourceCard key={article.slug} article={article} headingLevel={2} />
          ))}
        </ul>
      </section>
      <CtaBand
        cta={{
          heading: 'Try the workflow these guides describe',
          body: 'Sign in to open your workspace, or create an account to get started.',
        }}
      />
    </>
  );
}
