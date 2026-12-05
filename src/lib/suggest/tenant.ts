/**
 * The tenant, as topic suggestion needs it (startsim-nbold). Rows are the raw
 * Django JSON (snake_case). An interface so the run can be driven by anything
 * that can act for a person, with or without a web request.
 */
import { tenantFetch } from '@/lib/tenant-fetch';

export interface Row {
  id: string;
  entity_type: string;
  external_id: string;
  name: string;
  data: Record<string, unknown>;
  version?: number;
  permissions?: { can_edit?: boolean } | null;
}

export interface TypeDef {
  key: string;
  config?: { scope?: { path_attribute?: string | null; edge?: string } } | null;
}

/** Whether this tenant keeps its documents per project, as v2 does. */
export function keepsDocumentsPerProject(types: TypeDef[]): boolean {
  return !!types.find((t) => t.key === 'news_item')?.config?.scope?.path_attribute;
}

export interface TenantPort {
  types(): Promise<TypeDef[]>;
  /** Every matching row, all pages. */
  list(type: string, filters: Record<string, string>): Promise<Row[]>;
  get(id: string): Promise<Row>;
  upsert(row: { entity_type: string; external_id: string; name?: string; data: Record<string, unknown> }): Promise<Row>;
  /** Replaces `data`; refused (412) when the row is no longer at `version`. */
  patch(id: string, data: Record<string, unknown>, version?: number): Promise<void>;
  link(relType: string, source: string, target: string): Promise<void>;
  /** What `source` already links to. A second link for the same pair would be stored twice. */
  targets(relType: string, source: string): Promise<string[]>;
  /** Have the tenant read a document's own address and keep its whole text. */
  readArticle(id: string): Promise<ArticleText>;
}

export interface ArticleText {
  readable: boolean;
  reason: string;
  cut: boolean;
  content: string;
}

export class TenantError extends Error {
  constructor(readonly status: number) {
    super(`tenant answered ${status}`);
  }
}

interface Page<T> {
  results: T[];
  next?: string | null;
}

/** The entity routes, with the caller's own bearer: they can do what the person can. */
export function tenantAs(auth: string): TenantPort {
  async function call<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
    try {
      return await tenantFetch<T>(path, auth, { method, body });
    } catch (error) {
      const status = /responded (\d{3})/.exec((error as Error).message)?.[1];
      throw new TenantError(status ? Number(status) : 0);
    }
  }
  async function pages<T>(path: string, filters: Record<string, string>): Promise<T[]> {
    const all: T[] = [];
    for (let page = 1; ; page++) {
      const query = new URLSearchParams({ ...filters, page_size: '200', page: String(page) });
      const answer = await call<Page<T>>(`${path}?${query}`);
      all.push(...answer.results);
      if (!answer.next) return all;
    }
  }
  return {
    types: () => pages<TypeDef>('schema/types', {}),
    list: (type, filters) => pages<Row>('entities', { type, ...filters }),
    get: (id) => call<Row>(`entities/${id}`),
    upsert: (row) => call<Row>('entities/upsert', 'POST', row),
    patch: async (id, data, version) => {
      await call(`entities/${id}`, 'PATCH', { data, ...(version === undefined ? {} : { expected_version: version }) });
    },
    link: async (relType, source, target) => {
      await call('relationships', 'POST', { rel_type: relType, source, target });
    },
    targets: async (relType, source) =>
      (await pages<{ target: string }>('relationships', { rel_type: relType, source })).map((edge) => edge.target),
    readArticle: (id) => call<ArticleText>(`documents/${id}/read/`, 'POST'),
  };
}
