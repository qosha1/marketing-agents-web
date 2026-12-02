import type { MetadataRoute } from 'next';
import { RESOURCES } from '@/content/public/resources';
import { LANDING_PATH, RESOURCES_PATH, absoluteUrl } from '@/lib/public-site';

/**
 * The sitemap lists the public marketing routes only. The signed-in app is not
 * listed and is disallowed in robots.ts. Resources come from the registry, so a
 * new article appears here without editing this file.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const latest = RESOURCES.map((r) => r.updatedAt).sort().at(-1);
  return [
    { url: absoluteUrl(LANDING_PATH), changeFrequency: 'monthly', priority: 1, ...(latest && { lastModified: new Date(latest) }) },
    { url: absoluteUrl(RESOURCES_PATH), changeFrequency: 'weekly', priority: 0.8, ...(latest && { lastModified: new Date(latest) }) },
    ...RESOURCES.map((r) => ({
      url: absoluteUrl(`${RESOURCES_PATH}/${r.slug}`),
      lastModified: new Date(r.updatedAt),
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    })),
  ];
}
