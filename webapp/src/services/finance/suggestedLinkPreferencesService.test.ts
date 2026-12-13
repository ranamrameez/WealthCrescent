import { afterEach, expect, it, vi } from 'vitest';
const auth = vi.hoisted(() => ({ uid: 'fixture' as string | undefined }));
const cloud = vi.hoisted(() => ({ get: vi.fn(), update: vi.fn() }));
vi.mock('../../lib/firebase/useAuthState', () => ({ getCurrentUser: () => auth.uid ? { uid: auth.uid } : null }));
vi.mock('../../lib/firebase/client', () => ({ db: {} }));
vi.mock('firebase/database', () => ({
  get: cloud.get,
  update: cloud.update,
  ref: (_db: unknown, path: string) => path,
}));
import { clearSuggestedLinkPreferencesCache, loadSuggestedLinkPreferences, readSuggestedLinkPreferences, saveSuggestedLinkPreferences } from './suggestedLinkPreferencesService';

afterEach(() => {
  clearSuggestedLinkPreferencesCache();
  vi.restoreAllMocks();
  auth.uid = 'fixture';
  cloud.get.mockReset();
  cloud.update.mockReset();
});

it('loads and saves normalized preferences from the signed-in Firebase account', async () => {
  cloud.get.mockResolvedValue({ val: () => ({ popup: true, rejected: ['one', 'one', 'two'] }) });
  expect(readSuggestedLinkPreferences('fixture')).toEqual({ popup: false, rejected: [] });
  expect(await loadSuggestedLinkPreferences('fixture')).toEqual({ popup: true, rejected: ['one', 'two'] });
  await saveSuggestedLinkPreferences('fixture', { popup: false, rejected: ['three', 'three'] });
  expect(cloud.update).toHaveBeenCalledWith('users/fixture/profile', {
    suggestedLinkPreferences: { popup: false, rejected: ['three'] },
  });
  expect(readSuggestedLinkPreferences('fixture')).toEqual({ popup: false, rejected: ['three'] });
});

it('denies foreign-account access and hides cached preferences after sign-out', async () => {
  cloud.get.mockResolvedValue({ val: () => ({ popup: true, rejected: ['one'] }) });
  await loadSuggestedLinkPreferences('fixture');
  auth.uid = undefined;
  expect(readSuggestedLinkPreferences('fixture')).toEqual({ popup: false, rejected: [] });
  await expect(loadSuggestedLinkPreferences('fixture')).rejects.toThrow(/Sign in/);
  await expect(saveSuggestedLinkPreferences('fixture', { popup: false, rejected: [] })).rejects.toThrow(/Sign in/);
});

it('does not claim preferences were saved when the cloud write fails', async () => {
  cloud.update.mockRejectedValue(new Error('permission denied'));
  await expect(saveSuggestedLinkPreferences('fixture', { popup: true, rejected: ['one'] })).rejects.toThrow(/permission denied/);
  expect(readSuggestedLinkPreferences('fixture')).toEqual({ popup: false, rejected: [] });
});
