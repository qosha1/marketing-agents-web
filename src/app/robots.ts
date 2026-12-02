import type { MetadataRoute } from 'next';
import { PUBLIC_PATH_PREFIXES, absoluteUrl } from '@/lib/public-site';

/**
 * Crawlers may read the public marketing routes and nothing else. The app lives
 * at the same origin (the dashboard is `/`), so the rule is "allow the public
 * prefixes, disallow the rest", and the app's pages also carry a noindex tag
 * from the root layout.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: [...PUBLIC_PATH_PREFIXES, '/logo.svg', '/_next/static/'],
        disallow: ['/'],
      },
    ],
    sitemap: absoluteUrl('/sitemap.xml'),
  };
}
