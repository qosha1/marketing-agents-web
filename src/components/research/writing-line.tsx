'use client';

/** The line under a topic's heading while its draft is written, or when that failed. */
import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { latestRun, writingLine, WRITING_TEXT } from '@/lib/research/writing';

export const writingRunKey = (topicId: string) => ['research', 'writing-run', topicId];

/** `declared`: the tenant keeps run records. `waiting`: this page is waiting for the draft now. */
export function WritingLine({ topicId, declared, waiting }: { topicId: string; declared: boolean; waiting: boolean }) {
  const queryClient = useQueryClient();
  const run = useQuery({
    queryKey: writingRunKey(topicId),
    enabled: declared,
    queryFn: () => latestRun(topicId),
    refetchOnMount: 'always',
    refetchInterval: (q) => (writingLine(q.state.data)?.failed === false ? 3000 : false),
  });
  const line = writingLine(run.data);
  const busy = line?.failed === false;

  // A run that ends while the page is open has left a draft to list.
  const wasBusy = useRef(false);
  useEffect(() => {
    if (wasBusy.current && !busy) void queryClient.invalidateQueries({ queryKey: ['research', 'topic-content', topicId] });
    wasBusy.current = busy;
  }, [busy, queryClient, topicId]);

  // Silence changes no data, so nothing would redraw the line when a run goes quiet.
  const [, tick] = useState(0);
  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(() => tick((n) => n + 1), 3000);
    return () => clearInterval(timer);
  }, [busy]);

  // While waiting, a failure still held from an earlier attempt is not this one's.
  if (waiting) return <p className="text-sm text-neutral-500">{WRITING_TEXT}</p>;
  if (!line) return null;
  return (
    <p aria-live="polite" className={`text-sm ${line.failed ? 'text-error-600' : 'text-neutral-500'}`}>
      {line.text}
    </p>
  );
}
