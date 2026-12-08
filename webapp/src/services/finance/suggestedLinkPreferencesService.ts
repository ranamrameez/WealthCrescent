import { get, ref, update } from 'firebase/database';
import { getCurrentUser } from '../../lib/firebase/useAuthState';
import { db } from '../../lib/firebase/client';
import { clearSuggestedLinkPreferencesCache, readCachedSuggestedLinkPreferences, saveCachedSuggestedLinkPreferences } from './suggestedLinkPreferencesCache';
export { clearSuggestedLinkPreferencesCache } from './suggestedLinkPreferencesCache';

export interface SuggestedLinkPreferences { popup: boolean; rejected: string[] }
const defaults = (): SuggestedLinkPreferences => ({ popup: false, rejected: [] });
const normalize = (value: unknown): SuggestedLinkPreferences => ({
  popup: !!(value && typeof value === 'object' && (value as { popup?: unknown }).popup === true),
  rejected: value && typeof value === 'object' && Array.isArray((value as { rejected?: unknown }).rejected)
    ? [...new Set((value as { rejected: unknown[] }).rejected.filter((id): id is string => typeof id === 'string'))] : [],
});
const path = (owner: string) => 'users/' + owner + '/profile/suggestedLinkPreferences';

/** Synchronous view of the current account's in-memory preference while its cloud read is pending. */
export function readSuggestedLinkPreferences(owner?: string): SuggestedLinkPreferences {
  if (!owner || getCurrentUser()?.uid !== owner) return defaults();
  return readCachedSuggestedLinkPreferences(owner) ?? defaults();
}

export async function loadSuggestedLinkPreferences(owner: string): Promise<SuggestedLinkPreferences> {
  if (getCurrentUser()?.uid !== owner) throw new Error('Sign in to this account before loading review preferences.');
  if (!db) throw new Error('Cloud preferences are unavailable.');
  const snapshot = await get(ref(db, path(owner)));
  if (getCurrentUser()?.uid !== owner) throw new Error('The signed-in account changed while loading preferences.');
  const preferences = normalize(snapshot.val());
  saveCachedSuggestedLinkPreferences(owner, preferences);
  return preferences;
}

export async function saveSuggestedLinkPreferences(owner: string, preferences: SuggestedLinkPreferences): Promise<void> {
  if (getCurrentUser()?.uid !== owner) throw new Error('Sign in to this account before changing review preferences.');
  if (typeof preferences.popup !== 'boolean' || !Array.isArray(preferences.rejected) || preferences.rejected.some(id => typeof id !== 'string')) {
    throw new Error('Invalid review preferences.');
  }
  if (!db) throw new Error('Cloud preferences are unavailable.');
  const normalized = { popup: preferences.popup, rejected: [...new Set(preferences.rejected)] };
  await update(ref(db, 'users/' + owner + '/profile'), { suggestedLinkPreferences: normalized });
  if (getCurrentUser()?.uid !== owner) throw new Error('The account changed before preferences were confirmed.');
  saveCachedSuggestedLinkPreferences(owner, normalized);
}
