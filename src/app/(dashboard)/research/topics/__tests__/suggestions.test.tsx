// Research > Topics says what topic suggestion is doing (startsim-nbold).
import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { page, renderPage } from '@/lib/research/__tests__/page-harness';
import { record } from '@/lib/research/__tests__/fixtures';
import { ACTIVE_PROJECT_KEY } from '@/lib/project-scope';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/research/topics',
  useSearchParams: () => new URLSearchParams(),
}));
const api = vi.hoisted(() => ({ listEntities: vi.fn(), listTypes: vi.fn(), updateEntity: vi.fn(), listAllEntities: vi.fn() }));
vi.mock('@/lib/foundry-api', () => api);

import TopicsPage from '../page';

vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });

const projects = [
  record('p1', 'scope', { name: 'Packaging', kind: 'project', path: '/packaging' }),
  record('p2', 'scope', { name: 'Newsletter', kind: 'project', path: '/newsletter' }),
];
const runOf = (path: string, status: string, message = '', age = 0) =>
  record(`r${path}`, 'suggestion_run', { scope_path: path, last_status: status, message, heartbeat_at: new Date(Date.now() - age).toISOString() });

function serve(runs: ReturnType<typeof runOf>[], declared = true) {
  api.listTypes.mockResolvedValue(page((declared ? [{ id: 'r', key: 'suggestion_run', label: 'Run', attributes: [] }] : []) as never));
  api.listEntities.mockImplementation(async (type: string) =>
    type === 'suggestion_run' ? page(runs) : type === 'scope' ? page(projects) : page([]),
  );
  api.listAllEntities.mockResolvedValue([]);
}

beforeEach(() => {
  const stored = new Map<string, string>();
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => stored.get(k) ?? null,
      setItem: (k: string, v: string) => void stored.set(k, v),
      removeItem: (k: string) => void stored.delete(k),
    },
  });
  vi.clearAllMocks();
});

describe('Research > Topics suggestion line', () => {
  it('names the project when All projects is selected', async () => {
    serve([runOf('/packaging', 'running'), runOf('/newsletter', 'failed', 'The writing model did not answer.')]);
    renderPage(<TopicsPage />);
    expect(await screen.findByText('Packaging: Suggesting topics…')).toBeInTheDocument();
    expect(screen.getByText('Newsletter: Topics could not be suggested: The writing model did not answer.')).toBeInTheDocument();
  });

  it('shows only the active project’s, without the name', async () => {
    window.localStorage.setItem(ACTIVE_PROJECT_KEY, '/packaging');
    serve([runOf('/packaging', 'running'), runOf('/newsletter', 'failed', 'x')]);
    renderPage(<TopicsPage />);
    expect(await screen.findByText('Suggesting topics…')).toBeInTheDocument();
    expect(screen.queryByText(/could not be suggested/)).toBeNull();
  });

  it('reads a run that went quiet as failed', async () => {
    window.localStorage.setItem(ACTIVE_PROJECT_KEY, '/packaging');
    serve([runOf('/packaging', 'running', '', 6 * 60_000)]);
    renderPage(<TopicsPage />);
    expect(await screen.findByText('Topics could not be suggested: it stopped part-way. Add the source again.')).toBeInTheDocument();
  });

  it('turns a run that goes quiet while the page is open into a failure', async () => {
    window.localStorage.setItem(ACTIVE_PROJECT_KEY, '/packaging');
    serve([runOf('/packaging', 'running', '', 5 * 60_000 - 1500)]);
    renderPage(<TopicsPage />);
    expect(await screen.findByText('Suggesting topics…')).toBeInTheDocument();
    expect(await screen.findByText(/it stopped part-way/, {}, { timeout: 8000 })).toBeInTheDocument();
  }, 12000);

  it('says when a run found no topics', async () => {
    window.localStorage.setItem(ACTIVE_PROJECT_KEY, '/packaging');
    serve([runOf('/packaging', 'empty')]);
    renderPage(<TopicsPage />);
    expect(await screen.findByText('No topics found. Add the source again to try once more.')).toBeInTheDocument();
  });

  it('says when only some documents gave topics', async () => {
    window.localStorage.setItem(ACTIVE_PROJECT_KEY, '/packaging');
    serve([runOf('/packaging', 'partial')]);
    renderPage(<TopicsPage />);
    expect(await screen.findByText('Some documents gave no topics. Add the source again to retry.')).toBeInTheDocument();
  });

  it('says nothing when done, and never asks where there is no such record', async () => {
    serve([runOf('/packaging', 'done')], false);
    renderPage(<TopicsPage />);
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByText(/suggest/i)).toBeNull();
    expect(api.listEntities.mock.calls.some((c) => c[0] === 'suggestion_run')).toBe(false);
  });
});
