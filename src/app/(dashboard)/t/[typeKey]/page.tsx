'use client';

/**
 * Generic records TABLE for any entity type — the flat, clickable "data item"
 * view of every instance (bd 768w.16.11). Content is browsed here, not on a
 * kanban board: each row is a content instance, filterable by Kind (content_type)
 * and State (status), and CLICKABLE straight into review/edit:
 *   - a `draft` row  → the full-page draft editor (/draft/<id>)
 *   - any other row  → the read-first detail/edit drawer
 * The board is still one click away via the "Board view" toggle. Reusable across
 * tenants/types — nothing here is OGMC-specific beyond the shared content taxonomy.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams, useRouter, usePathname } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, ChevronDown, X } from 'lucide-react';
import {
  UnifiedTable,
  Button,
  BaseDialog,
  ScopeAbsence,
  ScopeNotice,
  scopeAbsence,
  ABSENCE_DASH,
  type FiltersConfig,
} from '@startsimpli/ui';
import { ReviewDrawer, InlineReviewActions, resolveReviewConfig } from '@startsimpli/ui/collection';
import {
  listTypes,
  listEntities,
  listAllEntities,
  fetchScopeAccess,
  getEntity,
  orgMembers,
  collectionClient,
  whoami,
  type EntityFilters,
  type EntityRecord,
} from '@/lib/foundry-api';
import { normalizeMembers, operatorSubs } from '@/lib/roster';
import { RecordForm } from '@/components/record-form';
import { buildRecordColumns, defaultVisibleColumns, humanizeHeader } from '@/components/record-columns';
import { originColumn, ORIGIN_COLUMN_ID } from '@/components/origin-column';
import {
  EntityDetailDrawer,
  RecordEditFields,
  TopicReviewExtra,
} from '@/components/entity-detail-drawer';
import {
  actedOn,
  choicesOf,
  defaultTopicOrder,
  holdActedPositions,
  noteActed,
  pickStatusAttr,
  pickTitleAttr,
  recordCountLabel,
  readData,
  readmitActed,
  searchFilters,
  type ActedRow,
} from '@/lib/board';
import {
  applyDraftsRecency,
  applyOriginGate,
  applyTopicGate,
  approvedTopicIds,
  clearedDraftsView,
  draftsGateNeedsClient,
  draftsViewChips,
  draftsViewFilters,
  originGateActive,
  topicGateActive,
  TOPIC_GATE_PARAM,
  APPROVED_TOPIC_STATUSES,
} from '@/lib/drafts-view';
import {
  CONTENT_CATEGORIES,
  CONTENT_TYPE_ATTR,
  CONTENT_TYPE_KEY,
  NEWS_TYPE_KEY,
  contentCategoryLabel,
} from '@/lib/content';
import {
  applyDraftQueue,
  applyTopicQueue,
  clearedTopicQueue,
  draftQueueChips,
  topicQueueActive,
  topicQueueChips,
} from '@/lib/health-data';
import { boardViewHref } from '@/lib/view-toggle';
import { dispatchDraftForApproval } from '@/lib/approve-dispatch';
import { createApproveWatch } from '@/lib/approve-watch';
import { currentReturnPath, storyHref } from '@/lib/story-nav';
import { listTitle } from '@/foundry.nav';
import { draftStateChipOptions, draftStatusLabel } from '@/lib/draft-status';
import { OPEN_RECORD_PARAM } from '@/lib/activity-links';
import { primeEntity } from '@/lib/entity-cache';
import { canEditRecord } from '@/lib/track-changes';
import {
  NEWS_ACTIONS_HEADER,
  NEWS_REVIEW_CONFIG,
  TOPIC_ACTIONS_HEADER,
  TOPIC_REVIEW_CONFIG,
} from '@/lib/review-vocabulary';

const PAGE_SIZE = 20; // sent with each paged request; the tenant's default is larger
const DRAFT_TYPE_KEY = 'draft';
const STATUS_ATTR = 'status';
// The content spine's title/subtitle/angle are folded into the stacked Title
// cell — one list, so the columns that get BUILT and the columns that open
// VISIBLE can't drift apart.
const CONTENT_TITLE_ATTRS = ['title', 'subtitle', 'angle'];

/**
 * Draft attributes counted as near-always-blank, so they stop opening as
 * columns (bd startsim-8hgmq.10). Across all 153 live drafts on 2026-09-07,
 * `sent_at` was filled in 1 and `assignee_name` in 1 — against content_type
 * 153/153, status 153/153, judge_verdict 150/153 and candidate_index 150/153.
 * Two of nine default columns rendered an em dash in 152 of 153 rows, on a
 * table that overflowed at every viewport including 1440.
 *
 * They are LIFECYCLE fields, not junk: sent_at fills as drafts get sent and
 * assignee_name as they get assigned. Neither is worth a DEFAULT column while
 * almost every row is blank; both stay one toggle away in the Columns menu, and
 * a team that starts assigning drafts switches Assignee straight back on.
 */
const DRAFT_SPARSE_ATTRS = ['sent_at', 'assignee_name'];

// TOPIC_REVIEW_CONFIG / NEWS_REVIEW_CONFIG used to be declared right here,
// which is why the board had no decision at all: there was nothing for a
// second surface to import (bd startsim-6y458). They live in
// lib/review-vocabulary.ts now, and the board renders the same shared cluster
// over the same objects, so the two surfaces cannot drift into writing
// different fields for the same word.

export default function TypeRecordsPage() {
  const params = useParams<{ typeKey: string }>();
  const typeKey = params.typeKey;
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [addOpen, setAddOpen] = useState(false);
  const [selected, setSelected] = useState<EntityRecord | null>(null);
  // ?open=<id> lands on one record: its drawer opens over the table, and the
  // param is dropped so closing the drawer leaves a plain table URL
  // (bd startsim-m7fdm.36 — Activity's links to a scope or a source).
  const openId = searchParams.get(OPEN_RECORD_PARAM);
  useEffect(() => {
    if (!openId) return;
    let live = true;
    getEntity(openId)
      .then((rec) => {
        if (live && rec) setSelected(rec);
      })
      .catch(() => {})
      .finally(() => {
        if (!live) return;
        const rest = new URLSearchParams(searchParams.toString());
        rest.delete(OPEN_RECORD_PARAM);
        const qs = rest.toString();
        router.replace(qs ? `${pathname}?${qs}` : pathname);
      });
    return () => {
      live = false;
    };
  }, [openId, searchParams, router, pathname]);
  // Rows this session has acted on, and where they sat when it happened. The
  // reviewer's own click must never move the row out from under them
  // (startsim-azyag); the logic lives in lib/board.ts.
  const [acted, setActed] = useState<ActedRow[]>([]);
  // Title search. Deliberately LOCAL rather than in the URL: the facet value is
  // folded into the table's remount `key` below, and doing that to a
  // per-keystroke value would tear focus out of the box mid-word.
  const [search, setSearch] = useState('');
  // The ids in the order they are currently rendered. A ref, not state: it is
  // read only at the moment of a click, and making it state would re-render the
  // table on every reorder it is trying to describe.
  const rowOrderRef = useRef<EntityRecord['id'][]>([]);

  const typesQuery = useQuery({
    queryKey: ['schema-types'],
    queryFn: () => listTypes(),
  });
  const type = typesQuery.data?.results.find((t) => t.key === typeKey);
  // Who is reading, for the drawer's write controls (bd startsim-m7fdm.32). The
  // record's own permissions decide; the role is the fallback for a tenant that
  // sends none. Same ['whoami'] key as the draft page, so one request.
  const meQuery = useQuery({ queryKey: ['whoami'], queryFn: () => whoami(), staleTime: 5 * 60_000 });

  const statusAttr = useMemo(() => pickStatusAttr(type), [type]);
  const hasContentTypeAttr = useMemo(
    () => (type?.attributes ?? []).some((a) => a.name === CONTENT_TYPE_ATTR),
    [type?.attributes],
  );
  // The attribute the State chip row filters on, and the URL key it travels
  // under. pickStatusAttr falls back to the type's FIRST enum when none is named
  // `status` — `source_type` on Approved Source — so a hardcoded 'status' here
  // offered source types as chips and then filtered on a field no source record
  // has, emptying a populated table (bd startsim-lkcpn). null when the type has
  // no such enum, or when that enum is content_type (the Kind row owns it).
  const stateKey = useMemo(() => {
    const name = choicesOf(statusAttr).length ? statusAttr?.name : undefined;
    return name && name !== CONTENT_TYPE_ATTR ? name : null;
  }, [statusAttr]);

  // Facet filters (Kind = content_type, State = status), seeded from and mirrored
  // to the URL: a deep link like /t/topic?content_type=lead_magnet lands
  // pre-filtered, and a filtered view is shareable. Applied CLIENT-SIDE over the
  // bounded record set — the backend can't filter by a data-blob field.
  const filterState = useMemo<Record<string, string>>(() => {
    const fs: Record<string, string> = {};
    const kind = searchParams.get(CONTENT_TYPE_ATTR);
    const state = stateKey ? searchParams.get(stateKey) : null;
    if (kind && hasContentTypeAttr) fs[CONTENT_TYPE_ATTR] = kind;
    if (state && stateKey) fs[stateKey] = state;
    return fs;
  }, [searchParams, hasContentTypeAttr, stateKey]);

  const anyFilter = Object.keys(filterState).length > 0;
  const isContent = typeKey === CONTENT_TYPE_KEY;
  const activeKind = filterState[CONTENT_TYPE_ATTR];

  // ---- approving a topic goes to its story (bd startsim-z384k) ----
  //
  // The three shared review surfaces (this table's inline cluster, the drawer's
  // decision bar and its `a` shortcut, the board card's cluster) all report a
  // save through a bare `onSaved?: () => void`, so nothing tells us WHICH
  // decision fired. The watch wraps the collection client and reads the answer
  // off the record the server sent back — see lib/approve-watch.ts for why it
  // gates on the TRANSITION and not on the value (a note saved on an already
  // approved topic must not navigate).
  //
  // Only the content spine navigates. News curation ends at the decision and the
  // generic types have nowhere to go.
  const topicReview = useMemo(
    () => resolveReviewConfig(type, isContent ? TOPIC_REVIEW_CONFIG : undefined),
    [type, isContent],
  );
  const approveWatch = useMemo(
    () =>
      createApproveWatch(collectionClient, topicReview.statusName, (saved) => {
        primeEntity(qc, saved.id, saved);
        // THE OPEN DRAWER MOVES ONTO WHAT IT JUST SAVED (bd startsim-jkkn7.19).
        // `selected` is the record the drawer's "Edit fields" form is filled
        // from and asserts the version of; left on the pre-decision snapshot, a
        // note or a status override followed by Edit fields would merge over the
        // blob from BEFORE the decision. Only the drawer's own record moves —
        // a save on another row (the inline actions) leaves it where it is.
        setSelected((prev) => (prev && String(prev.id) === String(saved.id) ? saved : prev));
      }),
    [topicReview.statusName, qc],
  );
  // Where "back" returns to — the reviewer's own location, scope and all. Read
  // at click time rather than baked into a memo so a filter change between
  // render and decision still comes back correctly.
  const returnPath = currentReturnPath(pathname, searchParams.toString());
  const approveNav = useCallback(
    (row: EntityRecord): boolean => {
      if (!isContent) return false;
      if (!approveWatch.tookApproval(row, topicReview.transitions.approve)) return false;
      // THE DRAFT STARTS HERE, not six hours later at the next n8n poll tick
      // (bd startsim-m7fdm.19). Fired and NOT awaited: the approval has already
      // been saved, so a slow or refused dispatch must not hold the navigation —
      // and it is started BEFORE the push so the story page's `TopicDrafts`
      // seeds "Generating… (~2 min)" from the run store on its first frame.
      // `row` is the PRE-save copy, which is the right one: the writer's story
      // is built from title/market/angle/sources, none of which an approval
      // touches. See lib/approve-dispatch.ts for the whole ordering argument.
      void dispatchDraftForApproval(row);
      router.push(storyHref(row.id, returnPath));
      return true;
    },
    [isContent, approveWatch, topicReview.transitions.approve, router, returnPath],
  );

  const isNews = typeKey === NEWS_TYPE_KEY;
  const isDraft = typeKey === DRAFT_TYPE_KEY;

  // ---- the Drafts default view (startsim-f4lac) ----
  // ONE home for drafts, narrowed by a default the user can SEE and CLEAR — not
  // a second tab per state. lib/drafts-view.ts carries the whole rationale.
  const viewParams = useMemo(
    () => Object.fromEntries(searchParams.entries()) as Record<string, string>,
    [searchParams],
  );
  const gateOn = isDraft && topicGateActive(viewParams);
  // The approved topics, narrowed SERVER-side; the ids are then re-derived from
  // the rows that came back rather than trusted from the envelope — the same
  // defence topic-gate.ts documents.
  const approvedTopicsQuery = useQuery({
    queryKey: ['entities', CONTENT_TYPE_KEY, 'approved'],
    queryFn: () =>
      listAllEntities(CONTENT_TYPE_KEY, {
        filters: { 'attr.status__in': APPROVED_TOPIC_STATUSES.join(',') },
      }),
    enabled: gateOn,
  });
  const approvedIds = useMemo(
    () => approvedTopicIds(approvedTopicsQuery.data ?? []),
    [approvedTopicsQuery.data],
  );
  // Never fetch drafts under a gate whose id list has not arrived: that renders
  // an empty table (the `__none__` sentinel) and then flips.
  //
  // A FAILED topic fetch is not the same as a pending one. Waiting on
  // `isSuccess` alone would leave /t/draft loading forever under a chip
  // claiming "Topic approved" — an invisible filter that has stopped being a
  // filter, which is the exact failure this bead is about. So an error drops
  // the gate (never showing FEWER drafts than exist) and says so out loud.
  const gateBroken = gateOn && approvedTopicsQuery.isError;

  // ---- the test-draft gate (startsim-onrb7) ----
  // Which of this org's members are OURS rather than the customer's. The roster
  // is the only place that says so: a platform QA account is an ordinary member
  // of the customer's org (that is how it signs in), so nothing on the draft row
  // itself can resolve `owner_sub` to a person. lib/roster.ts owns the rule.
  const originGateOn = isDraft && originGateActive(viewParams);
  const membersQuery = useQuery({
    queryKey: ['org-members'],
    queryFn: () => orgMembers(),
    enabled: originGateOn,
  });
  const operatorSubList = useMemo(
    () => (membersQuery.data ? operatorSubs(normalizeMembers(membersQuery.data)) : []),
    [membersQuery.data],
  );
  // A REFUSED ROSTER COSTS ONE HALF OF THIS GATE, NOT THE GATE (bd
  // startsim-m7fdm.9). `GET /api/v1/org/members/` needs an admin-tier bearer
  // (startsim-q79l), so every member-role reviewer gets a 403 — measured live
  // 2026-10-05 as qa+ma@startsimpli.com on both path forms. This used to read
  // `originGateBroken` and, on that one failure, drop the chip AND skip
  // applyOriginGate: the filter that keeps our test drafts out of the
  // customer's queue was off for exactly the people it protects, silently.
  //
  // It is not broken. `madeByOperator` has two halves and only one of them
  // needs a roster: `isOperatorEmail(_triggered_by)` reads a domain off the
  // draft itself (five of the 169 live drafts on 2026-10-05), while
  // `owner_sub ∈ operatorSubs` needs the roster to resolve a sub to a person
  // (three). So the gate RUNS either way — `operatorSubList` is already [] on
  // error and applyOriginGate fails open over an empty list — and what the page
  // owes the reader is the missing half, said out loud, the way the topic gate
  // below and the AssigneePicker already do.
  const rosterUnavailable = originGateOn && membersQuery.isError;
  const gateReady =
    (!gateOn || approvedTopicsQuery.isSuccess || approvedTopicsQuery.isError) &&
    (!originGateOn || membersQuery.isSuccess || membersQuery.isError);
  // ONE chip list for both default-view gates: the Drafts default
  // (startsim-f4lac) and the Dashboard queue a reader arrived from
  // (startsim-8hgmq.14). A gate the page does not SAY it applied reads to the
  // reader as an empty pipeline rather than as a filter.
  const viewChips = useMemo(
    () => [
      ...(isDraft
        ? draftsViewChips(viewParams).filter(
            // The topic gate's chip goes when its gate goes. The origin gate's
            // STAYS: a refused roster narrows it, it does not stop it.
            (c) => !(gateBroken && c.param === TOPIC_GATE_PARAM),
          )
        : []),
      // The Dashboard's draft queue, same rule as the topic one: a gate the
      // page does not SAY it applied reads as an empty pipeline (startsim-tkfzu).
      ...(isDraft ? draftQueueChips(viewParams) : []),
      ...(isContent ? topicQueueChips(viewParams) : []),
    ],
    [isDraft, isContent, viewParams, gateBroken],
  );

  // `title` on the topic spine, `story_title` on drafts — see pickTitleAttr.
  const titleAttr = useMemo(() => pickTitleAttr(type), [type]);

  // Everything the BACKEND can narrow, in the verified `attr.<name>__<op>` shape.
  const serverFilters = useMemo<EntityFilters>(
    () => ({
      ...searchFilters(search, titleAttr),
      ...(isDraft && !gateBroken
        ? draftsViewFilters(viewParams, approvedIds, type?.attributes ?? [])
        : {}),
    }),
    [titleAttr, search, isDraft, gateBroken, viewParams, approvedIds, type?.attributes],
  );
  const anyServerFilter = Object.keys(serverFilters).length > 0;

  // Sort is client-side over the full (bounded) set — the backend can't ORDER BY a
  // data-blob field. So a sort, like a filter, switches the table to fetch-all.
  const [sort, setSort] = useState<{ sortBy?: string | null; sortDirection?: 'asc' | 'desc' }>({});
  const anySort = !!sort.sortBy;
  // The content spine ALWAYS fetches the full (bounded) set so its default order —
  // active on top, rejected sunk to the bottom — spans every row, not just a page.
  // A server-narrowed view ALWAYS fetches its whole (bounded) result set, so the
  // "N total" below counts what MATCHED rather than the length of a page.
  // Mixing a server filter with server pagination is what makes a filtered
  // table's total lie.
  const needAll = anyFilter || anySort || isContent || isDraft || anyServerFilter;

  /** Set (or clear) view params — the default-filter chips' ✕ and "Show everything". */
  function applyViewParams(next: Record<string, string>) {
    const sp = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(next)) sp.set(k, v);
    setPage(1);
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  }

  /**
   * Everything off: the default halves, the Dashboard queue gate, the Kind/State
   * facets and the title search — in ONE replace.
   *
   * THE WITHHELD COUNT PROMISES THE ROWS IT NAMES, so the control it labels has
   * to deliver every one of them. `displayCount` is already narrowed by the
   * facets and the search, which means both feed the "N hidden" figure; a click
   * that cleared only the view params would state 158 and hand back 3. That is
   * bd startsim-8hgmq.16 restated inside the one interaction written to fix it.
   *
   * One `router.replace`, not `applyViewParams` then `applyFilters` — two
   * replaces in a row race, and the loser silently wins.
   */
  function showEverything() {
    const sp = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries({ ...clearedDraftsView(), ...clearedTopicQueue() })) {
      sp.set(k, v);
    }
    sp.delete(CONTENT_TYPE_ATTR);
    if (stateKey) sp.delete(stateKey);
    setSearch('');
    setPage(1);
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  }

  function applyFilters(next: Record<string, unknown>) {
    const sp = new URLSearchParams(searchParams.toString());
    for (const key of stateKey ? [CONTENT_TYPE_ATTR, stateKey] : [CONTENT_TYPE_ATTR]) {
      const v = next[key];
      if (v) sp.set(key, String(v));
      else sp.delete(key);
    }
    setPage(1);
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  }

  // Unfiltered → server-paginated (the default table). Any facet active → fetch
  // the (bounded) full set once and filter + paginate client-side.
  const pagedQuery = useQuery({
    queryKey: ['entities', typeKey, page],
    queryFn: () => listEntities(typeKey, page, { page_size: String(PAGE_SIZE) }),
    enabled: !!type && !needAll,
  });
  const allQuery = useQuery({
    queryKey: ['entities', typeKey, 'all', serverFilters],
    queryFn: () => listAllEntities(typeKey, { filters: serverFilters }),
    enabled: !!type && needAll && gateReady,
  });
  // HOW MANY DRAFTS EXIST, from a request the default view cannot narrow.
  //
  // `allQuery` is already server-narrowed by `attr.topic_ref__in`, so its length
  // is the size of the GATE'S RESULT, not of the type — deriving "hidden" from
  // it would leave every topic-less draft (bd startsim-sr38f) uncounted and
  // state a confidently wrong number, which is bd startsim-8hgmq.16 in mirror
  // image. One page-1 request carries `count` for the whole type and cannot be
  // narrowed by anything on this page.
  const corpusQuery = useQuery({
    queryKey: ['entities', typeKey, 'corpus'],
    queryFn: () => listEntities(typeKey, 1),
    enabled: !!type && isDraft,
  });

  // WHY THIS TABLE MIGHT BE EMPTY, when the org gates the type by scope (bd
  // startsim-44bar). Its own unfiltered probe rather than a read off the lists
  // above, because EVERY view here is `needAll` — `listAllEntities` walks the
  // pages and hands back a bare array, so the envelope carrying the report is
  // already gone by the time this page sees rows. See `fetchScopeAccess`.
  const scopeQuery = useQuery({
    queryKey: ['scope-access', typeKey],
    queryFn: () => fetchScopeAccess(typeKey),
    enabled: !!type,
    staleTime: 5 * 60_000,
  });

  const filteredRecords = useMemo(() => {
    let rows = allQuery.data ?? [];
    if (isDraft) {
      // Cap-exceeded fallback: more approved topics than the backend's comma
      // list takes, so the gate is applied here rather than silently dropped.
      if (!gateBroken && draftsGateNeedsClient(viewParams, approvedIds)) {
        rows = applyTopicGate(rows, approvedIds);
      }
      // Recency is client-side because the backend has no filter on created_at
      // (see draftsViewFilters). The topic gate above bounds what reaches it.
      rows = applyDraftsRecency(rows, viewParams);
      // And the drafts the platform team made while testing this tenant. Client
      // side for a harder reason than the other two: neither `owner_sub` (a row
      // column) nor `_triggered_by` (an undeclared attribute) can be asked of
      // the server without re-running bd startsim-8hgmq.4.
      //
      // UNCONDITIONAL on the roster (bd startsim-m7fdm.9). `operatorSubList` is
      // [] while the read is in flight AND when it is refused; the `owner_sub`
      // half then matches nothing and the `_triggered_by` half still runs. The
      // old `!originGateBroken` guard turned one refused request into no gate at
      // all for every member-role reviewer.
      if (originGateActive(viewParams)) {
        rows = applyOriginGate(rows, operatorSubList);
      }
      // Where the Dashboard's "Awaiting a review decision" card lands
      // (bd startsim-tkfzu). Re-runs the SAME predicate the card counted, over
      // the same test-draft gate — so the number on the card and the list under
      // it are one filter() call. The origin half above is already applied and
      // re-applying it is idempotent; passing the subs keeps the two paths one
      // predicate rather than two that must be kept in step.
      rows = applyDraftQueue(rows, viewParams, type, operatorSubList);
    }
    // Where the Dashboard's "needs a human" cards land. The gate re-runs the
    // SAME predicate the card counted (lib/health-data.ts QUEUE_ROWS), so the
    // number on the card and the list under it are one filter() call and cannot
    // disagree — they used to, by 22 rows and by 61 (bd startsim-8hgmq.14).
    // Applied HERE rather than after, so `totalCount` below counts it too.
    if (isContent) rows = applyTopicQueue(rows, viewParams, type);
    return rows.filter((r) =>
      Object.entries(filterState).every(
        ([k, v]) => String(readData(r.data, k) ?? '') === v,
      ),
    );
  }, [
    allQuery.data,
    filterState,
    isContent,
    isDraft,
    gateBroken,
    operatorSubList,
    viewParams,
    approvedIds,
    type,
  ]);

  // The content spine (topic) shows a stacked Title + subtitle (the split-off
  // `subtitle`, else `angle`) as its primary column and folds the now-redundant
  // title/subtitle/angle columns into it — killing the old Name==Title dup.
  // Remember WHICH row was acted on and WHERE it sat, so the refetch cannot
  // move it. `onSaved` takes no arguments, so the row is closed over by the cell.
  const remember = useCallback(
    (row: EntityRecord) => {
      const index = Math.max(rowOrderRef.current.indexOf(row.id), 0);
      setActed((prev) => noteActed(prev, { id: row.id, index, decision: 'decided' }));
      void qc.invalidateQueries({ queryKey: ['entities', typeKey] });
    },
    [qc, typeKey],
  );

  const myRole = meQuery.data?.role;
  const columns = useMemo(() => {
    const attrs = type?.attributes ?? [];
    if (isContent) {
      return buildRecordColumns(attrs, {
        subtitleAttrs: ['subtitle', 'angle'],
        // On a kind page (Weekly Briefs, Evergreen, General) every row is that
        // kind and the heading says so; a Kind column would repeat it per row.
        hide: activeKind ? [...CONTENT_TITLE_ATTRS, CONTENT_TYPE_ATTR] : CONTENT_TITLE_ATTRS,
        // Per-row fast triage: ✕ reject · ✓ good · ✎ edit, act-in-place (no drawer).
        // The header names WHAT is being decided — approving a topic and
        // approving a draft are different kinds of decision (startsim-b313v).
        actionsHeader: TOPIC_ACTIONS_HEADER,
        actionsCell: type
          ? (row) => (
              <div className="flex items-center justify-end gap-2">
                <JustActed acted={acted} id={row.id} />
                <InlineReviewActions
                  client={approveWatch.client}
                  type={type}
                  record={row}
                  config={TOPIC_REVIEW_CONFIG}
                  // A reader who cannot change this topic sees its state, not
                  // decisions that end in "Could not save." (bd startsim-m7fdm.32).
                  // Per record, the same answer the drawer's canEdit gets.
                  canEdit={canEditRecord(row, myRole)}
                  // Remember the row EITHER WAY. Approving navigates away, but
                  // the reviewer comes back — and finding the row held where
                  // they left it is the whole point of startsim-azyag.
                  onSaved={() => {
                    remember(row);
                    approveNav(row);
                  }}
                />
              </div>
            )
          : undefined,
      });
    }
    if (isNews) {
      // News curation: ✓ Accept (→acceptable) · ✕ Reject in place — the gate that
      // decides which articles are eligible for topic generation.
      return buildRecordColumns(attrs, {
        actionsHeader: NEWS_ACTIONS_HEADER,
        actionsCell: type
          ? (row) => (
              <div className="flex items-center justify-end gap-2">
                <JustActed acted={acted} id={row.id} />
                <InlineReviewActions
                  client={collectionClient}
                  type={type}
                  record={row}
                  config={NEWS_REVIEW_CONFIG}
                  onSaved={() => remember(row)}
                />
              </div>
            )
          : undefined,
      });
    }
    if (isDraft) {
      // "Created by" (bd startsim-4gw21). A reviewer found drafts nobody on her
      // team had written and had to ASK where they came from; the answer was on
      // the row the whole time (`_origin` + `owner_sub`) and simply never
      // rendered. Appended rather than threaded through buildRecordColumns
      // because neither field is a DECLARED attribute — see origin-column.ts.
      return [...buildRecordColumns(attrs), originColumn()];
    }
    return buildRecordColumns(attrs);
  }, [type, isContent, isNews, isDraft, acted, approveWatch, approveNav, activeKind, myRole, remember]);

  const hasStatusBoard = !!statusAttr;

  // The attribute the State chip row is drawn from — and therefore the one whose
  // COLUMN repeats it (bd startsim-m7fdm.11). Read off `statusAttr` and gated on
  // the same `choicesOf(...).length` that `filtersConfig` below gates the chip
  // section on, so the column can only be dropped where the chips that replace
  // it are actually rendered. Hardcoding 'status' here would let the two drift:
  // pickStatusAttr falls back to the FIRST enum with choices when no attribute
  // is named `status`, and then the dropped column would not be the charted one.
  const stateChipAttr = stateKey;

  // Which columns the table OPENS with — owned by record-columns.ts so every
  // view built on buildRecordColumns gets the same defaults (and the same
  // never-default set) without a per-call-site list.
  //
  // persistKey is bumped whenever those defaults change: a saved column choice is
  // read back verbatim and wins outright, so without a bump a returning reviewer
  // keeps the old columns and the change is invisible to exactly the people who
  // asked for it.
  const columnVisibility = useMemo(() => {
    return {
      enabled: true,
      alwaysVisible: isContent || isNews ? ['name', '__actions'] : ['name'],
      defaultVisible: defaultVisibleColumns(type?.attributes ?? [], {
        // On the content spine these are folded into the stacked Title column.
        hide: isContent ? CONTENT_TITLE_ATTRS : undefined,
        withActions: isContent || isNews,
        // Where the row came from sits next to when it arrived — the two halves
        // of the question a reviewer actually asks (bd startsim-4gw21). Default
        // ON: a provenance column nobody switches on answers nobody's question.
        afterCreated: isDraft ? [ORIGIN_COLUMN_ID] : undefined,
        // Measured empty on this view, so they do not open as columns. NOT
        // fixed by folding the origin column back inside the attribute cap —
        // afterCreated sits outside it on purpose, so a computed column can
        // never evict a declared attribute a reviewer reads.
        sparse: isDraft ? DRAFT_SPARSE_ATTRS : undefined,
        // The State column says exactly what the State chips directly above the
        // grid already say, on the table reviewers have twice said is too wide
        // (bd startsim-m7fdm.11). Topics ONLY — Quinn asked for this table, and
        // `status` lives in the shared PREFERRED_ATTRS, so doing it in
        // record-columns.ts would have pulled State out of Drafts and News too.
        // Still one toggle away in the Columns picker.
        shownAsFilter: isContent && stateChipAttr ? [stateChipAttr] : undefined,
      }),
      // v7: the Topics table stops opening on State — the chip row directly
      // above the grid already says it (bd startsim-m7fdm.11). Quinn and every
      // OGMC reviewer already carry a saved v6 choice, and a stored choice is
      // read back VERBATIM and never consults `defaultVisible` at all
      // (UnifiedTable: `if (stored) return JSON.parse(stored)`), so without this
      // bump the change would be invisible to exactly the people who asked for
      // it and visible only to someone who had never opened the table.
      //
      // The key is shared across types, so the bump also resets saved choices on
      // Drafts and News. That is the accepted cost of the mechanism and the same
      // one v5→v6 paid: a per-type suffix would buy those two a preserved
      // layout at the price of a version number that means something different
      // per table. The defaults are what a reviewer sees either way.
      //
      // v8 was: an attribute named `name` (scope, client) and any longtext
      // attribute stop being default columns (bd startsim-m7fdm.40,
      // startsim-dshrd).
      // v6 was: the News Item table stops opening on Url / Title / Snippet —
      // three wide columns in its default six, one of them a duplicate of the
      // Name column — and does not backfill their slots (bd startsim-8hgmq.1).
      // v5 was: Created moves up next to the title, ai_rank / scope_path /
      // team_verdict stop being default columns (bd startsim-b008b), and the
      // draft table gains "Created by" (bd startsim-4gw21).
      persistKey: `records-${typeKey}-v8`,
    };
  }, [type?.attributes, typeKey, isContent, isNews, isDraft, stateChipAttr]);

  // Kind + State facet chips (shared TableFilters). Options are the raw enum
  // values; UnifiedTable renders the chips and reports changes via onChange —
  // we mirror them to the URL and apply the predicate above.
  const filtersConfig = useMemo<FiltersConfig | undefined>(() => {
    const sections: FiltersConfig['config']['sections'] = [];
    if (hasContentTypeAttr) {
      sections.push({
        id: 'kind',
        type: 'chips',
        filters: [
          {
            id: CONTENT_TYPE_ATTR,
            label: 'Kind',
            options: CONTENT_CATEGORIES.map((c) => c.key),
            // The sidebar's words, not the stored keys; the key stays the value.
            optionLabels: Object.fromEntries(CONTENT_CATEGORIES.map((c) => [c.key, c.label])),
          },
        ],
      });
    }
    if (stateKey) {
      // Drafts read in the team's own words, in pipeline order, without the
      // retired values no row carries (bd startsim-krfe4). Other types keep the
      // declared choices as they are.
      const declared = choicesOf(statusAttr);
      const stateOptions =
        isDraft && stateKey === STATUS_ATTR
          ? draftStateChipOptions(
              declared,
              (allQuery.data ?? []).map((r) => String(readData(r.data, STATUS_ATTR) ?? '')),
            )
          : declared;
      sections.push({
        id: 'state',
        type: 'chips',
        // Named after the attribute it filters, through the same helper as that
        // attribute's column header: `status` still reads "State", and
        // `source_type` reads "Source type".
        filters: [
          {
            id: stateKey,
            label: humanizeHeader(stateKey),
            options: stateOptions,
            optionLabels:
              isDraft && stateKey === STATUS_ATTR
                ? Object.fromEntries(stateOptions.map((o) => [o, draftStatusLabel(o)]))
                : undefined,
          },
        ],
      });
    }
    if (sections.length === 0) return undefined;
    return {
      enabled: true,
      position: 'top',
      collapsible: false,
      // Show the Kind/State facet chips open on load instead of tucked behind the "Filters" toggle.
      defaultExpanded: true,
      config: { sections },
      value: filterState,
      onChange: (fs) => applyFilters(fs),
    };
    // applyFilters closes over the current searchParams/pathname, refreshed each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasContentTypeAttr, statusAttr, stateKey, filterState, isDraft, allQuery.data]);

  function handleRowClick(row: EntityRecord) {
    if (typeKey === DRAFT_TYPE_KEY) router.push(`/draft/${row.id}`);
    else setSelected(row);
  }

  const records = useMemo(() => {
    const base = needAll ? filteredRecords : (pagedQuery.data?.results ?? []);
    const all = needAll ? (allQuery.data ?? base) : base;
    // A row the reviewer just acted on is put back even when the active facet
    // has stopped matching it — approving under State=suggested must not make
    // the row VANISH, which reads as data loss rather than as a filter working.
    const kept = readmitActed(all, base, acted);
    // Default topic order: active on top (newest first), rejected/written sunk to
    // the bottom — so rejected topics stop reappearing. An explicit column sort
    // wins. Just-acted rows are then held at the position they were acted on, so
    // the status re-rank never moves a row out from under the person who moved it.
    if (isContent && !anySort) return holdActedPositions(kept, acted, defaultTopicOrder);
    return kept;
  }, [needAll, filteredRecords, allQuery.data, pagedQuery.data, isContent, anySort, acted]);
  const recordsLoading = needAll ? allQuery.isLoading : pagedQuery.isLoading;

  // Collapse rejected out of the main list so they stop cluttering the active
  // review — kept, not deleted, and expandable below (startsim-ay9l). Skipped
  // when the user is explicitly viewing the State=rejected filter, and skipped
  // under a Dashboard queue gate: that pile was COUNTED with whatever rejected
  // rows satisfy its predicate, so collapsing them away here would put a
  // smaller number on screen than the card the reader clicked
  // (bd startsim-8hgmq.14).
  const collapseRejected =
    isContent && filterState[STATUS_ATTR] !== 'rejected' && !topicQueueActive(viewParams);
  const [showRejected, setShowRejected] = useState(false);
  const { visibleRecords, rejectedRecords } = useMemo(() => {
    if (!collapseRejected) return { visibleRecords: records, rejectedRecords: [] as EntityRecord[] };
    const vis: EntityRecord[] = [];
    const rej: EntityRecord[] = [];
    for (const r of records) {
      const isRejected = String(readData(r.data, STATUS_ATTR) ?? '') === 'rejected';
      // A row you JUST rejected stays in the list, marked — collapsing it away
      // in the same breath is the disappearance this lane exists to stop.
      (isRejected && !actedOn(acted, r.id) ? rej : vis).push(r);
    }
    return { visibleRecords: vis, rejectedRecords: rej };
  }, [records, collapseRejected, acted]);

  // THE count for this view — one expression, read by the header AND handed to
  // the table as its pagination total, because a count and a list computed
  // separately drift (bd startsim-8hgmq.16). They had: the header counted every
  // row that MATCHED (84 topics) while the body rendered the 68 left after the
  // rejected pile was collapsed out of it, so the page stated a size its own
  // list did not have, on every load, with no interaction.
  //
  // `visibleRecords` IS what the table is given, so deriving from it cannot
  // disagree with it. The server branch is the one case where that would be
  // wrong: an unfiltered table holds a single PAGE, so its length is 20, not the
  // size of the type — there the server's own count is the honest number, and
  // `collapseRejected` implies `isContent` implies `needAll`, so the two
  // branches never overlap.
  const displayCount = needAll ? visibleRecords.length : (pagedQuery.data?.count ?? 0);

  // AN EMPTY TABLE A MISSING SCOPE GRANT EXPLAINS IS AN ABSENCE, not a result
  // set — bd startsim-4ipm's rule applied to the read gate. Until this bead a
  // member holding no grant on /ogmc read "0 total", "No results found.", "No
  // items" and had nothing on screen to point at: the same plausible empty
  // answer as the 2026-08-20 blackout, and the same wrong conclusion ("the app
  // lost our content") waiting at the end of it.
  //
  // It asks `readableCount` — the UNFILTERED server count — and not
  // `visibleRecords.length`, because this page's default view narrows hard
  // (three halves on Drafts) and a permissions banner over a filter's empty
  // result is a nag. A nag is how a reader learns to ignore the one screen that
  // means something.
  const scopeBlocked = scopeAbsence({
    access: scopeQuery.data?.access,
    typeKey,
    typeLabel: type?.label,
    readableCount: scopeQuery.data?.readableCount ?? 0,
    loading: scopeQuery.isLoading,
  });

  // WHAT THE VIEW WITHHELD, said in the same breath as what it shows
  // (bd startsim-onrb7, bd startsim-sr38f). The Drafts queue narrows hard — three
  // default halves — and until this bead the header said "36 total" standing over
  // a type of 156. A count that describes something other than the corpus, with
  // no disclosure of the difference, is what a reviewer reads as "the pipeline is
  // empty" rather than as "a filter is on".
  //
  // Drafts only: the topic table already names its withheld pile as "N rejected"
  // below, and two disclosures on one header would say the same thing twice.
  const withheldCount =
    isDraft && needAll && corpusQuery.data ? Math.max(corpusQuery.data.count - displayCount, 0) : 0;

  // Naming what was withheld is the other half. The rejected pile is kept, not
  // deleted, and expandable below — but that disclosure is under the table, and
  // a reviewer who reads a count has no reason to scroll looking for rows the
  // header never mentioned. So the header says both numbers and the second one
  // opens the pile it names.
  const rejectedRef = useRef<HTMLDivElement | null>(null);
  function revealRejected() {
    setShowRejected(true);
    // Not available under jsdom, and not worth a test double either way.
    rejectedRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
  }

  // Read at click time by `remember` above, so an action records the position the
  // row actually held on screen. Written from an effect rather than during
  // render (react-hooks/refs): the only readers are click handlers, and a click
  // cannot land before the commit that put those rows on screen.
  useEffect(() => {
    rowOrderRef.current = visibleRecords.map((r) => r.id);
  }, [visibleRecords]);

  if (typesQuery.isLoading) {
    return <p className="text-sm text-gray-500">Loading…</p>;
  }

  if (!type) {
    return (
      <div className="space-y-4">
        <p className="text-gray-600">
          No type called <span className="font-mono">{typeKey}</span> yet.
        </p>
        <p className="text-sm text-gray-500">
          Types are defined in the Foundry console, then appear here automatically.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-900">
          {/* A Kind on Topics IS a sidebar destination (Weekly Briefs…), so the
              title follows it. On Drafts it is only a filter — the Kind chip
              already says it — and a draft list titled "Weekly Briefs" read as
              the topics page (bd startsim-rbkvp). */}
          {isContent && activeKind ? contentCategoryLabel(activeKind) : listTitle(type)}
        </h1>
        <div className="flex items-center gap-3">
          <span data-testid="record-count" className="text-sm text-gray-500">
            {scopeBlocked ? (
              // Not "0 total". A zero standing beside the explanation of why it
              // is a zero is the same unexplained number the explanation is
              // there to retire.
              recordCountLabel(ABSENCE_DASH)
            ) : rejectedRecords.length > 0 ? (
              <>
                {displayCount} shown{' · '}
                <button
                  type="button"
                  onClick={revealRejected}
                  className="underline underline-offset-2 hover:text-gray-700"
                  title="Rejected topics are kept out of the review queue — open them"
                >
                  {rejectedRecords.length} rejected
                </button>
              </>
            ) : withheldCount > 0 ? (
              <>
                {displayCount} shown{' · '}
                {/* The disclosure IS the way out of it — one click clears all
                    three halves at once. Clearing the topic gate alone surfaces
                    none of the 38 topic-less drafts, because every one of them
                    is older than the recency window (bd startsim-sr38f). */}
                <button
                  type="button"
                  onClick={showEverything}
                  className="underline underline-offset-2 hover:text-gray-700"
                  title={`This view is hiding ${withheldCount} of ${corpusQuery.data?.count ?? 0} drafts — show all of them`}
                >
                  {withheldCount} hidden
                </button>
              </>
            ) : (
              recordCountLabel(displayCount)
            )}
          </span>
          {hasStatusBoard ? (
            // Where this goes is a decision, not a string — which of the
            // filters you are looking through describe WHICH RECORDS, and so
            // come with you (bd startsim-flv2x). lib/view-toggle.ts owns it.
            <Link href={boardViewHref(typeKey, viewParams)}>
              <Button variant="outline" size="sm">
                Board view
              </Button>
            </Link>
          ) : null}
          {/* A view-only seat is refused on every create, so it is not handed a
              form to fill and lose (bd startsim-hqmsx). */}
          {meQuery.data?.role !== 'viewer' ? (
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <Plus className="mr-1.5 h-4 w-4" />
              Add {type.label.toLowerCase()}
            </Button>
          ) : null}
        </div>
      </div>

      {scopeBlocked ? (
        /* The view chips go with it. "Topic approved · Last 7 days" standing
           over an empty table says a FILTER is the reason, and offering "Show
           everything" to a reader who may read nothing hands them a control
           that changes nothing. */
        <ScopeAbsence
          access={scopeQuery.data?.access}
          typeKey={typeKey}
          typeLabel={type?.label}
          readableCount={scopeQuery.data?.readableCount ?? 0}
          loading={scopeQuery.isLoading}
        />
      ) : (
        <>
          {/* The standing disclosure, for the far commoner scoped reading: a
              member holding one scope of several sees a true count of a
              narrowed corpus and has no way to tell it from a small workspace.
              Renders nothing for an exempt or ungated reader. */}
          <ScopeNotice
            access={scopeQuery.data?.access}
            typeKey={typeKey}
            typeLabel={type?.label}
          />

          {viewChips.length > 0 || isDraft ? (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-gray-500">Showing:</span>
              {viewChips.length === 0 ? (
                <span className="text-gray-500">everything in the pipeline</span>
              ) : (
                viewChips.map((c) => (
                  <button
                    key={c.param}
                    type="button"
                    onClick={() => applyViewParams({ [c.param]: c.value })}
                    className="inline-flex items-center gap-1 rounded-full border border-primary-200 bg-primary-50 px-2.5 py-1 text-xs font-medium text-primary-700 hover:bg-primary-100"
                    title={`Remove the "${c.label}" filter`}
                  >
                    {c.label}
                    <X className="h-3 w-3" />
                  </button>
                ))
              )}
              {gateBroken ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">
                  Could not check which topics are approved — showing drafts unfiltered
                </span>
              ) : null}
              {/* The origin gate's missing half, named (bd startsim-m7fdm.9).
                  Not "the gate is off" — it is on, and the chip beside this says
                  so: a draft that names a platform address in `_triggered_by` is
                  still hidden. What cannot be checked is the owner, which needs
                  the roster this reader is not allowed to read. Same words as
                  the AssigneePicker's placeholder for the same 403. */}
              {rosterUnavailable ? (
                <span
                  className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800"
                  title="Test drafts are still hidden when the draft itself names who asked for it. Matching a draft's owner to a person needs the member list, which only an admin may read."
                >
                  Roster unavailable (admin role required) — test drafts are only hidden where the
                  draft names its author
                </span>
              ) : null}
              {viewChips.length > 0 ? (
                <button
                  type="button"
                  onClick={showEverything}
                  className="text-xs font-medium text-primary-700 underline underline-offset-2 hover:text-primary-800"
                >
                  Show everything
                </button>
              ) : null}
            </div>
          ) : null}

          <UnifiedTable<EntityRecord>
            key={`records-${typeKey}-${JSON.stringify(filterState)}`}
            tableId={`records-${typeKey}`}
            data={visibleRecords}
            columns={columns}
            getRowId={(row) => String(row.id)}
            loading={recordsLoading}
            onRowClick={handleRowClick}
            // The shared debounced search box (@startsimpli/ui UnifiedTable toolbar).
            // It is a CONTROLLED input and filters nothing itself, so the narrowing
            // is ours to do — and it is done server-side, in `serverFilters`.
            search={{
              // Offered for EVERY type: a type with a declared title attribute is
              // searched on that attribute, and one without (like `draft`) falls back
              // to the backend's full-text `?search=` over the entity name. Gating the
              // box on a declared attribute left /t/draft — the surface startsim-f4lac
              // names — with no search at all.
              enabled: true,
              // Names the field actually searched: a type with no title
              // attribute is searched by its name (bd startsim-ieq8p).
              placeholder: titleAttr
                ? `Search ${type.label.toLowerCase()} titles…`
                : 'Search by name…',
              value: search,
              onChange: (v) => {
                setSearch(v);
                setPage(1);
              },
              debounceMs: 300,
              preserveFocus: true,
            }}
            filters={filtersConfig}
            // One empty message instead of "0 records" over "No results found."
            // over "No items" (bd startsim-yjyl1, startsim-bukjg). Data types
            // only: the topic and draft views narrow by default, and their
            // header already says what is held back.
            // Topics get the same one line, worded for a topic list and its kind
            // pages (review beads startsim-s6yxr, startsim-wq6b1).
            emptyState={
              isContent ? (
                <p data-testid="records-empty" className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-gray-500">
                  {search.trim() || filterState[STATUS_ATTR]
                    ? 'No topics match.'
                    : activeKind
                      ? `No ${contentCategoryLabel(activeKind)} topics yet.`
                      : 'No topics yet.'}
                </p>
              ) : isDraft ? undefined : (
                <p data-testid="records-empty" className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-gray-500">
                  {search.trim() || anyFilter ? 'No matches.' : `No ${type.label.toLowerCase()} records yet.`}
                </p>
              )
            }
            columnVisibility={columnVisibility}
            sorting={{
              // Client-side sort over whatever set is loaded; picking a sort flips
              // `needAll` on (above), so it always sorts the FULL bounded set, not
              // just the current server page.
              enabled: true,
              serverSide: false,
              value: { sortBy: sort.sortBy ?? '', sortDirection: sort.sortDirection ?? 'asc' },
              onChange: (s) => {
                setSort(s);
                setPage(1);
              },
            }}
            pagination={{
              // A sorted/filtered view holds the whole (bounded) set, so it paginates
              // client-side; the default view stays server-paginated.
              // Off for an empty table: the body already says "No results
              // found." and the header carries the count, so a third "No items"
              // under them only repeated it (bd startsim-0zree).
              enabled: displayCount > 0,
              serverSide: !needAll,
              pageSize: PAGE_SIZE,
              totalCount: displayCount,
              currentPage: page,
              onPageChange: setPage,
            }}
          />

          {collapseRejected && rejectedRecords.length > 0 ? (
            <div ref={rejectedRef} className="rounded-lg border border-border">
              <button
                type="button"
                onClick={() => setShowRejected((v) => !v)}
                className="flex w-full items-center justify-between rounded-lg px-4 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted/50"
                aria-expanded={showRejected}
              >
                <span>Rejected ({rejectedRecords.length})</span>
                <ChevronDown className={`h-4 w-4 transition-transform ${showRejected ? 'rotate-180' : ''}`} />
              </button>
              {showRejected ? (
                <div className="border-t border-border">
                  <UnifiedTable<EntityRecord>
                    tableId={`records-${typeKey}-rejected`}
                    data={rejectedRecords}
                    columns={columns}
                    getRowId={(row) => String(row.id)}
                    onRowClick={handleRowClick}
                    columnVisibility={columnVisibility}
                  />
                </div>
              ) : null}
            </div>
          ) : null}
        </>
      )}

      {typeKey === CONTENT_TYPE_KEY ? (
        // Topic = the editorial spine → the fast review-first drawer (verdict /
        // approve / reject / note, ↑↓/j-k to the next, deep field-edit behind
        // "Edit fields"). Walks the currently-visible list for prev/next.
        <ReviewDrawer
          client={approveWatch.client}
          type={type}
          // Same vocabulary as the inline cluster on this table: the drawer's
          // Approve is the same decision, so it must not say a different word.
          config={isContent ? TOPIC_REVIEW_CONFIG : undefined}
          records={showRejected ? [...visibleRecords, ...rejectedRecords] : visibleRecords}
          record={selected}
          onClose={() => setSelected(null)}
          onNavigate={setSelected}
          onSaved={() => {
            // Same memory as the inline actions — a decision made in the drawer
            // must not move the row either. `onSaved` takes no arguments, so the
            // record comes from `selected`.
            const row = selected;
            if (row) {
              setActed((prev) =>
                noteActed(prev, {
                  id: row.id,
                  index: Math.max(rowOrderRef.current.indexOf(row.id), 0),
                  decision: 'decided',
                }),
              );
            }
            void qc.invalidateQueries({ queryKey: ['entities', typeKey] });
            // Approving in the drawer lands in exactly the same place as
            // approving from the row, and from the board (bd startsim-z384k).
            // This supersedes what `holdAfter: ['approve']` was buying: the
            // drawer held still so the control the approval unlocked did not
            // appear under the NEXT topic. It now takes you TO that control, so
            // the hold is still right and is deliberately left in place — a
            // reject or a needs-work still keeps its triage rhythm.
            if (row) approveNav(row);
          }}
          renderEditFields={({ record: r, type: t, back, saved }) => (
            <RecordEditFields
              type={t}
              record={r}
              // The drawer moves onto the SAVED record — its data and its
              // version — so a decision after an edit merges over the edit and
              // asserts the version it produced (@startsimpli/ui, bd
              // startsim-jkkn7.20). This replaced a remount key that existed
              // only because the drawer could not be told.
              onSaved={(rec) => {
                saved(rec);
                setSelected(rec);
              }}
              onCancel={back}
            />
          )}
          renderExtra={(r) => <TopicReviewExtra record={r} type={type} />}
          // A reader who cannot change this topic is not offered the State
          // select, Edit fields, the decisions or Add note (bd startsim-m7fdm.32).
          // Per record, so j/k onto a topic shared "Can view" hides them.
          canEdit={canEditRecord(selected, meQuery.data?.role)}
        />
      ) : (
        <EntityDetailDrawer
          type={type}
          record={selected}
          onClose={() => setSelected(null)}
          onSaved={() => {
            void qc.invalidateQueries({ queryKey: ['entities', typeKey] });
          }}
        />
      )}

      <BaseDialog open={addOpen} onOpenChange={setAddOpen} size="lg">
        <RecordForm
          key={activeKind ?? ''}
          type={type}
          // Opened from a per-kind list, the new record is of that kind
          // (bd startsim-hibhn).
          defaults={
            filterState[CONTENT_TYPE_ATTR] ? { [CONTENT_TYPE_ATTR]: filterState[CONTENT_TYPE_ATTR] } : undefined
          }
          onSuccess={() => setAddOpen(false)}
          onCancel={() => setAddOpen(false)}
        />
      </BaseDialog>
    </div>
  );
}

/**
 * The "you just did this" marker (bd startsim-azyag).
 *
 * Holding the row in place answers "where did it go"; this answers "which one
 * was it". Session-scoped, like the memory behind it — it marks what YOU just
 * did, not what the row's status is (the State column already says that).
 */
function JustActed({ acted, id }: { acted: ActedRow[]; id: EntityRecord['id'] }) {
  if (!actedOn(acted, id)) return null;
  return (
    <span className="whitespace-nowrap rounded-full bg-primary-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary-700">
      just updated
    </span>
  );
}
