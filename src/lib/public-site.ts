/**
 * Constants and URL helpers for the public marketing site (landing + resources).
 *
 * The public routes live in the `(public)` route group, outside the sign-in wall
 * in `(dashboard)/layout.tsx`. Everything that needs an absolute URL (canonical,
 * Open Graph, JSON-LD, sitemap) goes through `absoluteUrl` so it is set in one
 * place: NEXT_PUBLIC_SITE_URL, e.g. https://marketing-agents.example.com.
 */
import { FOUNDRY } from '@/foundry.config';

export const SITE_NAME = FOUNDRY.name;

/** Path of the public landing page. `/` stays the signed-in dashboard. */
export const LANDING_PATH = '/welcome';
export const RESOURCES_PATH = '/resources';

/** The public site's origin, without a trailing slash. */
export function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/+$/, '');
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel.replace(/\/+$/, '')}`;
  return 'http://localhost:3000';
}

export function absoluteUrl(path: string): string {
  return `${siteUrl()}${path.startsWith('/') ? path : `/${path}`}`;
}

export const PUBLIC_NAV: ReadonlyArray<{ href: string; label: string }> = [
  { href: LANDING_PATH, label: 'Product' },
  { href: RESOURCES_PATH, label: 'Resources' },
];

/** Public paths that are indexable. Everything else on the origin is the app. */
export const PUBLIC_PATH_PREFIXES = [LANDING_PATH, RESOURCES_PATH] as const;

/** True for the public marketing routes (`/welcome`, `/resources`, `/resources/<slug>`), which render outside the app's providers. */
export function isPublicPath(pathname: string | null): boolean {
  if (!pathname) return false;
  return PUBLIC_PATH_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
