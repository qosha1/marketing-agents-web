import Link from 'next/link';
import { LANDING_PATH, PUBLIC_NAV, SITE_NAME } from '@/lib/public-site';
import { GetStartedLink, SignInLink } from './auth-cta';

/**
 * Marketing header. Navigation is plain links and the phone menu is a native
 * <details>, so it works without client JavaScript. The Sign in / Get started
 * pair is the one path into the app.
 */
export function PublicHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href={LANDING_PATH} className="flex items-center gap-2 font-semibold text-foreground">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="" width={28} height={28} className="h-7 w-7" />
          <span>{SITE_NAME}</span>
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-6 sm:flex">
          {PUBLIC_NAV.map((item) => (
            <Link key={item.href} href={item.href} className="text-sm font-medium text-foreground hover:text-primary-700">
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 sm:flex">
          <SignInLink />
          <GetStartedLink />
        </div>

        <details className="group relative sm:hidden">
          <summary className="flex cursor-pointer list-none items-center rounded-md border border-border bg-card px-3 py-2 text-sm font-medium text-foreground">
            Menu
          </summary>
          <div className="absolute right-0 mt-2 w-56 rounded-lg border border-border bg-card p-3 shadow-lg">
            <nav aria-label="Mobile" className="flex flex-col gap-1">
              {PUBLIC_NAV.map((item) => (
                <Link key={item.href} href={item.href} className="rounded-md px-3 py-2 text-sm font-medium text-foreground hover:bg-muted">
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
              <SignInLink />
              <GetStartedLink />
            </div>
          </div>
        </details>
      </div>
    </header>
  );
}
