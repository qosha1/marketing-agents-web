import * as React from 'react';
import { render, screen, within } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href as string} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock('next/font/google', () => ({
  Geist: () => ({ variable: 'geist' }),
  Geist_Mono: () => ({ variable: 'geist-mono' }),
}));

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));

import PublicLayout from '../layout';
import WelcomePage, { metadata as welcomeMeta } from '../welcome/page';
import ResourcesIndexPage, { metadata as indexMeta } from '../resources/page';
import ResourcePage, { generateMetadata, generateStaticParams } from '../resources/[slug]/page';
import { RESOURCES } from '@/content/public/resources';
import sitemap from '@/app/sitemap';
import robots from '@/app/robots';
import { metadata as rootMeta } from '@/app/layout';

beforeAll(() => {
  // TableOfContents observes headings for scroll-spy; jsdom has no IntersectionObserver.
  globalThis.IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  } as unknown as typeof IntersectionObserver;
});

function jsonLdTypes(container: HTMLElement): string[] {
  return [...container.querySelectorAll('script[type="application/ld+json"]')].map(
    (s) => JSON.parse(s.textContent ?? '{}')['@type'] as string,
  );
}

function headingLevels(container: HTMLElement): number[] {
  return [...container.querySelectorAll('h1,h2,h3,h4')].map((h) => Number(h.tagName[1]));
}

/** No heading may skip a level going down (h1 -> h3 is a skip; h3 -> h2 is fine). */
function expectNoSkippedLevels(levels: number[]) {
  expect(levels[0]).toBe(1);
  for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1]).toBeLessThanOrEqual(1);
}

describe('landing page', () => {
  it('renders one h1, ordered headings, the CTAs and its JSON-LD', () => {
    const { container } = render(<WelcomePage />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expectNoSkippedLevels(headingLevels(container));
    for (const id of ['problem', 'how-it-works', 'capabilities', 'trust', 'use-cases', 'faq']) {
      expect(container.querySelector(`#${id}`), `section #${id}`).not.toBeNull();
    }
    expect(screen.getAllByRole('link', { name: 'Get started' }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: 'Sign in' }).length).toBeGreaterThan(0);
    expect(jsonLdTypes(container)).toEqual(['Organization', 'WebSite', 'WebPage', 'FAQPage']);
  });

  it('is indexable and has a canonical URL', () => {
    expect(welcomeMeta.robots).toMatchObject({ index: true, follow: true });
    expect(welcomeMeta.alternates?.canonical).toMatch(/\/welcome$/);
  });
});

describe('resources index', () => {
  it('lists every article with a link to it', () => {
    const { container } = render(<ResourcesIndexPage />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expectNoSkippedLevels(headingLevels(container));
    for (const a of RESOURCES) {
      const link = container.querySelector(`a[href="/resources/${a.slug}"]`);
      expect(link, a.slug).not.toBeNull();
    }
    expect(jsonLdTypes(container)).toEqual(['CollectionPage', 'ItemList', 'BreadcrumbList']);
    expect(indexMeta.robots).toMatchObject({ index: true });
  });
});

describe.each(RESOURCES.map((r) => [r.slug] as const))('resource /%s', (slug) => {
  it('renders the article, its related links, FAQ, CTA and JSON-LD', async () => {
    const ui = await ResourcePage({ params: Promise.resolve({ slug }) });
    const { container } = render(ui);
    const article = RESOURCES.find((r) => r.slug === slug)!;

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(article.title);
    expectNoSkippedLevels(headingLevels(container));
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Key takeaways' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Keep reading' })).toBeInTheDocument();
    expect(within(container).getAllByRole('link', { name: 'Get started' }).length).toBeGreaterThan(0);

    const types = jsonLdTypes(container);
    expect(types).toEqual(
      expect.arrayContaining(['Article', 'BreadcrumbList', 'FAQPage', ...(article.howTo ? ['HowTo'] : []), ...(article.glossary ? ['DefinedTermSet'] : [])]),
    );
  });

  it('has canonical, Open Graph article metadata and is indexable', async () => {
    const meta = await generateMetadata({ params: Promise.resolve({ slug }) });
    expect(meta.alternates?.canonical).toMatch(new RegExp(`/resources/${slug}$`));
    expect(meta.openGraph).toMatchObject({ type: 'article' });
    expect(meta.robots).toMatchObject({ index: true });
    expect(String(meta.description).length).toBeGreaterThan(60);
  });
});

describe('resource routing', () => {
  it('pre-renders exactly the registered slugs and 404s the rest', async () => {
    expect(generateStaticParams().map((p) => p.slug)).toEqual(RESOURCES.map((r) => r.slug));
    await expect(ResourcePage({ params: Promise.resolve({ slug: 'nope' }) })).rejects.toThrow('NEXT_NOT_FOUND');
    const meta = await generateMetadata({ params: Promise.resolve({ slug: 'nope' }) });
    expect(meta.robots).toMatchObject({ index: false });
  });
});

describe('public layout', () => {
  it('has a skip link, main landmark, header and footer with the sign-in CTA', () => {
    render(
      <PublicLayout>
        <p>content</p>
      </PublicLayout>,
    );
    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveAttribute('href', '#main');
    expect(screen.getByRole('main')).toHaveTextContent('content');
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Sign in' })[0]).toHaveAttribute('href', '/');
  });
});

describe('crawling', () => {
  it('sitemap lists the landing page, the index and every article, and nothing from the app', () => {
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    expect(urls).toEqual(['/welcome', '/resources', ...RESOURCES.map((r) => `/resources/${r.slug}`)]);
  });

  it('robots allows the public prefixes, disallows the rest, and points at the sitemap', () => {
    const r = robots();
    const rule = Array.isArray(r.rules) ? r.rules[0] : r.rules;
    expect(rule.allow).toEqual(expect.arrayContaining(['/welcome', '/resources']));
    expect(rule.disallow).toContain('/');
    expect(String(r.sitemap)).toMatch(/\/sitemap\.xml$/);
  });

  it('the app root layout stays noindex', () => {
    expect(rootMeta.robots).toMatchObject({ index: false, follow: false });
  });
});
