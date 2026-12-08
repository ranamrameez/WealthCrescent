import type { SuggestedLinkPreferences } from './suggestedLinkPreferencesService';

const cache = new Map<string, SuggestedLinkPreferences>();

export function readCachedSuggestedLinkPreferences(owner: string): SuggestedLinkPreferences | undefined {
  return cache.get(owner);
}

export function saveCachedSuggestedLinkPreferences(owner: string, value: SuggestedLinkPreferences): void {
  cache.set(owner, value);
}

/** Clear account-scoped in-memory preferences on first auth resolution and every UID transition. */
export function clearSuggestedLinkPreferencesCache(owner?: string): void {
  if (owner) cache.delete(owner);
  else cache.clear();
}
