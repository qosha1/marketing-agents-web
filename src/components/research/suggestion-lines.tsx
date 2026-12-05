'use client';

/** The line under Research > Topics while topics are being suggested, or when that failed. */
import { useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { listEntities, listTypes } from '@/lib/foundry-api';
import { switcherModel } from '@/lib/project-scope';
import { RUN_TYPE, isRunning, runLines } from '@/lib/research/suggest';
import { useActiveProjectId } from '@/lib/use-active-project';

export function SuggestionLines() {
  const queryClient = useQueryClient();
  const active = useActiveProjectId();
  const types = useQuery({ queryKey: ['types'], queryFn: () => listTypes() });
  const declared = Boolean(types.data?.results.some((t) => t.key === RUN_TYPE));
  const runs = useQuery({
    queryKey: ['research', 'suggestion-runs'],
    enabled: declared,
    queryFn: () => listEntities(RUN_TYPE, 1, { page_size: '200' }),
    refetchInterval: (q) => (q.state.data?.results.some((r) => isRunning(r)) ? 3000 : false),
  });
  const scopes = useQuery({ queryKey: ['entities', 'scope', 'all'], enabled: declared, queryFn: () => listEntities('scope', 1, { page_size: '200' }) });

  // When a run ends, the topics it made are there to be read.
  const busy = Boolean(runs.data?.results.some((r) => isRunning(r)));
  const wasBusy = useRef(false);
  useEffect(() => {
    if (wasBusy.current && !busy) void queryClient.invalidateQueries({ predicate: (q) => String(q.queryKey[1] ?? '').startsWith('topic') });
    wasBusy.current = busy;
  }, [busy, queryClient]);

  const projects = scopes.data ? switcherModel(scopes.data.results).projects : [];
  const lines = runLines(runs.data?.results ?? [], projects, active);
  if (!lines.length) return null;
  return (
    <div aria-live="polite" className="space-y-0.5">
      {lines.map((line) => (
        <p key={line.path} className={`text-[13px] ${line.failed ? 'text-error-600' : 'text-neutral-500'}`}>
          {line.text}
        </p>
      ))}
    </div>
  );
}
