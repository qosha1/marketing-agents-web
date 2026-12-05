// The generic table must ask the server for the page size its pager uses (startsim-dnwhl).
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { describe, expect, it, vi } from 'vitest';

const table = vi.hoisted(() => ({ pagination: undefined as undefined | { pageSize: number; onPageChange: (page: number) => void } }));
vi.mock('@startsimpli/ui', async () => ({
  UnifiedTable: (props: { pagination?: typeof table.pagination }) => {
    table.pagination = props.pagination;
    return null;
  },
  Button: () => null,
  ABSENCE_DASH: '—',
  scopeAbsence: () => null,
  ScopeAbsence: () => null,
  ScopeNotice: () => null,
  BaseDialog: () => null,
}));
vi.mock('@startsimpli/ui/collection', async () => ({
  ...(await vi.importActual<object>('@startsimpli/ui/collection')),
  ReviewDrawer: () => null,
  InlineReviewActions: () => null,
}));
vi.mock('@/components/entity-detail-drawer', () => ({
  EntityDetailDrawer: () => null,
  GoodExampleToggle: () => null,
  RecordEditFields: () => null,
  TopicDrafts: () => null,
}));
vi.mock('@/components/record-form', () => ({ RecordForm: () => null }));
vi.mock('next/navigation', () => ({
  useParams: () => ({ typeKey: 'vendor' }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/t/vendor',
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}));

const api = vi.hoisted(() => ({ listEntities: vi.fn(async () => ({ count: 45, results: [] })) }));
vi.mock('@/lib/foundry-api', () => ({
  ...api,
  listTypes: vi.fn(async () => ({
    results: [{ id: 1, key: 'vendor', label: 'Vendor', attributes: [{ id: 1, name: 'title', label: 'Title', dataType: 'string', config: {} }] }],
  })),
  listAllEntities: vi.fn(async () => []),
  fetchScopeAccess: vi.fn(async () => ({ access: null, readableCount: 45 })),
  collectionClient: { listTypes: vi.fn(), listAllEntities: vi.fn(), updateEntity: vi.fn() },
}));

import TypeRecordsPage from '../page';

describe('the generic records table', () => {
  it('asks for the page size its pager uses, on every page', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(createElement(QueryClientProvider, { client }, createElement(TypeRecordsPage)));
    await waitFor(() => expect(table.pagination).toBeDefined());
    const size = String(table.pagination!.pageSize);
    await waitFor(() => expect(api.listEntities).toHaveBeenCalledWith('vendor', 1, { page_size: size }));

    act(() => table.pagination!.onPageChange(2));
    await waitFor(() => expect(api.listEntities).toHaveBeenLastCalledWith('vendor', 2, { page_size: size }));
  });
});
