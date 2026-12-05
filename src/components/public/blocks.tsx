import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { cn } from '@startsimpli/ui/utils';
import type { CtaBlock, FaqItem, LandingCard } from '@/content/public/types';
import { RESOURCES_PATH } from '@/lib/public-site';
import type { ResourceArticle } from '@/content/public/types';
import { GetStartedLink } from './auth-cta';
import { ICONS } from './icons';

/** A page section with a consistent gutter and heading level (h2 under the page h1). */
export function Section({
  id,
  heading,
  intro,
  tone = 'plain',
  children,
}: {
  id?: string;
  heading: string;
  intro?: string;
  tone?: 'plain' | 'muted';
  children: ReactNode;
}) {
  const headingId = id ? `${id}-heading` : undefined;
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className={cn('scroll-mt-16 py-14 sm:py-20', tone === 'muted' && 'bg-muted')}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2 id={headingId} className="max-w-3xl text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {heading}
        </h2>
        {intro && <p className="mt-3 max-w-3xl text-base text-foreground/80 sm:text-lg">{intro}</p>}
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}

/** Icon + title + body cards. `h3` titles sit under the section's h2. */
export function CardGrid({ items, columns = 3 }: { items: LandingCard[]; columns?: 2 | 3 }) {
  return (
    <ul className={cn('grid gap-6', columns === 3 ? 'sm:grid-cols-2 lg:grid-cols-3' : 'sm:grid-cols-2')}>
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        return (
          <li key={item.title} className="rounded-xl border border-border bg-card p-6">
            {Icon && (
              <span className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-primary-50 text-primary-700">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
            )}
            <h3 className="text-lg font-semibold text-foreground">{item.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-foreground/80">{item.body}</p>
          </li>
        );
      })}
    </ul>
  );
}

/** Native <details> accordion: keyboard accessible, no JavaScript, and the answers stay in the HTML for crawlers. */
export function FaqList({ items, headingLevel = 3 }: { items: FaqItem[]; headingLevel?: 2 | 3 }) {
  const H = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <div className="divide-y divide-border rounded-xl border border-border bg-card">
      {items.map((item) => (
        <details key={item.question} className="group px-5 py-4">
          <summary className="flex cursor-pointer list-none items-start justify-between gap-4 rounded-sm">
            <H className="text-base font-semibold text-foreground">{item.question}</H>
            <span aria-hidden="true" className="mt-0.5 text-primary-700 transition-transform group-open:rotate-45">+</span>
          </summary>
          <p className="mt-3 text-sm leading-relaxed text-foreground/80">{item.answer}</p>
        </details>
      ))}
    </div>
  );
}

/** The closing call to action: one heading, one sentence, the two ways into the app. */
export function CtaBand({ cta, labelledBy = 'cta-heading' }: { cta: CtaBlock; labelledBy?: string }) {
  return (
    <section aria-labelledby={labelledBy} className="bg-primary-700">
      <div className="mx-auto max-w-4xl px-4 py-14 text-center sm:px-6 sm:py-16">
        <h2 id={labelledBy} className="text-2xl font-bold text-white sm:text-3xl">{cta.heading}</h2>
        <p className="mx-auto mt-3 max-w-2xl text-base text-primary-50">{cta.body}</p>
        <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
          <GetStartedLink variant="inverse" />
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-white/60 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10"
          >
            Sign in
          </Link>
        </div>
      </div>
    </section>
  );
}

export function ResourceCard({ article, headingLevel = 3 }: { article: ResourceArticle; headingLevel?: 2 | 3 }) {
  const H = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <li>
      <Link
        href={`${RESOURCES_PATH}/${article.slug}`}
        className="group flex h-full flex-col rounded-xl border border-border bg-card p-6 transition-shadow hover:shadow-md"
      >
        <span className="text-xs font-semibold uppercase tracking-wide text-primary-700">{article.category}</span>
        <H className="mt-2 text-lg font-semibold text-foreground group-hover:text-primary-700">{article.title}</H>
        <p className="mt-2 flex-1 text-sm leading-relaxed text-foreground/80">{article.excerpt}</p>
        <span className="mt-4 flex items-center justify-between text-sm text-foreground/70">
          <span>{article.readMinutes} min read</span>
          <span className="inline-flex items-center gap-1 font-medium text-primary-700">
            Read <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </span>
      </Link>
    </li>
  );
}
