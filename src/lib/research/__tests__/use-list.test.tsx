// The pager's page size must be the one asked of the server (startsim-50b55).
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ listEntities: vi.fn() }));
vi.mock('@/lib/foundry-api', () => api);

import { tablePaging, useResearchList } from '../use-list';

describe('useResearchList', () => {
  it('asks the server for the page size its pager uses, on every page', async () => {
    api.listEntities.mockResolvedValue({ count: 30, next: null, previous: null, results: [] });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { result } = renderHook(() => useResearchList('news_item', () => ({ search: 'tray' })), {
      wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
    });
    await waitFor(() => expect(result.current.total).toBe(30));
    const size = String(tablePaging(result.current).pageSize);
    expect(api.listEntities).toHaveBeenLastCalledWith('news_item', 1, { search: 'tray', page_size: size });

    act(() => result.current.setPage(2));
    await waitFor(() => expect(api.listEntities).toHaveBeenLastCalledWith('news_item', 2, { search: 'tray', page_size: size }));
  });
});
