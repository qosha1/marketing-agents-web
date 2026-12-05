import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { page, renderPage } from '@/lib/research/__tests__/page-harness';
import { record } from '@/lib/research/__tests__/fixtures';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/research/settings',
  useSearchParams: () => new URLSearchParams(),
}));
const api = vi.hoisted(() => ({ listEntities: vi.fn(), listTypes: vi.fn(), updateEntity: vi.fn(), createEntity: vi.fn() }));
vi.mock('@/lib/foundry-api', () => api);

import SettingsPage from '../page';

vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });

beforeEach(() => {
  api.listTypes.mockReset().mockResolvedValue(page([{ id: 's', key: 'source', label: 'Source', attributes: [{ id: 'a', name: 'source_type', dataType: 'enum', required: false, config: { choices: ['state_wire', 'advisory'] } }, ...['domain', 'tier', 'active', 'adapter', 'coverage', 'feed_url', 'notes'].map((n, i) => ({ id: `b${i}`, name: n, dataType: n === 'active' ? 'boolean' : n === 'tier' ? 'integer' : 'string', required: false, config: {} }))] }] as never));
  api.listEntities.mockReset().mockResolvedValue(
    page([
      record('s1', 'source', { domain: 'example.gov.local', tier: 1, source_type: 'state_wire', active: true }, { name: 'Example Wire' }),
      record('s2', 'source', { domain: 'x.local', tier: 2, source_type: 'independent_press', active: false }, { name: 'X Press' }),
    ]),
  );
});

describe('Research > Settings (source configuration)', () => {
  it('lists Name, Type, Domain, Tier, Active', async () => {
    renderPage(<SettingsPage />);
    await screen.findByText('Example Wire');
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent?.replace(/\s+/g, ''))).toEqual([
      'Name', 'Type', 'Domain', 'Tier', 'Active',
    ]);
    expect(screen.getByRole('cell', { name: 'State wire' })).toBeInTheDocument();
    expect(screen.getByText('example.gov.local')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'On' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Off' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add source' })).toBeInTheDocument();
  });

  const latestDocument = (ownerSub: string, externalId: string | null = null) => {
    const sources = page([record('s1', 'source', { domain: 'example.gov.local', active: true }, { name: 'Example Wire' })]);
    const documents = page([{ ...record('n1', 'news_item', {}), ownerSub, externalId, createdAt: new Date(Date.now() - 5 * 60_000).toISOString() }]);
    api.listEntities.mockImplementation(async (type: string) => (type === 'news_item' ? documents : sources));
  };

  it('says documents are arriving when a collector wrote the newest one, and offers Type and Active filters', async () => {
    latestDocument('svc:collector');
    renderPage(<SettingsPage />);
    expect(await screen.findByText(/Articles are arriving\. Last one .* ago\./)).toBeInTheDocument();
    expect(screen.getByText('1 source configured')).toBeInTheDocument();
    expect(screen.getByLabelText('Type')).toBeInTheDocument();
    expect(screen.getByLabelText('Active')).toBeInTheDocument();
  });

  it('claims no arrival when the newest document was not written by a collector', async () => {
    latestDocument('1c44a170-person');
    renderPage(<SettingsPage />);
    await screen.findByText('Example Wire');
    await waitFor(() => expect(api.listEntities.mock.calls.some((c) => c[0] === 'news_item')).toBe(true));
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByText(/arriving|arrived/i)).toBeNull();
  });

  it('says when an article was last collected, even though the person who added the source owns it', async () => {
    latestDocument('1c44a170-person', '51954355-fd70-41d6-848a-9a891bcf6ef7|https://trays.example/1');
    renderPage(<SettingsPage />);
    expect(await screen.findByText(/Last article collected .* ago\./)).toBeInTheDocument();
    expect(screen.queryByText(/arriving/i)).toBeNull();
  });

  it('narrows by type and active on the server', async () => {
    renderPage(<SettingsPage />);
    await screen.findByText('Example Wire');
    fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'advisory' } });
    fireEvent.change(screen.getByLabelText('Active'), { target: { value: 'on' } });
    await waitFor(() => {
      const last = api.listEntities.mock.calls.filter((c) => c[0] === 'source').at(-1)!;
      expect(last[2]['attr.source_type']).toBe('advisory');
      expect(last[2]['attr.active']).toBe('true');
    });
  });

  it('Add source asks only for Name, Domain, Tier, Type, Active', async () => {
    renderPage(<SettingsPage />);
    await screen.findByText('Example Wire');
    fireEvent.click(screen.getByRole('button', { name: 'Add source' }));
    const dialog = await screen.findByRole('dialog');
    const labels = Array.from(dialog.querySelectorAll('label')).map((l) => l.textContent?.replace(/[\s*]+/g, '').toLowerCase());
    expect(labels).toEqual(['name', 'domain', 'tier', 'sourcetype', 'active']);
    for (const gone of ['adapter', 'coverage', 'feedurl', 'notes']) expect(labels).not.toContain(gone);
  });
});
