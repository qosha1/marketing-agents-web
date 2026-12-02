import Link from 'next/link';
import { Check } from 'lucide-react';
import { JsonLd } from '@startsimpli/ui/blog';
import type { LandingContent } from '@/content/public/types';
import { RESOURCES } from '@/content/public/resources';
import { RESOURCES_PATH } from '@/lib/public-site';
import { landingJsonLd } from '@/lib/public-seo';
import { GetStartedLink, SignInLink } from './auth-cta';
import { CardGrid, CtaBand, FaqList, ResourceCard, Section } from './blocks';

/** The landing page, rendered from `LandingContent`. Section order is fixed here; copy lives in content/public/landing.ts. */
export function LandingView({ content }: { content: LandingContent }) {
  const { hero, problem, how, capabilities, trust, useCases, faq, finalCta } = content;
  return (
    <>
      <JsonLd data={landingJsonLd(faq, content.meta.description)} />

      <section aria-labelledby="hero-heading" className="bg-gradient-to-b from-primary-50 to-background">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <p className="text-sm font-semibold uppercase tracking-wide text-primary-700">{hero.eyebrow}</p>
          <h1 id="hero-heading" className="mt-3 max-w-3xl text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            {hero.headline}
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-foreground/80">{hero.subhead}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <GetStartedLink label={hero.primaryCta} className="px-5 py-3 text-base" />
            <SignInLink className="px-5 py-3 text-base" />
            <a
              href={hero.secondaryCta.href}
              className="px-2 py-3 text-base font-medium text-primary-700 underline-offset-2 hover:underline"
            >
              {hero.secondaryCta.label}
            </a>
          </div>
          <ul className="mt-10 grid max-w-4xl gap-3 sm:grid-cols-3">
            {hero.facts.map((fact) => (
              <li key={fact} className="flex gap-2 text-sm text-foreground/80">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary-700" aria-hidden="true" />
                <span>{fact}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <Section id="problem" heading={problem.heading} intro={problem.intro}>
        <CardGrid items={problem.points} />
      </Section>

      <Section id="how-it-works" heading={how.heading} intro={how.intro} tone="muted">
        <ol className="grid gap-6 lg:grid-cols-3">
          {how.steps.map((step, i) => (
            <li key={step.title} className="rounded-xl border border-border bg-card p-6">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-700 text-sm font-bold text-white" aria-hidden="true">
                {i + 1}
              </span>
              <h3 className="mt-4 text-lg font-semibold text-foreground">
                <span className="sr-only">Step {i + 1}: </span>
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-foreground/80">{step.body}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="capabilities" heading={capabilities.heading} intro={capabilities.intro}>
        <CardGrid items={capabilities.items} />
      </Section>

      <Section id="trust" heading={trust.heading} intro={trust.intro} tone="muted">
        <CardGrid items={trust.points} />
      </Section>

      <Section id="use-cases" heading={useCases.heading} intro={useCases.intro}>
        <dl className="grid gap-6 sm:grid-cols-2">
          {useCases.items.map((item) => (
            <div key={item.audience} className="rounded-xl border border-border bg-card p-6">
              <dt className="text-lg font-semibold text-foreground">{item.audience}</dt>
              <dd className="mt-2 text-sm leading-relaxed text-foreground/80">{item.body}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section id="resources" heading="Guides and references" intro="Short, practical reading on how agent-assisted content workflows are set up and kept under control." tone="muted">
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {RESOURCES.slice(0, 3).map((r) => (
            <ResourceCard key={r.slug} article={r} />
          ))}
        </ul>
        <p className="mt-6 text-sm">
          <Link href={RESOURCES_PATH} className="font-medium text-primary-700 underline-offset-2 hover:underline">
            All resources
          </Link>
        </p>
      </Section>

      <Section id="faq" heading="Frequently asked questions">
        <div className="max-w-3xl">
          <FaqList items={faq} />
        </div>
      </Section>

      <CtaBand cta={finalCta} />
    </>
  );
}
