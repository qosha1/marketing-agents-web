'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { buildCentralAuthUrl } from '@startsimpli/auth';
import { resolveAppSlug } from '@/lib/api';
import { cn } from '@startsimpli/ui/utils';

/**
 * Links from the public site into the app.
 *
 * Both are plain `href="/"` links on the server (the sign-in wall on `/` sends an
 * unauthenticated visitor to central sign-in and brings them back), so the CTA
 * works with JavaScript off and during server render. After mount, Get started
 * is upgraded to the central sign-up page with a return to this origin. The auth
 * host and app slug are resolved at runtime in the browser, as in lib/api.ts.
 */
const base =
  'inline-flex items-center justify-center rounded-md px-4 py-2 text-sm font-semibold transition-colors';
const styles = {
  primary: `${base} bg-primary-600 text-white hover:bg-primary-700`,
  secondary: `${base} border border-border bg-card text-foreground hover:bg-muted`,
  inverse: `${base} bg-white text-primary-700 hover:bg-primary-50`,
} as const;

type Variant = keyof typeof styles;

const noSubscription = () => () => {};

/** `/` on the server and during hydration, the central sign-up URL once mounted in the browser. */
function useSignupHref(): string {
  return useSyncExternalStore(
    noSubscription,
    () =>
      buildCentralAuthUrl('signup', {
        app: resolveAppSlug(),
        returnTo: `${window.location.origin}/`,
      }),
    () => '/',
  );
}

export function SignInLink({ variant = 'secondary', className }: { variant?: Variant; className?: string }) {
  return (
    <Link href="/" className={cn(styles[variant], className)}>
      Sign in
    </Link>
  );
}

export function GetStartedLink({
  variant = 'primary',
  className,
  label = 'Get started',
}: {
  variant?: Variant;
  className?: string;
  label?: string;
}) {
  const href = useSignupHref();
  return (
    <a href={href} className={cn(styles[variant], className)}>
      {label}
    </a>
  );
}
