/**
 * The "Generate drafts" gate, resolved SERVER-side (bd startsim-ozpjw.2).
 *
 * startsim-0e9ue put the gate in the drawer: an unapproved topic renders a
 * reason instead of a button. That closed the control, not the behaviour — the
 * route behind it relayed any story to the n8n writer. This module gathers, from
 * the tenant backend, the three inputs `canGenerateDrafts` needs, so the route
 * can ask the SAME predicate the client asks. It deliberately defines nothing:
 * no approve status, no draft-linking rule, no second opinion about either.
 *
 * WHY EACH READ LOOKS THE WAY IT DOES — all three were nearly got wrong:
 *
 *  1. THE SCHEMA IS NORMALIZED BEFORE `resolveReviewConfig` SEES IT.
 *     `tenantFetch` returns Django's raw JSON; the shared browser client's
 *     snake→camel transform is a CLIENT thing and is not in play here. So the
 *     type arrives with `data_type`, while `pickStatusAttr` filters on
 *     `a.dataType === 'enum'`. Forwarding the raw shape yields zero enum attrs →
 *     `transitions.approve: null` → the gate refuses EVERY topic, approved ones
 *     included, and the feature dies for everyone. `entityTypeFromWire` is the
 *     whole fix and `__tests__/topic-gate.test.ts` fixtures it in snake_case.
 *
 *  2. THE DRAFTS ARE NARROWED ONLY AS FAR AS THE SCHEMA SAYS THEY CAN BE, AND
 *     ARE MATCHED IN JS EITHER WAY.
 *     This read is the whole gate: `canGenerateDrafts` refuses on
 *     `draftCount > 0`, so a draft this misses is a writer fired twice.
 *
 *     It used to narrow with `attr.topic_ref=<id>` unconditionally. That filter
 *     is what broke it (bd startsim-8hgmq.3). The tenant has THREE answers to a
 *     filter, not two, and only two were reasoned about here:
 *       - HONOURED — the rows come back narrowed;
 *       - IGNORED — an UNRECOGNISED parameter is dropped and EVERYTHING comes
 *         back (measured, and written down in `foundry-api.ts`), which is why
 *         the rows are re-checked in JS instead of trusting the envelope
 *         `count`: 88 unrelated drafts would otherwise refuse every topic;
 *       - ACCEPTED AND MATCHED NOTHING — a filter on an attribute the type does
 *         not DECLARE is applied and finds no rows. `count: 0`, the parameter
 *         reported in `applied_filters` and NOT in `ignored_filters`,
 *         indistinguishable from a filter that legitimately matched nothing.
 *     `topic_ref` was undeclared on the draft type — verified against the live
 *     tenant in bd startsim-8hgmq.4, where the same filter emptied the entire
 *     Drafts tab. So this gate counted ZERO drafts for every topic in the
 *     tenant, always, and the JS re-check ran over an empty array and could not
 *     save it. On 2026-09-07 that relayed the writer twice for one topic
 *     (n8n 12848 at 15:43:02 and 12853 at 15:46:08, the second fired 79 seconds
 *     AFTER the first three drafts had already landed), leaving six
 *     near-duplicate drafts in the reviewer's queue.
 *
 *     `topic_ref` IS DECLARED NOW (bd startsim-8hgmq.11, applied 2026-09-07 via
 *     `scripts/schemas/ogmc.json` + `redenormalize_attributes`; measured live,
 *     `?type=draft&attr.topic_ref=<id>` answers 3 for a topic that has three
 *     drafts, having answered 0 the hour before). So the narrowing is back — and
 *     it is back BEHIND A CHECK OF THE SCHEMA THIS FUNCTION ALREADY FETCHES.
 *     `readPages('schema/types')` is read for the topic's own review map; the
 *     draft type is in the same response, so `declaresTopicRef` costs no extra
 *     request. Undeclare the attribute and the filter silently stops being sent:
 *     the gate lists by `type` alone and matches in JS, which is slower and
 *     correct. There is no comment here asserting the attribute is declared,
 *     because a comment is exactly what was wrong last time.
 *
 *     THE JS RE-CHECK RUNS IN BOTH CASES, deliberately. The server filter is an
 *     optimisation; the count is established here. That is what keeps the
 *     IGNORED case above from refusing an eligible topic.
 *  3. IT MATCHES ON `topic_ref` ONLY, where the client's `fetchTopicDrafts`
 *     also honours a `written_for` edge and an `external_id` stamp. That is a
 *     deliberate NARROWING: `topic-drafts.ts` records that `written_for` has
 *     ~zero live rows, the n8n poll dedups on `topic_ref` alone, and paging
 *     every relationship on a button press is not worth it. The divergence can
 *     only ever ALLOW a case the client already refuses — never refuse one it
 *     allows — so it cannot cost anyone their button.
 */
import { resolveReviewConfig } from '@startsimpli/ui/collection';

import { readData } from '@/lib/board';
import { REJECTED } from '@/lib/content-status';
import type { AttributeDef, EntityRecord, EntityTypeDef, Paginated } from '@/lib/foundry-api';
import {
  canGenerateDrafts,
  declaresTopicRef,
  DRAFT_SCAN,
  DRAFT_TYPE,
  TOPIC_REF_ATTR,
  type GenerateDraftsGate,
} from '@/lib/topic-drafts';

/** A GET against the tenant backend, by path (see `tenant-fetch.ts`). */
export type TenantReader = <T>(path: string) => Promise<T>;

/**
 * The SCHEMA read's own bound. Six types on the live tenant, one page; this is
 * a stop, not a budget, and it is deliberately NOT the draft bound below — a
 * ceiling raised for a 10,000-row corpus has no business being applied to a
 * list of entity types.
 */
const SCHEMA_SCAN = { maxPages: 5, pageSize: 200 } as const;

type Wire = Record<string, unknown>;

/** Read a wire field under either casing — Django sends snake, the client camel. */
function wire(raw: Wire, snake: string, camel: string): unknown {
  return raw[camel] ?? raw[snake];
}

/**
 * Django's raw attribute JSON -> the camelCase `AttributeDef` the shared review
 * resolver reads. `config` and `name` are already casing-neutral; `data_type` is
 * the one that matters and the one that breaks everything when it is missed.
 */
function attributeFromWire(raw: Wire): AttributeDef {
  return {
    id: raw.id as AttributeDef['id'],
    name: String(raw.name ?? ''),
    dataType: wire(raw, 'data_type', 'dataType') as AttributeDef['dataType'],
    required: Boolean(raw.required),
    config: (raw.config ?? {}) as Record<string, unknown>,
  };
}

/** Django's raw entity-type JSON -> the camelCase `EntityTypeDef`. */
export function entityTypeFromWire(raw: unknown): EntityTypeDef {
  const t = (raw ?? {}) as Wire;
  const attrs = Array.isArray(t.attributes) ? (t.attributes as Wire[]) : [];
  return {
    id: t.id as EntityTypeDef['id'],
    key: String(t.key ?? ''),
    label: String(t.label ?? ''),
    attributes: attrs.map(attributeFromWire),
  };
}

/** Django's raw entity JSON -> the camelCase `EntityRecord`. */
/** The record's `permissions` object off the wire, snake_case or camelCase
 *  (bd startsim-768w.71), or `null` when the tenant sent none. */
export function permissionsFromWire(raw: unknown): EntityRecord['permissions'] {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Wire;
  const flag = (snake: string, camel: string) => wire(p, snake, camel) === true;
  const level = String(p.level ?? 'view');
  return {
    level: level === 'full' || level === 'edit' ? level : 'view',
    canComment: flag('can_comment', 'canComment'),
    canSuggest: flag('can_suggest', 'canSuggest'),
    canEdit: flag('can_edit', 'canEdit'),
    canAccept: flag('can_accept', 'canAccept'),
    canRestore: flag('can_restore', 'canRestore'),
    canTag: flag('can_tag', 'canTag'),
    canLink: flag('can_link', 'canLink'),
    canShare: flag('can_share', 'canShare'),
    canDelete: flag('can_delete', 'canDelete'),
    canTransfer: flag('can_transfer', 'canTransfer'),
  };
}

export function entityFromWire(raw: unknown): EntityRecord {
  const e = (raw ?? {}) as Wire;
  return {
    id: e.id as EntityRecord['id'],
    permissions: permissionsFromWire(e.permissions),
    entityType: String(wire(e, 'entity_type', 'entityType') ?? ''),
    externalId: (wire(e, 'external_id', 'externalId') ?? null) as string | null,
    name: String(e.name ?? ''),
    data: (e.data ?? {}) as Record<string, unknown>,
    createdAt: String(wire(e, 'created_at', 'createdAt') ?? ''),
  };
}

/**
 * Walk a paginated list to the bound it is GIVEN. Returns the rows and whether
 * more remain.
 *
 * The bound is a parameter, not a module constant, because the two lists this
 * walks are not the same list: the schema is six rows and the draft corpus is
 * the one the gate's answer stands on. Handing both the same private number is
 * how the draft ceiling ended up 10x below the drawer's without anyone
 * noticing (bd startsim-8hgmq.13).
 */
async function readPages(
  read: TenantReader,
  path: string,
  { maxPages, pageSize }: { maxPages: number; pageSize: number },
): Promise<{ rows: Wire[]; truncated: boolean }> {
  const rows: Wire[] = [];
  const join = path.includes('?') ? '&' : '?';
  for (let page = 1; page <= maxPages; page++) {
    const res = await read<Paginated<Wire>>(`${path}${join}page=${page}&page_size=${pageSize}`);
    rows.push(...(Array.isArray(res?.results) ? res.results : []));
    if (!res?.next) return { rows, truncated: false };
  }
  return { rows, truncated: true };
}

/**
 * The gate, AND the topic it was resolved from (bd startsim-0r7ru).
 *
 * The record is returned rather than dropped because the caller has a second
 * question about the same topic — which SCOPE a draft written for it belongs in
 * — and the read that answers it has already happened here. Returning the
 * record instead of a derived path keeps this module about the gate: it does
 * not define the scope rule, it just stops throwing away the row that carries
 * one.
 */
export interface TopicGateResolution {
  gate: GenerateDraftsGate;
  topic: EntityRecord;
  /** The newest draft, when `redraft` let a topic through because all were rejected. */
  rejected?: EntityRecord;
}

/**
 * Resolve the gate for one topic id, reading the tenant for each input.
 *
 * THROWS when the tenant cannot be read. That is the point: the caller turns a
 * throw into "could not verify", which is not the same answer as "refused" and
 * must never be treated as "allowed" — failing open on an unreachable backend
 * would reinstate exactly the hole this exists to close.
 */
export async function resolveTopicGate(
  read: TenantReader,
  topicRef: string,
  /** Rejected drafts do not count (startsim-ho9us): only where our own writer is in use. */
  { redraft = false }: { redraft?: boolean } = {},
): Promise<TopicGateResolution> {
  const topic = entityFromWire(await read(`entities/${encodeURIComponent(topicRef)}`));

  // The topic's OWN type, not a hardcoded 'topic': the review map has to come
  // from the type the record actually declares, the same one the drawer passes.
  const typeKey = topic.entityType || 'topic';
  const { rows: typeRows } = await readPages(read, 'schema/types', SCHEMA_SCAN);
  const rawType = typeRows.find((t) => String(t.key ?? '') === typeKey);
  // No matching type -> resolveReviewConfig(undefined) -> approve: null ->
  // refused. Fail closed, exactly as the client does for a type with no pipeline.
  const review = resolveReviewConfig(rawType ? entityTypeFromWire(rawType) : null);

  const topicId = String(topic.id);
  // The DRAFT type is in the schema response already read above, so asking
  // whether it declares `topic_ref` costs nothing. See note 2 in the header: a
  // filter on an UNDECLARED attribute is accepted and answers with nothing, and
  // that is what zeroed this count for every topic in the tenant.
  const draftType = typeRows.find((t) => String(t.key ?? '') === DRAFT_TYPE);
  const query = new URLSearchParams({ type: DRAFT_TYPE });
  if (declaresTopicRef(entityTypeFromWire(draftType ?? null).attributes)) {
    query.set(`attr.${TOPIC_REF_ATTR}`, topicId);
  }
  // DRAFT_SCAN, not a bound of this module's own: this is the same read the
  // drawer's `fetchTopicDrafts` makes, so it stops in the same place.
  const { rows: draftRows, truncated } = await readPages(
    read,
    `entities?${query.toString()}`,
    DRAFT_SCAN,
  );
  // COUNTED HERE, NOT TAKEN FROM THE ENVELOPE, whether or not the filter above
  // was sent — an ignored parameter returns the whole corpus and would refuse
  // every topic.
  const drafts = draftRows.filter(
    (d) => String(readData(d.data as EntityRecord['data'], TOPIC_REF_ATTR) ?? '') === topicId,
  );
  const allRejected =
    redraft && drafts.length > 0 && drafts.every((d) => readData(d.data as EntityRecord['data'], 'status') === REJECTED);
  const draftCount = allRejected ? 0 : drafts.length;
  if (truncated && draftCount === 0) {
    // A COUNT WE COULD NOT ESTABLISH IS NOT A COUNT OF ZERO. The unnarrowed
    // path — the one taken when the draft type does not declare `topic_ref` — is
    // a listing bounded by DRAFT_SCAN (10,000 rows; 156 drafts today). Past that
    // ceiling a topic whose drafts sit beyond the last page read would count 0
    // and be waved through — the very defect this function exists to stop,
    // re-entering through the door the fallback opens.
    //
    // RAISING THE CEILING DID NOT RETIRE THIS THROW and must not be read as
    // having done so (bd startsim-8hgmq.13 moved where it sits, nothing else).
    // The ceiling is where the read stops being able to answer; the throw is
    // what happens there, and it is the same answer at 10,000 rows as at 1,000.
    //
    // So it throws, which the caller turns into "could not verify" (502), the
    // same answer an unreachable tenant gets. Warning and allowing would fail
    // OPEN on an unverifiable read while the paragraph above this function
    // promises the opposite.
    throw new Error(
      `draft listing was truncated at ${DRAFT_SCAN.maxPages * DRAFT_SCAN.pageSize} rows before matching topic ${topicId}`,
    );
  }

  const rejected = allRejected
    ? drafts.map(entityFromWire).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0]
    : undefined;
  return { gate: canGenerateDrafts(topic, review, draftCount), topic, ...(rejected ? { rejected } : {}) };
}
