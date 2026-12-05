// @vitest-environment node
/** The paths the tenant port asks for: `tenantFetch` adds the trailing slash itself. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/tenant-fetch', () => ({ tenantFetch: vi.fn(async () => ({ results: [], next: null })) }));

import { tenantFetch } from '@/lib/tenant-fetch';
import { tenantAs } from '../tenant';

const port = tenantAs('Bearer t');
const asked = () => vi.mocked(tenantFetch).mock.calls.map(([path]) => path.split('?')[0]);

beforeEach(() => vi.mocked(tenantFetch).mockClear());

describe('tenant paths', () => {
  it('end without a slash, on every call', async () => {
    await port.readArticle('d1');
    await port.get('e1');
    await port.upsert({ entity_type: 'draft', external_id: 'x', data: {} });
    await port.patch('e1', {});
    await port.link('written_for', 'a', 'b');
    await port.types();
    await port.list('scope', {});
    await port.targets('written_for', 'a');
    expect(asked()[0]).toBe('documents/d1/read');
    expect(asked().filter((path) => path.endsWith('/'))).toEqual([]);
  });
});
