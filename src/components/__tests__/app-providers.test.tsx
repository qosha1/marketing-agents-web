import * as React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

let pathname = '/';
vi.mock('next/navigation', () => ({ usePathname: () => pathname }));

const authProviderMounts = vi.fn();
vi.mock('@startsimpli/auth', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => {
    authProviderMounts();
    return <>{children}</>;
  },
}));
vi.mock('@startsimpli/ui', () => ({
  QueryProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  Toaster: () => null,
}));
vi.mock('@/infrastructure/auth/api-token-bridge', () => ({ ApiTokenBridge: () => null }));

import { AppProviders } from '../app-providers';
import { isPublicPath } from '@/lib/public-site';

describe('isPublicPath', () => {
  it.each(['/welcome', '/resources', '/resources/what-are-marketing-agents'])('%s is public', (p) => {
    expect(isPublicPath(p)).toBe(true);
  });
  it.each(['/', '/research', '/research/sources', '/resourcesx', '/welcomed', '/t/topic', '/draft/1', null])(
    '%s is the app',
    (p) => {
      expect(isPublicPath(p)).toBe(false);
    },
  );
});

describe('AppProviders', () => {
  it('mounts the auth provider for app routes, so the sign-in wall is unchanged', () => {
    pathname = '/';
    authProviderMounts.mockClear();
    render(<AppProviders><p>app</p></AppProviders>);
    expect(screen.getByText('app')).toBeInTheDocument();
    expect(authProviderMounts).toHaveBeenCalled();
  });

  it('does not mount it on public routes, so visitors trigger no session refresh', () => {
    pathname = '/welcome';
    authProviderMounts.mockClear();
    render(<AppProviders><p>public</p></AppProviders>);
    expect(screen.getByText('public')).toBeInTheDocument();
    expect(authProviderMounts).not.toHaveBeenCalled();
  });
});
