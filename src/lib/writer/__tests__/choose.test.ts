// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import { chooseWriter, LIVE_WRITER_URL } from '../choose';
import type { TypeDef } from '@/lib/suggest/tenant';
import type { ModelPort } from '@/lib/suggest/model';

const model: ModelPort = { generate: vi.fn() };
const topic: TypeDef = { key: 'topic' };
const perProject: TypeDef[] = [topic, { key: 'news_item', config: { scope: { path_attribute: 'scope_path' } } }];
const shared: TypeDef[] = [topic, { key: 'news_item', config: {} }];

const choose = (over: Partial<Parameters<typeof chooseWriter>[0]> = {}) =>
  chooseWriter({ webhook: '', production: true, model, auth: 'Bearer t', types: async () => perProject, ...over });

describe('which writer drafts a topic', () => {
  it('relays to the configured address without reading anything', async () => {
    const types = vi.fn();
    await expect(choose({ webhook: ' https://w.example/h ', types, auth: null })).resolves.toEqual({
      kind: 'relay',
      url: 'https://w.example/h',
    });
    expect(types).not.toHaveBeenCalled();
  });

  it('uses our writer where documents are kept per project', async () => {
    await expect(choose()).resolves.toEqual({ kind: 'own', model });
    await expect(choose({ production: false })).resolves.toEqual({ kind: 'own', model });
  });

  it('refuses, and never relays, where documents are per project and no model is set', async () => {
    await expect(choose({ model: null })).resolves.toMatchObject({ kind: 'refuse', status: 503 });
  });

  it('leaves a shared-corpus production tenant on the built-in address, as before', async () => {
    await expect(choose({ model: null, types: async () => shared })).resolves.toEqual({
      kind: 'relay',
      url: LIVE_WRITER_URL,
    });
  });

  it('never uses the built-in address outside production', async () => {
    const types = vi.fn(async () => shared);
    await expect(choose({ production: false, model: null, types })).resolves.toMatchObject({ kind: 'refuse', status: 503 });
    expect(types).not.toHaveBeenCalled();
    await expect(choose({ production: false, types })).resolves.toMatchObject({ kind: 'refuse', status: 503 });
  });

  it.each([
    ['fails', async () => Promise.reject(new Error('down'))],
    ['answers with nothing', async () => [] as TypeDef[]],
    ['answers without the topic type', async () => [{ key: 'scope' }] as TypeDef[]],
  ])('refuses when the schema read %s', async (_name, types) => {
    await expect(choose({ types })).resolves.toMatchObject({ kind: 'refuse', status: 502 });
  });

  it('refuses a caller with no sign-in before reading anything', async () => {
    const types = vi.fn();
    await expect(choose({ auth: null, types })).resolves.toMatchObject({ kind: 'refuse', status: 401 });
    expect(types).not.toHaveBeenCalled();
  });
});
