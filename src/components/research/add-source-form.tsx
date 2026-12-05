'use client';

/**
 * Add source where sources belong to a project (startsim-iv18p): the same dialog
 * and button as before, with the project, and an answer about the address as soon
 * as it is typed. Saving reads the source straight away.
 */
import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ApiException } from '@startsimpli/api';
import { Button, Input, Label, notify } from '@startsimpli/ui';

import { AttributeField } from '@/components/attribute-field';
import { plural } from '@/components/research/page-head';
import { readData } from '@/lib/board';
import { createEntity, listEntities, updateEntity, type EntityRecord, type EntityTypeDef } from '@/lib/foundry-api';
import { getActiveProjectId, switcherModel } from '@/lib/project-scope';
import { ENTERED_ATTR, checkSource, collectSource, hostOf, plainAddress, type SourceCheck } from '@/lib/research/sources';
import { requestSuggestions } from '@/lib/research/suggest';
import { SCOPE_PATH_ATTR } from '@/lib/scope';

const EXTRA_FIELDS = ['tier', 'source_type', 'active'];
/** A server error's body can be a whole error page; the person gets a sentence. */
function messageOf(error: unknown) {
  if (error instanceof ApiException && (error.status ?? 0) >= 500) return 'The server had a problem. Try again in a moment.';
  return error instanceof Error ? error.message : 'Something went wrong.';
}

interface Props {
  type: EntityTypeDef;
  onSaved: () => void;
  onCancel: () => void;
}

export function AddSourceForm({ type, onSaved, onCancel }: Props) {
  const scopes = useQuery({ queryKey: ['entities', 'scope', 'all'], queryFn: () => listEntities('scope', 1, { page_size: '200' }) });
  const projects = scopes.data ? switcherModel(scopes.data.results).projects : [];
  const active = getActiveProjectId();
  // A client is not a project: with one selected (or "All"), ask.
  const fixed = projects.find((p) => p.path === active)?.path ?? null;

  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [chosen, setChosen] = useState('');
  const [values, setValues] = useState<Record<string, unknown>>({ active: true });
  const [missing, setMissing] = useState<{ name?: boolean; address?: boolean; project?: boolean }>({});
  const [check, setCheck] = useState<{ for: string; result: SourceCheck | null } | null>(null);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const latest = useRef('');

  async function look() {
    const typed = address.trim();
    if (!typed || check?.for === typed) return;
    latest.current = typed;
    setChecking(true);
    try {
      const result = await checkSource(typed);
      if (latest.current === typed) setCheck({ for: typed, result });
    } catch (error) {
      if (latest.current === typed) notify.error(`Could not check the address: ${messageOf(error)}`);
    } finally {
      if (latest.current === typed) setChecking(false);
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const project = fixed ?? chosen;
    const gaps = { name: !name.trim(), address: !address.trim(), project: !project };
    setMissing(gaps);
    if (gaps.name || gaps.address || gaps.project) return;

    const typed = address.trim();
    const extras = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== '' && v !== undefined));
    // The form's default tick is not a choice to switch a stored source back on.
    const { active: ticked, ...chosenExtras } = extras;
    setSaving(true);
    let id: number | string;
    let existing: EntityRecord | undefined;
    try {
      // Where the articles are read from is what makes two typed spellings one source.
      const looked = check?.for === typed ? check.result : await checkSource(typed).catch(() => null);
      const read = looked?.readable ? looked.address : '';
      const mine = await listEntities('source', 1, { 'attr.scope_path': project, page_size: '200' });
      // An address that has stopped answering resolves to nothing, so also match what was typed before.
      const entered = (s: EntityRecord) => String(readData(s.data, ENTERED_ATTR) ?? '').split(' ').filter(Boolean);
      const ours = mine.results.filter((s) => readData(s.data, SCOPE_PATH_ATTR) === project);
      const spelling = plainAddress(typed);
      existing =
        ours.find((s) => read && readData(s.data, 'feed_url') === read) ??
        ours.find((s) => [String(readData(s.data, 'feed_url') ?? ''), ...entered(s)].some((a) => plainAddress(a) === spelling));
      const keeps = type.attributes.some((a) => a.name === ENTERED_ATTR);
      const remembered = keeps
        ? { [ENTERED_ATTR]: [...new Set([...(existing ? entered(existing) : []), typed.replace(/\s+/g, '')])].join(' ') }
        : {};
      if (existing) {
        await updateEntity(existing.id, { name: name.trim(), data: { ...existing.data, ...chosenExtras, ...remembered } });
        id = existing.id;
      } else {
        const created = await createEntity({
          entityType: type.key,
          name: name.trim(),
          // No readable check yet: keep the whole address, so the read tries what was typed.
          data: { ...chosenExtras, ...remembered, active: ticked, [SCOPE_PATH_ATTR]: project, domain: hostOf(typed), feed_url: read || typed },
        });
        id = created.id;
      }
    } catch (error) {
      notify.error(`Could not add the source: ${messageOf(error)}`);
      setSaving(false);
      return;
    }
    const off = existing && String(readData(existing.data, 'active')) === 'false';
    const was = existing ? `That source was already there${off ? ', and it is off' : ''}.` : 'Source added.';
    const unread = (reason: string) =>
      notify.error(
        existing ? `${was.slice(0, -1)}, but it could not be read: ${reason}` : `Source saved, but it could not be read: ${reason}`,
      );
    // Asked after every read the tenant can do, also one that failed or found nothing new:
    // an earlier suggestion may have failed, and adding the source again is the retry.
    const suggest = () => void requestSuggestions(project)?.catch((error: unknown) => notify.error(messageOf(error)));
    try {
      // A source that is off is not read; what was already collected can still become topics.
      const collected = off ? null : await collectSource(id);
      if (off) {
        notify.success(was);
        suggest();
      } else if (!collected) notify.success(was);
      else {
        if (!collected.readable) unread(collected.reason);
        else notify.success(`${was} ${plural(collected.added, 'article')} collected.`);
        suggest();
      }
    } catch (error) {
      unread(messageOf(error));
      suggest();
    }
    setSaving(false);
    onSaved();
  }

  const answer = check?.for === address.trim() ? check.result : null;

  return (
    <form onSubmit={save} noValidate className="space-y-4">
      <h2 className="text-lg font-semibold text-gray-900">New source</h2>
      <div className="max-h-[60vh] space-y-4 overflow-y-auto pr-1">
        <div className="space-y-1.5">
          <Label htmlFor="source-name">Name<span className="ml-1 text-error-600">*</span></Label>
          <Input id="source-name" value={name} onChange={(e) => setName(e.target.value)} />
          {missing.name && !name.trim() ? <p className="text-xs text-error-600">Name is required.</p> : null}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="source-address">Address<span className="ml-1 text-error-600">*</span></Label>
          <Input
            id="source-address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            onBlur={() => void look()}
            placeholder="Site or feed address"
          />
          {missing.address && !address.trim() ? <p className="text-xs text-error-600">Address is required.</p> : null}
          <p aria-live="polite" className={`text-xs ${answer && !answer.readable ? 'text-error-600' : 'text-neutral-600'}`}>
            {checking
              ? 'Checking the address…'
              : answer
                ? answer.readable
                  ? `Readable. Latest: ${answer.sample?.title ?? ''}`
                  : `Not readable: ${answer.reason}`
                : ''}
          </p>
        </div>
        {fixed ? null : (
          <div className="space-y-1.5">
            <Label htmlFor="source-project">Project<span className="ml-1 text-error-600">*</span></Label>
            <select
              id="source-project"
              value={chosen}
              onChange={(e) => setChosen(e.target.value)}
              className="h-10 w-full rounded-md border border-border bg-white px-3 text-sm"
            >
              <option value="">Choose…</option>
              {projects.map((p) => (
                <option key={p.path} value={p.path}>
                  {p.clientName ? `${p.clientName} — ${p.label}` : p.label}
                </option>
              ))}
            </select>
            {missing.project && !chosen ? <p className="text-xs text-error-600">Choose a project.</p> : null}
          </div>
        )}
        {EXTRA_FIELDS.flatMap((field) => type.attributes.filter((a) => a.name === field)).map((a) => (
          <AttributeField key={a.name} attr={a} value={values[a.name]} onChange={(v) => setValues((prev) => ({ ...prev, [a.name]: v }))} />
        ))}
      </div>
      {scopes.isError ? <p className="text-xs text-error-600">Could not load your projects. Close this and try again.</p> : null}
      <div className="flex justify-end gap-2 border-t border-gray-100 pt-4">
        <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>Cancel</Button>
        <Button type="submit" disabled={saving || !scopes.data}>{saving ? 'Adding…' : 'Add source'}</Button>
      </div>
    </form>
  );
}
