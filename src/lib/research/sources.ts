/**
 * Checking and collecting a source (startsim-iv18p). Both are tenant routes; a
 * tenant that does not have them yet answers 404, which means "carry on without",
 * not "failed".
 */
import { ApiException } from '@startsimpli/api';

import { api } from '@/lib/api';

export interface SourceCheck {
  readable: boolean;
  reason: string;
  kind: string;
  /** Where the articles were actually read from. */
  address: string;
  sample: { title: string; url: string } | null;
}

export interface Collected {
  readable: boolean;
  reason: string;
  found: number;
  added: number;
}

async function unlessMissing<T>(call: Promise<T>): Promise<T | null> {
  try {
    return await call;
  } catch (error) {
    if (error instanceof ApiException && error.status === 404) return null;
    throw error;
  }
}

export const checkSource = (address: string) =>
  unlessMissing(api.client.post<SourceCheck>('api/v1/sources/check', { address }));

export const collectSource = (id: number | string) =>
  unlessMissing(api.client.post<Collected>(`api/v1/sources/${id}/collect`, {}));

/** The tenant's own reader addresses what it stores as `<project record id>|<url>`. */
export const isCollected = (externalId: string | null | undefined) => /^[0-9a-f-]{36}\|/.test(externalId ?? '');

/** The outlet's host for the Domain column, whatever was pasted. */
export function hostOf(address: string): string {
  const raw = address.trim();
  try {
    return new URL(raw.includes('://') ? raw : `https://${raw}`).hostname;
  } catch {
    return raw;
  }
}

/** Attribute naming every spelling a person has typed for this source, space separated. */
export const ENTERED_ATTR = 'entered_addresses';

/** One spelling per address: no scheme, `www.` or trailing slash; the host in lower case. */
export function plainAddress(address: string): string {
  const bare = address.trim().replace(/^[a-z]+:\/\//i, '').replace(/^www\./i, '').replace(/\/+$/, '');
  return bare.replace(/^[^/?#]+/, (host) => host.toLowerCase());
}
