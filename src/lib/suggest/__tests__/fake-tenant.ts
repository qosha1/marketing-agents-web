// An in-memory tenant: enough of the entity routes to run a suggestion against.
import { TenantError, type Row, type TenantPort, type TypeDef } from '../tenant';

export const TYPES: TypeDef[] = [
  { key: 'news_item', config: { scope: { path_attribute: 'scope_path', edge: 'news_item_in_scope' } } },
  { key: 'suggestion_run', config: {} },
];

export const PROJECT = '/packaging';

export function fakeTenant(types: TypeDef[] = TYPES) {
  const rows: Row[] = [];
  const links: [string, string, string][] = [];
  let next = 0;
  const add = (entityType: string, data: Record<string, unknown>, extra: Partial<Row> = {}): Row => {
    const row: Row = { id: `id-${++next}`, entity_type: entityType, external_id: '', name: '', data, version: 1, ...extra };
    rows.push(row);
    return row;
  };
  const copy = (r: Row): Row => structuredClone(r);
  /** Document id -> the whole text its address gives; any other is unreadable. */
  const articles = new Map<string, { content: string; cut?: boolean }>();
  const port: TenantPort = {
    readArticle: async (id) => {
      const found = articles.get(id);
      if (!found) return { readable: false, reason: 'Only a short piece of this article could be read.', cut: false, content: '' };
      const row = rows.find((r) => r.id === id)!;
      row.data = { ...row.data, content: found.content, content_cut: !!found.cut };
      return { readable: true, reason: '', cut: !!found.cut, content: found.content };
    },
    types: async () => types,
    list: async (type, filters) =>
      rows
        .filter((r) => r.entity_type === type)
        .filter((r) =>
          Object.entries(filters).every(([k, v]) => v.split(',').includes(String(r.data[k.replace(/^attr\./, '').replace(/__in$/, '')]))),
        )
        .map(copy),
    get: async (id) => copy(rows.find((r) => r.id === id)!),
    upsert: async ({ entity_type, external_id, name, data }) => {
      const found = rows.find((r) => r.entity_type === entity_type && r.external_id === external_id);
      if (!found) return copy(add(entity_type, data, { external_id, name: name ?? '' }));
      found.data = { ...found.data, ...data };
      found.version = (found.version ?? 0) + 1;
      return copy(found);
    },
    patch: async (id, data, version) => {
      const row = rows.find((r) => r.id === id)!;
      if (version !== undefined && version !== row.version) throw new TenantError(412);
      row.data = data;
      row.version = (row.version ?? 0) + 1;
    },
    link: async (rel, source, target) => void links.push([rel, source, target]),
    targets: async (rel, source) => links.filter(([r, s]) => r === rel && s === source).map(([, , target]) => target),
  };
  const of = (type: string) => rows.filter((r) => r.entity_type === type);
  return { port, rows, links, add, of, articles };
}

export function seeded(types?: TypeDef[]) {
  const t = fakeTenant(types);
  const project = t.add('scope', { name: 'Packaging', path: PROJECT, kind: 'project', brand_voice: 'Plain and short.', services: 'Packaging advice' });
  const doc = (n: number, extra: Record<string, unknown> = {}) =>
    t.add('news_item', { url: `https://feed.example/${n}`, title: `Story ${n}`, snippet: `Body ${n}`, status: 'new', scope_path: PROJECT, ...extra });
  return { ...t, project, doc };
}
