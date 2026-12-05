'use client';

import { Suspense } from 'react';
import { usePathname } from 'next/navigation';
import { AuthProvider } from '@startsimpli/auth';
import { QueryProvider, Toaster } from '@startsimpli/ui';
import { ApiTokenBridge } from '@/infrastructure/auth/api-token-bridge';
import { isPublicPath } from '@/lib/public-site';

/**
 * The app's client providers, moved here unchanged from the root layout.
 *
 * Public marketing routes (see `isPublicPath`) skip them on purpose: AuthProvider
 * refreshes the session on mount, and a visitor with no session would trigger a
 * failing token request, a console error and a pointless round trip on every
 * public page view. Those pages use no auth or query state.
 */
export function AppProviders({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (isPublicPath(pathname)) return <>{children}</>;

  return (
    <>
      {/* No loginPath: avoids a global redirect-to-login on the first no-token
        401 that would bounce public pages. Protected routes are guarded by
        (dashboard)/layout.tsx instead. Matches present-web / vault-web.

        mePath: a tenant fork receives a TENANT-scoped token (aud=tenant:<slug>)
        that central's /api/v1/auth/me/ rejects (401). Resolve identity from
        our OWN backend's /api/v1/whoami/ (JWKS-verified offline) via the
        same-origin /api proxy. The shared normalizer maps the whoami shape
        {sub,email,company_id,org_id,role} to the auth User. (startsim-cotv) */}
      <AuthProvider
        config={{
          apiBaseUrl: process.env.NEXT_PUBLIC_API_URL ?? '',
          mePath: '/api/v1/whoami/',
        }}
      >
        <ApiTokenBridge />
        <QueryProvider>
          <Suspense fallback={null}>
            {children}
            <Toaster />
          </Suspense>
        </QueryProvider>
      </AuthProvider>
    </>
  );
}
