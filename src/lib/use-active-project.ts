'use client';
import { useSyncExternalStore } from 'react';
import type { Query, QueryClient } from '@tanstack/react-query';

import { CHANGE_EVENT, getActiveProjectId, setActiveProjectId } from '@/lib/project-scope';

const followsProject = (q: Query) => q.queryKey[0] !== 'projects' && q.queryKey[0] !== 'schema-types';

/** Make `path` the active project (null for All): every list re-asks with the new scope. */
export function switchProject(queryClient: QueryClient, path: string | null): void {
  setActiveProjectId(path);
  // Cancel first: a first load still in flight would otherwise be reused, old scope and all.
  void queryClient.cancelQueries({ predicate: followsProject });
  void queryClient.invalidateQueries({ predicate: followsProject });
}

function subscribe(cb: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(CHANGE_EVENT, cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener(CHANGE_EVENT, cb);
    window.removeEventListener('storage', cb);
  };
}

/** The active project as React state; re-renders when the switcher changes it. */
export function useActiveProjectId(): string | null {
  return useSyncExternalStore(subscribe, getActiveProjectId, () => null);
}
