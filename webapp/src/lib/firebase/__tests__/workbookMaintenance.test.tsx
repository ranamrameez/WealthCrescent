import { act, renderHook, cleanup } from '@testing-library/react';
import { create } from 'zustand';
import { afterEach, expect, it, vi } from 'vitest';
import type { User } from 'firebase/auth';
const mock = vi.hoisted(() => ({ authUid: 'owner' as string | undefined, set: vi.fn(), transaction: vi.fn(), listener: undefined as undefined | ((snapshot: { val: () => unknown }) => void), listeners: new Map<string, (snapshot: { val: () => unknown }) => void>() }));
vi.mock('firebase/database', () => ({ ref: (_db: unknown, path: string) => path, set: mock.set, runTransaction: mock.transaction,
  onValue: (path: string, listener: typeof mock.listener) => { mock.listener = listener; if (listener) mock.listeners.set(path, listener); return () => { mock.listeners.delete(path); }; } }));
vi.mock('../client', () => ({ db: {}, firebaseReady: true, auth: { get currentUser() { return mock.authUid ? { uid: mock.authUid } : null; } } }));
import { commitReviewedCloudWorkbook, useWorkbookCloudSync } from '../useWorkbookCloudSync';
import { beginWorkbookMaintenance } from '../workbookMaintenance';
afterEach(() => { cleanup(); vi.useRealTimers(); vi.clearAllMocks(); mock.authUid = 'owner'; });

it('clears stale device data and syncs new edits against a confirmed empty cloud baseline', async () => {
  vi.useFakeTimers();
  mock.transaction.mockImplementation(async (_ref, update) => {
    const payload = update(null);
    expect(payload).toMatchObject({ entries: ['new-edit'] });
    return { committed: true, snapshot: { val: () => payload } };
  });
  type Workbook = { entries: string[] };
  type State = { workbook: Workbook; setWorkbook: (workbook: Workbook, opts?: { skipPersist?: boolean }) => void };
  let capturedOptions: { skipPersist?: boolean } | undefined;
  const store = create<State>(set => ({
    workbook: { entries: ['stale-device-data'] },
    setWorkbook: (workbook, opts) => { capturedOptions = opts; set({ workbook }); },
  }));
  const { result } = renderHook(() => useWorkbookCloudSync('cash', store, { uid: 'new-owner' } as User, () => ({ entries: [] })));

  act(() => mock.listener?.({ val: () => null }));
  expect(store.getState().workbook).toEqual({ entries: [] });
  expect(capturedOptions).toEqual({ skipPersist: true });
  expect(result.current.cloudReady).toBe(true);
  expect(result.current.cloudEmpty).toBe(false);
  expect(result.current.workbookOwner).toBe('new-owner');

  act(() => store.getState().setWorkbook({ entries: ['new-edit'] }));
  await act(async () => { vi.advanceTimersByTime(1000); });
  expect(mock.transaction).toHaveBeenCalledTimes(1);
  expect(store.getState().workbook).toEqual({ entries: ['new-edit'] });
});


it('applies cloud snapshots without persisting them back to legacy device storage', () => {
  type Workbook = { entries: string[] };
  type State = { workbook: Workbook; setWorkbook: (workbook: Workbook, opts?: { skipPersist?: boolean }) => void };
  let capturedOptions: { skipPersist?: boolean } | undefined;
  const store = create<State>(set => ({
    workbook: { entries: ['legacy-device-data'] },
    setWorkbook: (workbook, opts) => { capturedOptions = opts; set({ workbook }); },
  }));
  renderHook(() => useWorkbookCloudSync('cash', store, { uid: 'owner' } as User, () => ({ entries: [] })));
  act(() => mock.listener?.({ val: () => ({ entries: ['cloud-data'] }) }));
  expect(store.getState().workbook).toEqual({ entries: ['cloud-data'] });
  expect(capturedOptions).toEqual({ skipPersist: true });
});


it('requires a fresh cloud snapshot after the authenticated UID changes', () => {
  type Workbook = { entries: string[] };
  type State = { workbook: Workbook; setWorkbook: (workbook: Workbook, opts?: { skipPersist?: boolean }) => void };
  const store = create<State>(set => ({
    workbook: { entries: [] },
    setWorkbook: workbook => set({ workbook }),
  }));
  const { result, rerender } = renderHook(
    ({ uid }: { uid: string }) => useWorkbookCloudSync('cash', store, { uid } as User, () => ({ entries: [] })),
    { initialProps: { uid: 'first-owner' } },
  );

  expect(result.current.cloudReady).toBe(false);
  act(() => mock.listener?.({ val: () => null }));
  expect(result.current.cloudReady).toBe(true);
  expect(result.current.cloudEmpty).toBe(false);
  expect(result.current.workbookOwner).toBe('first-owner');

  rerender({ uid: 'second-owner' });
  expect(result.current.cloudReady).toBe(false);
  expect(result.current.cloudEmpty).toBe(false);
  act(() => mock.listener?.({ val: () => null }));
  expect(result.current.cloudReady).toBe(true);
  expect(result.current.workbookOwner).toBe('second-owner');
});

it('invalidates pre-reset queued writes and resumes normal writes after maintenance', async () => {
  vi.useFakeTimers();
  mock.transaction.mockImplementation(async (_ref, update) => {
    expect(update({ entries: [] })).toMatchObject({ entries: ['new-entry'] });
    return { committed: true };
  });
  const store = create<{ workbook: { entries: string[] }; setWorkbook: (wb: { entries: string[] }) => void }>(set => ({ workbook: { entries: [] }, setWorkbook: workbook => set({ workbook }) }));
  renderHook(() => useWorkbookCloudSync('cash', store, { uid: 'owner' } as User, () => ({ entries: [] })));
  act(() => mock.listener?.({ val: () => ({ entries: ['original'] }) }));
  act(() => store.getState().setWorkbook({ entries: ['queued-old-data'] }));
  const finish = beginWorkbookMaintenance();
  act(() => store.getState().setWorkbook({ entries: [] }));
  act(() => finish({ cash: { entries: [] } }, true));
  await act(async () => { vi.advanceTimersByTime(1000); });
  expect(mock.transaction).not.toHaveBeenCalled();
  act(() => store.getState().setWorkbook({ entries: ['new-entry'] }));
  await act(async () => { vi.advanceTimersByTime(1000); });
  expect(mock.transaction).toHaveBeenCalledTimes(1);
});


it('initializes a new cloud path from an empty baseline without migrating device data', async () => {
  vi.useFakeTimers();
  mock.transaction.mockImplementation(async (_ref, update) => {
    const payload = update(null);
    expect(payload).toMatchObject({ entries: ['new-account-entry'] });
    return { committed: true, snapshot: { val: () => payload } };
  });
  const store = create<{ workbook: { entries: string[] }; setWorkbook: (wb: { entries: string[] }) => void }>(set => ({
    workbook: { entries: ['legacy-device-data'] },
    setWorkbook: workbook => set({ workbook }),
  }));
  const { result } = renderHook(() => useWorkbookCloudSync('cash', store, { uid: 'owner' } as User, () => ({ entries: [] })));

  act(() => mock.listener?.({ val: () => null }));
  expect(store.getState().workbook.entries).toEqual([]);
  expect(result.current.cloudReady).toBe(true);
  expect(result.current.cloudEmpty).toBe(false);
  act(() => store.getState().setWorkbook({ entries: ['new-account-entry'] }));
  await act(async () => { vi.advanceTimersByTime(1000); });

  expect(mock.transaction).toHaveBeenCalledWith('users/owner/cash', expect.any(Function), { applyLocally: false });
  expect(mock.set).not.toHaveBeenCalled();
});

it('keeps a new-account edit when another client initializes the cloud path first', async () => {
  vi.useFakeTimers();
  mock.transaction.mockImplementation(async (_ref, update) => {
    expect(update(null)).toMatchObject({ entries: ['new-account-entry'] });
    expect(update({ entries: ['remote'] })).toBeUndefined();
    return { committed: false };
  });
  const store = create<{ workbook: { entries: string[] }; setWorkbook: (wb: { entries: string[] }) => void }>(set => ({
    workbook: { entries: ['legacy-device-data'] },
    setWorkbook: workbook => set({ workbook }),
  }));
  const { result } = renderHook(() => useWorkbookCloudSync('cash', store, { uid: 'owner' } as User, () => ({ entries: [] })));

  act(() => mock.listener?.({ val: () => null }));
  expect(store.getState().workbook.entries).toEqual([]);
  act(() => store.getState().setWorkbook({ entries: ['new-account-entry'] }));
  await act(async () => { vi.advanceTimersByTime(1000); });

  expect(mock.transaction).toHaveBeenCalledTimes(1);
  expect(result.current.status).toContain('Cloud conflict');
  expect(store.getState().workbook.entries).toEqual(['new-account-entry']);
});

it('exposes a workbook owner only after applying that account’s remote data', () => {
  const store = create<{ workbook: { entries: string[] }; setWorkbook: (wb: { entries: string[] }) => void }>(set => ({
    workbook: { entries: ['cached'] }, setWorkbook: workbook => set({ workbook }),
  }));
  const { result, rerender } = renderHook(
    ({ uid }) => useWorkbookCloudSync('cash', store, { uid } as User, () => ({ entries: [] })),
    { initialProps: { uid: 'owner' } },
  );
  expect(result.current.workbookOwner).toBeUndefined();
  act(() => mock.listener?.({ val: () => ({ entries: ['verified'] }) }));
  expect(result.current.workbookOwner).toBe('owner');
  rerender({ uid: 'next-user' });
  expect(result.current.workbookOwner).toBeUndefined();
  act(() => mock.listener?.({ val: () => null }));
  expect(result.current.workbookOwner).toBe('next-user');
});

it('invalidates a pending cloud write when the signed-in account changes', async () => {
  vi.useFakeTimers();
  let retry: ((current: unknown) => unknown) | undefined;
  let finish: ((result: { committed: boolean; snapshot?: { val: () => unknown } }) => void) | undefined;
  mock.transaction.mockImplementation((_ref, update) => {
    retry = update;
    return new Promise(resolve => { finish = resolve; });
  });
  const store = create<{ workbook: { entries: string[] }; setWorkbook: (wb: { entries: string[] }) => void }>(set => ({
    workbook: { entries: ['legacy-device-data'] },
    setWorkbook: workbook => set({ workbook }),
  }));
  const { result, rerender } = renderHook(
    ({ uid }: { uid: string }) => useWorkbookCloudSync('cash', store, { uid } as User, () => ({ entries: [] })),
    { initialProps: { uid: 'first-owner' } },
  );

  act(() => mock.listener?.({ val: () => null }));
  expect(store.getState().workbook.entries).toEqual([]);
  act(() => store.getState().setWorkbook({ entries: ['first-owner-edit'] }));
  await act(async () => { vi.advanceTimersByTime(1000); });
  expect(retry?.(null)).toMatchObject({ entries: ['first-owner-edit'] });

  rerender({ uid: 'second-owner' });
  expect(result.current.cloudReady).toBe(false);
  expect(retry?.(null)).toBeUndefined();
  await act(async () => {
    finish?.({ committed: false, snapshot: { val: () => null } });
    await Promise.resolve();
  });

  act(() => mock.listener?.({ val: () => null }));
  expect(result.current.cloudReady).toBe(true);
  expect(result.current.workbookOwner).toBe('second-owner');
  expect(store.getState().workbook.entries).toEqual([]);
});

it('aborts a routine write on an RTDB retry with competing edits and retains the local draft', async () => {
  vi.useFakeTimers();
  const baseline = { entries: ['original'], settings: { b: 2, a: 1 } };
  const remote = { ...baseline, entries: ['server edit'] };
  mock.transaction.mockImplementation(async (_ref, update) => {
    expect(update({ settings: { a: 1, b: 2 }, entries: ['original'] })).toMatchObject({ entries: ['local edit'] });
    expect(update(remote)).toBeUndefined();
    mock.listener?.({ val: () => remote });
    return { committed: false };
  });
  const store = create<{ workbook: { entries: string[] }; setWorkbook: (wb: { entries: string[] }) => void }>(set => ({ workbook: { entries: [] }, setWorkbook: workbook => set({ workbook }) }));
  const { result } = renderHook(() => useWorkbookCloudSync('cash', store, { uid: 'owner' } as User, () => ({ entries: [] })));
  act(() => mock.listener?.({ val: () => baseline }));
  act(() => store.getState().setWorkbook({ entries: ['local edit'] }));
  await act(async () => { vi.advanceTimersByTime(1000); });
  expect(result.current.status).toContain('Cloud conflict');
  expect(store.getState().workbook.entries).toEqual(['local edit']);
  act(() => store.getState().setWorkbook({ entries: ['continued local edit'] }));
  await act(async () => { vi.advanceTimersByTime(1000); });
  expect(mock.transaction).toHaveBeenCalledTimes(1);
  expect(mock.set).not.toHaveBeenCalled();
});

it('serializes routine writes and uses the first committed snapshot for a queued edit', async () => {
  vi.useFakeTimers();
  let complete!: () => void;
  let saved: unknown;
  mock.transaction.mockImplementationOnce((_ref, update) => {
    saved = update({ entries: ['original'] });
    return new Promise(resolve => {
      complete = () => {
        resolve({ committed: true, snapshot: { val: () => saved } });
      };
    });
  }).mockImplementationOnce(async (_ref, update) => {
    expect(update(saved)).toMatchObject({ entries: ['second edit'] });
    return { committed: true };
  });
  const store = create<{ workbook: { entries: string[] }; setWorkbook: (wb: { entries: string[] }) => void }>(set => ({ workbook: { entries: [] }, setWorkbook: workbook => set({ workbook }) }));
  renderHook(() => useWorkbookCloudSync('cash', store, { uid: 'owner' } as User, () => ({ entries: [] })));
  act(() => mock.listener?.({ val: () => ({ entries: ['original'] }) }));
  act(() => store.getState().setWorkbook({ entries: ['first edit'] }));
  await act(async () => { vi.advanceTimersByTime(1000); });
  act(() => store.getState().setWorkbook({ entries: ['second edit'] }));
  await act(async () => { vi.advanceTimersByTime(1000); });
  expect(mock.transaction).toHaveBeenCalledTimes(1);
  await act(async () => complete());
  expect(store.getState().workbook.entries).toEqual(['second edit']);
  await act(async () => { vi.advanceTimersByTime(1000); });
  expect(mock.transaction).toHaveBeenCalledTimes(2);
  expect(store.getState().workbook.entries).toEqual(['second edit']);
});


it('keeps another module’s unsynced draft and queued save during a partial restore', async () => {
  vi.useFakeTimers();
  const makeStore = () => create<{ workbook: { entries: string[] }; setWorkbook: (wb: { entries: string[] }) => void }>(set => ({ workbook: { entries: [] }, setWorkbook: workbook => set({ workbook }) }));
  const qse = makeStore(), bank = makeStore();
  renderHook(() => useWorkbookCloudSync('workbook', qse, { uid: 'owner' } as User, () => ({ entries: [] })));
  renderHook(() => useWorkbookCloudSync('bank', bank, { uid: 'owner' } as User, () => ({ entries: [] })));
  act(() => {
    mock.listeners.get('users/owner/workbook')?.({ val: () => ({ entries: ['old QSE'] }) });
    mock.listeners.get('users/owner/bank')?.({ val: () => ({ entries: ['old Bank'] }) });
    qse.getState().setWorkbook({ entries: ['queued QSE'] });
    bank.getState().setWorkbook({ entries: ['unsynced Bank'] });
  });
  mock.transaction.mockImplementation(async (path, update) => {
    expect(path).toBe('users/owner/bank');
    const next = update({ entries: ['old Bank'] });
    expect(next).toMatchObject({ entries: ['unsynced Bank'] });
    return { committed: true, snapshot: { val: () => next } };
  });
  let finish!: (snapshots?: Record<string, unknown>, discardLocalChanges?: boolean) => void;
  act(() => { finish = beginWorkbookMaintenance(['workbook']); });
  act(() => mock.listeners.get('users/owner/workbook')?.({ val: () => ({ entries: ['restored QSE'] }) }));
  act(() => finish({ workbook: { entries: ['restored QSE'] } }));
  await act(async () => { vi.advanceTimersByTime(1000); });
  expect(mock.transaction).toHaveBeenCalledOnce();
  expect(qse.getState().workbook.entries).toEqual(['restored QSE']);
  expect(bank.getState().workbook.entries).toEqual(['unsynced Bank']);
});

it('applies a restored snapshot received while an invalidated old write is still finishing', async () => {
  vi.useFakeTimers();
  let retry!: (value: unknown) => unknown;
  let complete!: (result: { committed: boolean }) => void;
  mock.transaction.mockImplementation((_path, update) => {
    retry = update;
    return new Promise(resolve => { complete = resolve; });
  });
  const store = create<{ workbook: { entries: string[] }; setWorkbook: (wb: { entries: string[] }) => void }>(set => ({ workbook: { entries: [] }, setWorkbook: workbook => set({ workbook }) }));
  renderHook(() => useWorkbookCloudSync('cash', store, { uid: 'owner' } as User, () => ({ entries: [] })));
  act(() => mock.listener?.({ val: () => ({ entries: ['original'] }) }));
  act(() => store.getState().setWorkbook({ entries: ['old queued edit'] }));
  await act(async () => { vi.advanceTimersByTime(1000); });
  expect(retry({ entries: ['original'] })).toMatchObject({ entries: ['old queued edit'] });
  let finish!: (snapshots?: Record<string, unknown>, discardLocalChanges?: boolean) => void;
  act(() => { finish = beginWorkbookMaintenance(['cash']); });
  expect(retry({ entries: ['original'] })).toBeUndefined();
  act(() => mock.listener?.({ val: () => ({ entries: ['restored'] }) }));
  act(() => finish({ cash: { entries: ['restored'] } }));
  await act(async () => { complete({ committed: false }); });
  expect(store.getState().workbook.entries).toEqual(['restored']);
  expect(mock.transaction).toHaveBeenCalledOnce();
});

it('retains and resumes a selected unsynced draft when restore fails without changing its server base', async () => {
  vi.useFakeTimers();
  const store = create<{ workbook: { entries: string[] }; setWorkbook: (wb: { entries: string[] }) => void }>(set => ({ workbook: { entries: [] }, setWorkbook: workbook => set({ workbook }) }));
  renderHook(() => useWorkbookCloudSync('cash', store, { uid: 'owner' } as User, () => ({ entries: [] })));
  act(() => mock.listener?.({ val: () => ({ entries: ['original'] }) }));
  act(() => store.getState().setWorkbook({ entries: ['unsynced draft'] }));
  let finish!: () => void;
  act(() => { finish = beginWorkbookMaintenance(['cash']); });
  act(() => finish());
  mock.transaction.mockImplementation(async (_path, update) => {
    const next = update({ entries: ['original'] });
    expect(next).toMatchObject({ entries: ['unsynced draft'] });
    return { committed: true, snapshot: { val: () => next } };
  });
  await act(async () => { vi.advanceTimersByTime(1000); });
  expect(store.getState().workbook.entries).toEqual(['unsynced draft']);
  expect(mock.transaction).toHaveBeenCalledOnce();
});

it('preserves edits entered during restore and exposes a conflict instead of uploading over the restored cloud data', async () => {
  vi.useFakeTimers();
  const store = create<{ workbook: { entries: string[] }; setWorkbook: (wb: { entries: string[] }) => void }>(set => ({ workbook: { entries: [] }, setWorkbook: workbook => set({ workbook }) }));
  const { result } = renderHook(() => useWorkbookCloudSync('cash', store, { uid: 'owner' } as User, () => ({ entries: [] })));
  act(() => mock.listener?.({ val: () => ({ entries: ['original'] }) }));
  let finish!: (snapshots?: Record<string, unknown>) => void;
  act(() => { finish = beginWorkbookMaintenance(['cash']); });
  act(() => store.getState().setWorkbook({ entries: ['new edit during restore'] }));
  act(() => mock.listener?.({ val: () => ({ entries: ['restored'] }) }));
  expect(store.getState().workbook.entries).toEqual(['new edit during restore']);
  act(() => finish({ cash: { entries: ['restored'] } }));
  await act(async () => { vi.advanceTimersByTime(1000); });
  expect(result.current.status).toContain('newer local edits kept');
  expect(store.getState().workbook.entries).toEqual(['new edit during restore']);
  expect(mock.transaction).not.toHaveBeenCalled();
});

it('commits a reviewed import through RTDB and advances the active sync baseline before applying it locally', async () => {
  mock.authUid = 'owner';
  const store = create<{ workbook: { entries: string[] }; setWorkbook: (workbook: { entries: string[] }, opts?: { skipPersist?: boolean }) => void }>(set => ({
    workbook: { entries: [] }, setWorkbook: (workbook) => set({ workbook }),
  }));
  renderHook(() => useWorkbookCloudSync('psx', store, { uid: 'owner' } as User, () => ({ entries: [] })));
  const baseline = { entries: ['cloud'] };
  act(() => mock.listener?.({ val: () => baseline }));
  const next = { entries: ['imported'] };
  mock.transaction.mockImplementation(async (path, update, options) => {
    expect(path).toBe('users/owner/psx');
    expect(options).toEqual({ applyLocally: false });
    const payload = update(baseline);
    expect(payload).toMatchObject({ entries: ['imported'], _updated: expect.any(String) });
    return { committed: true, snapshot: { val: () => payload } };
  });
  const applyLocal = vi.fn((workbook: unknown) => store.getState().setWorkbook(workbook as { entries: string[] }, { skipPersist: true }));
  await act(async () => {
    await commitReviewedCloudWorkbook('owner', 'psx', baseline, next, applyLocal);
  });
  expect(applyLocal).toHaveBeenCalledWith(next);
  expect(store.getState().workbook).toEqual(next);
  expect(mock.transaction).toHaveBeenCalledOnce();
});

it('rejects explicit device-to-cloud workbook uploads even when the cloud path is empty', async () => {
  const store = create<{ workbook: { entries: string[] }; setWorkbook: (wb: { entries: string[] }) => void }>(set => ({
    workbook: { entries: ['legacy-device-data'] },
    setWorkbook: workbook => set({ workbook }),
  }));
  const { result } = renderHook(() => useWorkbookCloudSync('cash', store, { uid: 'owner' } as User, () => ({ entries: [] })));
  act(() => mock.listener?.({ val: () => null }));

  expect(result.current.cloudEmpty).toBe(false);
  await expect(result.current.uploadLocalToCloud()).rejects.toThrow('Device-to-cloud upload is disabled');
  expect(mock.transaction).not.toHaveBeenCalled();
});
