import Link from 'next/link';
import { RESOURCES } from '@/content/public/resources';
import { LANDING_PATH, RESOURCES_PATH, SITE_NAME } from '@/lib/public-site';

export function PublicFooter() {
  return (
    <footer className="border-t border-border bg-muted">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-3 sm:px-6">
        <div>
          <p className="font-semibold text-foreground">{SITE_NAME}</p>
          <p className="mt-2 text-sm text-foreground/80">
            Agents read, sort and draft. Your team approves and reviews.
          </p>
        </div>
        <nav aria-label="Product">
          <p className="text-sm font-semibold text-foreground">Product</p>
          <ul className="mt-2 space-y-1 text-sm">
            <li><Link href={LANDING_PATH} className="text-foreground/80 underline-offset-2 hover:underline">Overview</Link></li>
            <li><Link href={`${LANDING_PATH}#how-it-works`} className="text-foreground/80 underline-offset-2 hover:underline">How it works</Link></li>
            <li><Link href={`${LANDING_PATH}#faq`} className="text-foreground/80 underline-offset-2 hover:underline">FAQ</Link></li>
            <li><Link href="/" className="text-foreground/80 underline-offset-2 hover:underline">Sign in</Link></li>
          </ul>
        </nav>
        <nav aria-label="Resources">
          <p className="text-sm font-semibold text-foreground">
            <Link href={RESOURCES_PATH} className="hover:underline">Resources</Link>
          </p>
          <ul className="mt-2 space-y-1 text-sm">
            {RESOURCES.map((r) => (
              <li key={r.slug}>
                <Link href={`${RESOURCES_PATH}/${r.slug}`} className="text-foreground/80 underline-offset-2 hover:underline">
                  {r.title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
