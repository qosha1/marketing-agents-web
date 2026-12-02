import { describe, expect, it } from 'vitest';
import { landing } from '../landing';
import { RESOURCES, getResource, relatedResources } from '../resources';
import { ICONS } from '@/components/public/icons';
import { extractToc } from '@startsimpli/ui/blog';
import { LANDING_PATH, RESOURCES_PATH } from '@/lib/public-site';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const BANNED = /lorem|ipsum|coming soon|\bTODO\b|\bTBD\b|placeholder/i;
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2705}]/u;

function allText(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(allText);
  if (value && typeof value === 'object') return Object.values(value).flatMap(allText);
  return [];
}

describe('resource articles', () => {
  it('has at least four articles', () => {
    expect(RESOURCES.length).toBeGreaterThanOrEqual(4);
  });

  it('has unique, well-formed slugs', () => {
    const slugs = RESOURCES.map((r) => r.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(slug).toMatch(SLUG);
  });

  describe.each(RESOURCES.map((r) => [r.slug, r] as const))('%s', (_slug, article) => {
    it('has SEO-ready metadata', () => {
      expect(article.title.length).toBeGreaterThan(20);
      expect(article.title.length).toBeLessThanOrEqual(110);
      expect(article.description.length).toBeGreaterThanOrEqual(70);
      expect(article.description.length).toBeLessThanOrEqual(165);
      expect(article.keywords.length).toBeGreaterThan(0);
      expect(article.publishedAt).toMatch(ISO);
      expect(article.updatedAt).toMatch(ISO);
      expect(article.updatedAt >= article.publishedAt).toBe(true);
      expect(article.readMinutes).toBeGreaterThan(0);
    });

    it('has takeaways, a body with a real outline, and an FAQ', () => {
      expect(article.takeaways.length).toBeGreaterThanOrEqual(2);
      expect(article.takeaways.length).toBeLessThanOrEqual(5);
      expect(article.faq.length).toBeGreaterThanOrEqual(3);
      const toc = extractToc(article.body);
      expect(toc.length).toBeGreaterThanOrEqual(2);
      // The page owns the h1; the body must not start a second one.
      expect(toc.filter((t) => t.level === 1)).toHaveLength(0);
    });

    it('relates only to articles that exist, and not to itself', () => {
      expect(article.related.length).toBeGreaterThan(0);
      for (const slug of article.related) {
        expect(getResource(slug), `related slug ${slug}`).toBeDefined();
        expect(slug).not.toBe(article.slug);
      }
      expect(relatedResources(article)).toHaveLength(article.related.length);
    });

    it('links internally only to routes that exist', () => {
      const links = [...article.body.matchAll(/\]\((\/[^)\s]*)\)/g)].map((m) => m[1]);
      for (const href of links) {
        const [path] = href.split('#');
        const ok =
          path === LANDING_PATH ||
          path === RESOURCES_PATH ||
          (path.startsWith(`${RESOURCES_PATH}/`) && getResource(path.slice(RESOURCES_PATH.length + 1)) !== undefined);
        expect(ok, `link ${href}`).toBe(true);
      }
    });

    it('has no placeholder text or emoji', () => {
      for (const text of allText(article)) {
        expect(text).not.toMatch(BANNED);
        expect(text).not.toMatch(EMOJI);
      }
    });
  });

  it('howTo steps and glossary terms are complete when present', () => {
    for (const a of RESOURCES) {
      if (a.howTo) {
        expect(a.howTo.steps.length).toBeGreaterThanOrEqual(2);
        for (const s of a.howTo.steps) expect(s.name && s.text).toBeTruthy();
      }
      if (a.glossary) {
        const terms = a.glossary.map((g) => g.term);
        expect(new Set(terms).size).toBe(terms.length);
        expect([...terms]).toEqual([...terms].sort((x, y) => x.localeCompare(y)));
        for (const g of a.glossary) {
          expect(g.definition.length).toBeGreaterThan(20);
          expect(a.body).toContain(`| ${g.term} |`);
        }
      }
    }
    expect(RESOURCES.some((a) => a.howTo)).toBe(true);
    expect(RESOURCES.some((a) => a.glossary)).toBe(true);
  });
});

describe('landing content', () => {
  it('has the sections the template requires', () => {
    expect(landing.hero.headline).toBeTruthy();
    expect(landing.hero.subhead).toBeTruthy();
    expect(landing.hero.primaryCta).toBeTruthy();
    expect(landing.problem.points.length).toBeGreaterThanOrEqual(2);
    expect(landing.how.steps).toHaveLength(3);
    expect(landing.capabilities.items.length).toBeGreaterThanOrEqual(4);
    expect(landing.trust.points.length).toBeGreaterThanOrEqual(3);
    expect(landing.useCases.items.length).toBeGreaterThanOrEqual(3);
    expect(landing.faq.length).toBeGreaterThanOrEqual(5);
    expect(landing.finalCta.heading).toBeTruthy();
  });

  it('names only icons that exist', () => {
    const cards = [...landing.problem.points, ...landing.capabilities.items, ...landing.trust.points];
    for (const c of cards) expect(ICONS[c.icon], `icon ${c.icon}`).toBeDefined();
  });

  it('keeps the meta description within search-result length', () => {
    expect(landing.meta.description.length).toBeGreaterThanOrEqual(70);
    expect(landing.meta.description.length).toBeLessThanOrEqual(165);
  });

  it('has no placeholder text or emoji', () => {
    for (const text of allText(landing)) {
      expect(text).not.toMatch(BANNED);
      expect(text).not.toMatch(EMOJI);
    }
  });
});
