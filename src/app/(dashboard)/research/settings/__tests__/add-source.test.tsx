/**
 * Add source on a tenant where sources belong to a project (startsim-iv18p):
 * the form says whether the address can be read, saving collects it, and the
 * list keeps saying how the last read went. A tenant without that keeps today's form.
 */
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { ApiException } from '@startsimpli/api';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { page, renderPage } from '@/lib/research/__tests__/page-harness';
import { record } from '@/lib/research/__tests__/fixtures';
import { ACTIVE_PROJECT_KEY } from '@/lib/project-scope';

// One router object across renders, as Next gives.
const nav = vi.hoisted(() => {
  const replace = vi.fn();
  return { query: '', replace, router: { push: vi.fn(), replace } };
});
vi.mock('next/navigation', () => ({
  useRouter: () => nav.router,
  usePathname: () => '/research/settings',
  useSearchParams: () => new URLSearchParams(nav.query),
}));
const api = vi.hoisted(() => ({ listEntities: vi.fn(), listTypes: vi.fn(), updateEntity: vi.fn(), createEntity: vi.fn() }));
vi.mock('@/lib/foundry-api', () => api);
const http = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api', () => ({ api: { client: http } }));
const notify = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
const suggest = vi.hoisted(() => ({ requestSuggestions: vi.fn() }));
vi.mock('@/lib/research/suggest', () => suggest);
vi.mock('@startsimpli/ui', async (original) => ({ ...(await original<object>()), notify }));

import SettingsPage from '../page';

vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });

const attr = (name: string, dataType = 'string') => ({ id: name, name, dataType, required: false, config: {} });
const sourceType = (config: object) => ({
  id: 's', key: 'source', label: 'Source', config,
  attributes: [attr('domain'), attr('feed_url'), attr('tier', 'integer'), attr('active', 'boolean')],
});
const SCOPED = { scope: { pathAttribute: 'scope_path' } };
const projects = page([
  record('p1', 'scope', { name: 'Packaging', kind: 'project', path: '/packaging', active: true }),
  record('p2', 'scope', { name: 'Newsletter', kind: 'project', path: '/newsletter', active: true }),
]);
let sources = page([record('s1', 'source', { domain: 'old.example' }, { name: 'Old Wire' })]);

const checked = {
  readable: true, reason: '', kind: 'feed', address: 'https://trays.example/feed.xml',
  sample: { title: 'Trays are late again', url: 'https://trays.example/1', publishedAt: null, snippet: '' },
};

function serve(config: object, { check = checked as unknown, collect = { readable: true, reason: '', found: 3, added: 3 } as unknown } = {}) {
  api.listTypes.mockResolvedValue(page([sourceType(config)] as never));
  http.post.mockImplementation(async (url: string) => {
    const answer = url.includes('sources/check') ? check : collect;
    if (answer instanceof Error) throw answer;
    return answer;
  });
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
  nav.query = '';
  sources = page([record('s1', 'source', { domain: 'old.example' }, { name: 'Old Wire' })]);
  api.listEntities.mockImplementation(async (type: string) => (type === 'scope' ? projects : type === 'source' ? sources : page([])));
  api.createEntity.mockResolvedValue({ id: 'new-source' });
  api.updateEntity.mockResolvedValue({});
  suggest.requestSuggestions.mockResolvedValue(undefined);
});

async function openForm(address = 'trays.example/news') {
  renderPage(<SettingsPage />);
  await screen.findByText('Old Wire');
  fireEvent.click(screen.getByRole('button', { name: 'Add source' }));
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: 'Tray Weekly' } });
  const field = screen.getByLabelText(/^(Address|Domain)/);
  fireEvent.change(field, { target: { value: address } });
  fireEvent.blur(field);
}
const choose = (path: string) => fireEvent.change(screen.getByLabelText(/^Project/), { target: { value: path } });
const submitForm = () => fireEvent.submit(screen.getByLabelText(/^Name/).closest('form')!);

describe('a tenant without per-project sources', () => {
  it('keeps the old form and never asks the server to check', async () => {
    serve({});
    await openForm();
    expect(screen.queryByLabelText(/^Project/)).toBeNull();
    expect(screen.getByLabelText(/^Domain/)).toBeInTheDocument();
    expect(http.post).not.toHaveBeenCalled();
  });
});

describe('a tenant where sources belong to a project', () => {
  it('says the address is readable and shows a real article', async () => {
    serve(SCOPED);
    await openForm();
    expect(await screen.findByText(/Readable\. Latest: Trays are late again/)).toBeInTheDocument();
    expect(http.post).toHaveBeenCalledWith('api/v1/sources/check', { address: 'trays.example/news' });
  });

  it('says why an address cannot be read', async () => {
    serve(SCOPED, { check: { readable: false, reason: 'No articles were found at this address.', kind: '', address: '', sample: null } });
    await openForm();
    expect(await screen.findByText('Not readable: No articles were found at this address.')).toBeInTheDocument();
  });

  it('asks which project, and will not save without one', async () => {
    serve(SCOPED);
    await openForm();
    submitForm();
    expect(await screen.findByText('Choose a project.')).toBeInTheDocument();
    expect(api.createEntity).not.toHaveBeenCalled();
  });

  it('saves into the chosen project with the address that was read, then collects', async () => {
    serve(SCOPED);
    await openForm();
    await screen.findByText(/Readable\./);
    choose('/packaging');
    submitForm();
    await waitFor(() => expect(http.post).toHaveBeenCalledWith('api/v1/sources/new-source/collect', {}));
    expect(api.createEntity).toHaveBeenCalledWith({
      entityType: 'source',
      name: 'Tray Weekly',
      data: { active: true, scope_path: '/packaging', domain: 'trays.example', feed_url: 'https://trays.example/feed.xml' },
    });
    await waitFor(() => expect(notify.success).toHaveBeenCalledWith('Source added. 3 articles collected.'));
  });

  it('uses the active project without asking', async () => {
    window.localStorage.setItem(ACTIVE_PROJECT_KEY, '/newsletter');
    serve(SCOPED);
    await openForm();
    expect(screen.queryByLabelText(/^Project/)).toBeNull();
    submitForm();
    await waitFor(() => expect(api.createEntity).toHaveBeenCalled());
    expect(api.createEntity.mock.calls[0][0].data.scope_path).toBe('/newsletter');
  });

  it('says so when the saved source could not be collected', async () => {
    serve(SCOPED, { collect: { readable: false, reason: 'The address took too long to answer.', found: 0, added: 0 } });
    await openForm();
    choose('/packaging');
    submitForm();
    await waitFor(() => expect(notify.error).toHaveBeenCalledWith('Source saved, but it could not be read: The address took too long to answer.'));
  });

  // What a 500 with an error page gives the client: the whole page as the message.
  const crashed = (status: number) => new ApiException('FileNotFoundError at /api/v1/sources/x/collect/\nTraceback (most recent call last): …', { status });
  const PLAIN = 'The server had a problem. Try again in a moment.';

  it.each([500, 502])('says a plain sentence, never the error page, when collecting answers %i', async (status) => {
    serve(SCOPED, { collect: crashed(status) });
    await openForm();
    choose('/packaging');
    submitForm();
    await waitFor(() => expect(notify.error).toHaveBeenCalledWith(`Source saved, but it could not be read: ${PLAIN}`));
    expect(JSON.stringify(notify.error.mock.calls)).not.toMatch(/Traceback/);
  });

  it('does the same when checking the address or adding the source fails on the server', async () => {
    serve(SCOPED, { check: crashed(500) });
    api.createEntity.mockRejectedValue(crashed(500));
    await openForm();
    await waitFor(() => expect(notify.error).toHaveBeenCalledWith(`Could not check the address: ${PLAIN}`));
    choose('/packaging');
    submitForm();
    await waitFor(() => expect(notify.error).toHaveBeenCalledWith(`Could not add the source: ${PLAIN}`));
    expect(JSON.stringify(notify.error.mock.calls)).not.toMatch(/Traceback/);
  });

  it('still saves where the server has no check yet', async () => {
    serve(SCOPED, { check: new ApiException('Not found', { status: 404 }), collect: new ApiException('Not found', { status: 404 }) });
    await openForm();
    choose('/packaging');
    submitForm();
    await waitFor(() => expect(notify.success).toHaveBeenCalledWith('Source added.'));
    expect(screen.queryByText(/readable/i)).toBeNull();
    expect(notify.error).not.toHaveBeenCalled();
    expect(suggest.requestSuggestions).not.toHaveBeenCalled();
  });

  it('says why saving is not possible when the projects cannot be loaded', async () => {
    serve(SCOPED);
    api.listEntities.mockImplementation(async (type: string) => {
      if (type === 'scope') throw new Error('offline');
      return type === 'source' ? sources : page([]);
    });
    await openForm();
    expect(await screen.findByText('Could not load your projects. Close this and try again.')).toBeInTheDocument();
  });

  it('keeps saying in the list how the last read went', async () => {
    serve(SCOPED);
    sources = page([
      record('s1', 'source', { domain: 'a.example', last_check_status: 'unreadable', last_check_message: 'This address cannot be read.' }, { name: 'Old Wire' }),
      record('s2', 'source', { domain: 'b.example', last_check_status: 'readable' }, { name: 'Good Wire' }),
    ]);
    renderPage(<SettingsPage />);
    expect(await screen.findByText('Not readable: This address cannot be read.')).toBeInTheDocument();
    expect(screen.getByText('Readable')).toBeInTheDocument();
  });
});

describe("arriving from a project's Manage sources link", () => {
  it('selects that project, so the list, count and form follow it', async () => {
    nav.query = 'project=%2Fnewsletter';
    serve(SCOPED);
    // The real client reads the active project when it sends; a slow answer is
    // what the page has in flight when the project is applied.
    api.listEntities.mockImplementation(async (type: string) => {
      if (type === 'scope') return projects;
      const sent = window.localStorage.getItem(ACTIVE_PROJECT_KEY);
      await new Promise((r) => setTimeout(r, 30));
      if (type !== 'source') return page([]);
      return sent === '/newsletter' ? page([]) : sources;
    });
    renderPage(<SettingsPage />);

    await waitFor(() => expect(window.localStorage.getItem(ACTIVE_PROJECT_KEY)).toBe('/newsletter'));
    expect(await screen.findByText('0 sources configured')).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 80));
    expect(screen.queryByText('Old Wire')).toBeNull();
    // Dropped from the address, so a later choice in the switcher survives a reload.
    expect(nav.replace).toHaveBeenCalledWith('/research/settings');

    // The empty list offers the same action again; either opens the one form.
    fireEvent.click(screen.getAllByRole('button', { name: 'Add source' })[0]);
    await screen.findByLabelText(/^Name/);
    await waitFor(() => expect(screen.queryByLabelText(/^Project/)).toBeNull());
  });
});

describe('adding an address the project already has', () => {
  const stored = (over: object = {}, scope = '/packaging') =>
    record('s9', 'source', { domain: 'trays.example', feed_url: 'https://trays.example/feed.xml', tier: 2, active: true, scope_path: scope, ...over }, { name: 'Trays' });

  async function readd(existing: ReturnType<typeof stored>, address: string) {
    serve(SCOPED);
    sources = page([record('s1', 'source', { domain: 'old.example' }, { name: 'Old Wire' }), existing]);
    await openForm(address);
    choose('/packaging');
    submitForm();
    await waitFor(() => expect(suggest.requestSuggestions).toHaveBeenCalledWith('/packaging'));
  }

  it.each(['trays.example/news', 'https://www.trays.example'])(
    'updates that source for the typed address %s, then collects and suggests',
    async (address) => {
      await readd(stored(), address);
      expect(api.createEntity).not.toHaveBeenCalled();
      expect(api.updateEntity).toHaveBeenCalledWith('s9', {
        name: 'Tray Weekly',
        data: { domain: 'trays.example', feed_url: 'https://trays.example/feed.xml', tier: 2, active: true, scope_path: '/packaging' },
      });
      expect(http.post).toHaveBeenCalledWith('api/v1/sources/s9/collect', {});
      expect(notify.success).toHaveBeenCalledWith('That source was already there. 3 articles collected.');
    },
  );

  const gone = { readable: false, reason: 'The address could not be reached.', kind: '', address: '', sample: null };

  it.each([
    ['what was typed the first time', { entered_addresses: 'trays.example/news' }, 'https://www.trays.example/news/'],
    ['the stored feed address', {}, 'trays.example/feed.xml'],
  ])('retries, with no second source, when it can no longer be read and the person types %s', async (_what, extra, address) => {
    serve(SCOPED, { check: gone, collect: { readable: false, reason: gone.reason, found: 0, added: 0 } });
    sources = page([record('s1', 'source', { domain: 'old.example' }, { name: 'Old Wire' }), stored(extra)]);
    await openForm(address);
    choose('/packaging');
    submitForm();
    await waitFor(() => expect(suggest.requestSuggestions).toHaveBeenCalledWith('/packaging'));
    expect(api.createEntity).not.toHaveBeenCalled();
    expect(http.post).toHaveBeenCalledWith('api/v1/sources/s9/collect', {});
    expect(notify.error).toHaveBeenCalledWith(`That source was already there, but it could not be read: ${gone.reason}`);
  });

  it('remembers what was typed, where the source type keeps it', async () => {
    serve(SCOPED);
    api.listTypes.mockResolvedValue(page([{ ...sourceType(SCOPED), attributes: [...sourceType(SCOPED).attributes, attr('entered_addresses')] }] as never));
    await openForm('trays.example/news');
    choose('/packaging');
    submitForm();
    await waitFor(() => expect(api.createEntity).toHaveBeenCalled());
    expect(api.createEntity.mock.calls[0][0].data.entered_addresses).toBe('trays.example/news');
    expect(screen.queryByLabelText(/entered/i)).toBeNull();
  });

  it('never switches a source back on or reads one that is off, and says it is off', async () => {
    await readd(stored({ active: false }), 'trays.example/news');
    expect(api.updateEntity.mock.calls[0][1].data.active).toBe(false);
    expect(http.post).not.toHaveBeenCalledWith('api/v1/sources/s9/collect', {});
    expect(notify.success).toHaveBeenCalledWith('That source was already there, and it is off.');
  });

  it('leaves the same address in another project alone', async () => {
    serve(SCOPED);
    sources = page([record('s1', 'source', { domain: 'old.example' }, { name: 'Old Wire' }), stored({}, '/newsletter')]);
    await openForm();
    choose('/packaging');
    submitForm();
    await waitFor(() => expect(api.createEntity).toHaveBeenCalled());
    expect(api.updateEntity).not.toHaveBeenCalled();
  });

  it('asks for topics after a new source too', async () => {
    serve(SCOPED);
    await openForm();
    choose('/packaging');
    submitForm();
    await waitFor(() => expect(suggest.requestSuggestions).toHaveBeenCalledWith('/packaging'));
  });
});
