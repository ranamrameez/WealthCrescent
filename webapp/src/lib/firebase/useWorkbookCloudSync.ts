import { fingerprint } from './workbookFingerprint';
import { workbookSyncEpochFor, workbookSyncPaused, subscribeWorkbookMaintenance } from './workbookMaintenance';
import type { User } from 'firebase/auth';
import { onValue, ref, runTransaction } from 'firebase/database';
import { useEffect, useRef, useState } from 'react';
import type { StoreApi, UseBoundStore } from 'zustand';
import { auth, db, firebaseReady } from './client';

const PUSH_DEBOUNCE_MS = 900;

const authCurrentUid = (uid: string) => auth?.currentUser?.uid === uid;

/** The only shape this hook actually touches — `workbook` and `setWorkbook`
 * — deliberately smaller than the full stock-exchange `WorkbookStoreState`
 * (which also has addTransaction/addTransfer/etc. this hook never calls).
 * Any store built from any factory (`createWorkbookStore`,
 * `createEntryStore`, ...) satisfies this structurally, so non-stock
 * modules (Cash, Personal Loans, ...) can reuse this same sync hook instead
 * of a second copy of the pull/push/safety logic. */
export interface MinimalWorkbookStore<TWorkbook> {
  workbook: TWorkbook;
  setWorkbook: (wb: TWorkbook, opts?: { skipPersist?: boolean }) => void;
}

/** Firebase Realtime Database's `set()` throws synchronously — before even
 * making the network call — if the value tree contains a literal
 * `undefined` anywhere (a `catch()` on the returned promise never sees it).
 * Several add-forms across modules write `field: x?.trim() || undefined`
 * for an empty optional field (e.g. a loan's `note`, an entry's
 * `category`) — perfectly fine for local state, but a real crash the
 * moment that record reaches this push path. Round-tripping through JSON
 * strips every `undefined` object property (and turns an `undefined` array
 * element into `null`, which Firebase does accept) without needing to hunt
 * down and fix every call site that can produce one. Found via a real user
 * report: Personal Loans data failed to sync because a loan saved without
 * a note carried `note: undefined`. */
export function stripUndefinedDeep<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

type ReviewedCommit = (expected: unknown, next: unknown, applyLocal?: (workbook: unknown) => void) => Promise<void>;
const reviewedCommitters = new Map<string, ReviewedCommit>();
const reviewedCommitKey = (uid: string, path: string) => uid + ':' + path;

/** Applies a reviewed import directly through the active workbook's RTDB transaction.
 * The active sync session refreshes its baseline before updating the in-memory store,
 * so the normal debounced writer cannot replay the same import or overwrite a newer revision. */
export function commitReviewedCloudWorkbook<T>(
  uid: string,
  cloudPathSuffix: string,
  expected: T,
  next: T,
  applyLocal?: (workbook: T) => void,
): Promise<void> {
  const commit = reviewedCommitters.get(reviewedCommitKey(uid, cloudPathSuffix));
  if (!commit) return Promise.reject(new Error('Cloud sync is not ready for this account. Wait for the workbook to finish loading and review the import again.'));
  return commit(expected, next, applyLocal as ((workbook: unknown) => void) | undefined);
}

/** Generic per-module Firebase sync, factored out so every module (QSE,
 * PSX, Cash, ...) shares one implementation instead of N copies of the
 * same pull/push/safety logic.
 *
 * SAFETY: this must never write to the cloud based on an *assumption* that
 * it's empty. An earlier version treated a null first snapshot as "no cloud
 * data yet" and auto-uploaded local (possibly empty/default) data over it —
 * that destroyed a real portfolio. Now: if the cloud looks empty, this only
 * reports that fact (`cloudEmpty`) and waits for the user to explicitly
 * confirm via `uploadLocalToCloud()`. Subsequent local edits compare the
 * last loaded or committed snapshot with the server before writing. */
export function useWorkbookCloudSync<TWorkbook>(
  cloudPathSuffix: string,
  useStore: UseBoundStore<StoreApi<MinimalWorkbookStore<TWorkbook>>>,
  user: User | null,
  createEmpty: () => TWorkbook,
) {
  const [status, setStatus] = useState('Not signed in');
  const [cloudEmpty, setCloudEmpty] = useState(false);
  const [workbookOwner, setWorkbookOwner] = useState<string>();
  const [resolvedUid, setResolvedUid] = useState<string>();
  const upload = useRef<{ uid: string; run: () => Promise<void> } | null>(null);

  useEffect(() => {
    setCloudEmpty(false);
    setWorkbookOwner(undefined);
    setResolvedUid(undefined);
    if (!firebaseReady || !db) {
      setStatus('Cloud sync unavailable — Firebase failed to load');
      return;
    }
    if (!user) {
      setStatus('Not signed in');
      return;
    }
    setStatus('Syncing…');
    const workbookRef = ref(db, `users/${user.uid}/${cloudPathSuffix}`);
    type Snapshot = (TWorkbook & { _updated?: string }) | null;
    let baseline: Snapshot | undefined;
    let latest: Snapshot | undefined;
    let remoteEvents = 0;
    let pending: { workbook: TWorkbook; epoch: number } | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let applying = false;
    let writing = false;
    let closed = false;
    let conflict = false;
    let maintenanceDraft: { baseline: Snapshot | undefined; dirty: boolean; editedDuring: boolean } | undefined;
    let sessionEpoch = workbookSyncEpochFor(cloudPathSuffix);

    const applyRemote = (remote: Snapshot) => {
      baseline = remote === null ? createEmpty() as Snapshot : remote;
      setResolvedUid(user.uid);
      setCloudEmpty(false);
      if (remote === null) {
        // The active UID has a confirmed empty cloud path. Clear any legacy
        // device workbook first, then use an empty in-memory baseline so the
        // next user edit initializes this UID's cloud path through the normal
        // transaction guard. Never upload the previous device snapshot.
        applying = true;
        try {
          useStore.getState().setWorkbook(createEmpty(), { skipPersist: true });
        } finally {
          applying = false;
        }
        setWorkbookOwner(user.uid);
        setStatus('Ready — new cloud workbook');
        return;
      }
      const { _updated, ...workbook } = remote;
      applying = true;
      try {
        useStore.getState().setWorkbook({ ...createEmpty(), ...workbook } as TWorkbook, { skipPersist: true });
      } finally {
        applying = false;
      }
      setWorkbookOwner(user.uid);
      setStatus(`Synced${_updated ? ' · ' + new Date(_updated).toLocaleString() : ''}`);
    };

    const refreshEpoch = () => {
      const epoch = workbookSyncEpochFor(cloudPathSuffix);
      if (sessionEpoch === epoch) return;
      sessionEpoch = epoch;
      pending = undefined;
      conflict = false;
      baseline = latest === null ? createEmpty() as Snapshot : latest;
    };

    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void flush(), PUSH_DEBOUNCE_MS);
    };


    const commitReviewed: ReviewedCommit = async (expectedWorkbook, nextWorkbook, applyLocal) => {
      refreshEpoch();
      if (closed || workbookSyncPaused(cloudPathSuffix) || writing || pending || conflict || baseline === undefined) {
        throw new Error('The workbook is busy or has unsaved changes. Wait for cloud sync, then review the import again.');
      }
      const expectedKey = fingerprint(expectedWorkbook);
      const stamp = new Date().toISOString();
      const active = () => !closed && authCurrentUid(user.uid) && workbookSyncEpochFor(cloudPathSuffix) === sessionEpoch && !workbookSyncPaused(cloudPathSuffix);
      const result = await runTransaction(workbookRef, (current: unknown) => {
        if (!active()) return undefined;
        const remote = current === null ? createEmpty() : (() => {
          if (!current || typeof current !== 'object' || Array.isArray(current)) return current;
          const { _updated: _updatedAt, ...value } = current as Record<string, unknown>;
          return value;
        })();
        if (fingerprint(remote) !== expectedKey) return undefined;
        return stripUndefinedDeep({ ...(nextWorkbook as Record<string, unknown>), _updated: stamp });
      }, { applyLocally: false });
      if (!active()) throw new Error('The active account or workbook changed during import.');
      if (!result.committed) {
        conflict = true;
        setStatus('Cloud conflict — the workbook changed after review. Reopen the import and compare the latest cloud data.');
        throw new Error('Cloud data changed after this import was reviewed. Reopen the review before applying it.');
      }
      const committed = (result.snapshot?.val() ?? { ...(nextWorkbook as object), _updated: stamp }) as Snapshot;
      baseline = committed;
      latest = committed;
      pending = undefined;
      conflict = false;
      setCloudEmpty(false);
      setWorkbookOwner(user.uid);
      setResolvedUid(user.uid);
      setStatus('Synced');
      const { _updated: _updatedAt, ...workbook } = committed as Snapshot & Record<string, unknown>;
      applying = true;
      try {
        if (applyLocal) applyLocal(workbook);
        else useStore.getState().setWorkbook({ ...createEmpty(), ...workbook } as TWorkbook, { skipPersist: true });
      } catch (error) {
        applying = false;
        applyRemote(committed);
        throw new Error('The cloud import was committed, but this tab could not refresh its view. Reload the account before continuing.', { cause: error });
      } finally {
        applying = false;
      }
    };
    const commitKey = reviewedCommitKey(user.uid, cloudPathSuffix);
    reviewedCommitters.set(commitKey, commitReviewed);
    const persist = async (draft: NonNullable<typeof pending>, expected: Snapshot) => {
      const expectedKey = fingerprint(expected);
      const eventsBeforeWrite = remoteEvents;
      const active = () => !closed && !workbookSyncPaused(cloudPathSuffix) && workbookSyncEpochFor(cloudPathSuffix) === draft.epoch;
      const payload = stripUndefinedDeep({ ...draft.workbook, _updated: new Date().toISOString() });
      writing = true;
      try {
        const result = await runTransaction(workbookRef, (current: unknown) =>
          active() && fingerprint(current === null ? createEmpty() : current) === expectedKey ? payload : undefined, { applyLocally: false });
        if (!active()) throw new Error('The active account or workbook changed during upload.');
        if (!result.committed) {
          conflict = true;
          setCloudEmpty(false);
          setStatus('Cloud conflict — local edits kept. Export local data before reloading.');
          throw new Error('Cloud data changed before the upload completed.');
        }
        const committed = (result.snapshot?.val() ?? payload) as Snapshot;
        baseline = committed;
        setCloudEmpty(false);
        setWorkbookOwner(user.uid);
        setStatus('Synced');
        // Firebase can deliver a newer server value before the transaction
        // promise resolves. A queued edit still belongs to the committed base.
        if (!pending && remoteEvents !== eventsBeforeWrite && latest !== undefined && fingerprint(latest) !== expectedKey &&
            fingerprint(latest) !== fingerprint(committed)) applyRemote(latest);
      } finally {
        writing = false;
        if (!closed && draft.epoch !== workbookSyncEpochFor(cloudPathSuffix) && !workbookSyncPaused(cloudPathSuffix) && !pending && !conflict && latest !== undefined) applyRemote(latest);
        if (!closed && pending && !conflict) schedule();
      }
    };

    async function flush() {
      refreshEpoch();
      if (closed || writing || conflict || workbookSyncPaused(cloudPathSuffix) || !pending || baseline === undefined) return;
      const draft = pending;
      pending = undefined;
      try {
        await persist(draft, baseline);
      } catch (error) {
        if (closed || draft.epoch !== workbookSyncEpochFor(cloudPathSuffix)) return;
        if (!conflict) {
          conflict = true;
          setCloudEmpty(false);
          setStatus('Cloud write failed — local edits kept. Export local data before reloading.');
        }
        console.warn(`Failed to push ${cloudPathSuffix} to cloud`, error);
      }
    }

    const unsubscribeRemote = onValue(workbookRef, snap => {
      if (closed) return;
      refreshEpoch();
      latest = snap.val() as Snapshot;
      remoteEvents++;
      if (!workbookSyncPaused(cloudPathSuffix) && !writing && !pending && !conflict) applyRemote(latest);
    }, err => {
      if (closed) return;
      console.warn(`Firebase ${cloudPathSuffix} listener error`, err);
      if (!conflict) setStatus('Sync error — check console');
    });

    const unsubscribeStore = useStore.subscribe((state, previous) => {
      if (applying || state.workbook === previous.workbook) return;
      if (workbookSyncPaused(cloudPathSuffix)) {
        if (maintenanceDraft) maintenanceDraft.editedDuring = true;
        else maintenanceDraft = { baseline, dirty: !!pending || writing || conflict, editedDuring: true };
        return;
      }
      refreshEpoch();
      // Do not turn a device-local draft into an implicit first upload.
      // A null/unknown cloud baseline requires explicit owner-reviewed upload.
      if (baseline === undefined || baseline === null || conflict) return;
      pending = { workbook: state.workbook, epoch: sessionEpoch };
      schedule();
    });

    const unsubscribeMaintenance = subscribeWorkbookMaintenance(event => {
      if (closed) return;
      if (event.phase === 'begin') {
        if (workbookSyncPaused(cloudPathSuffix)) maintenanceDraft = { baseline, dirty: !!pending || writing || conflict, editedDuring: false };
        return;
      }
      if (sessionEpoch === workbookSyncEpochFor(cloudPathSuffix)) return;
      const draft = maintenanceDraft;
      maintenanceDraft = undefined;
      refreshEpoch();
      const acknowledged = event.snapshots && Object.prototype.hasOwnProperty.call(event.snapshots, cloudPathSuffix);
      if (acknowledged) {
        latest = event.snapshots![cloudPathSuffix] as Snapshot;
        baseline = latest;
        if (draft?.editedDuring && !event.discardLocalChanges) {
          conflict = true;
          setStatus('Cloud restore saved — newer local edits kept. Export local data before reloading.');
        } else applyRemote(latest);
        return;
      }
      if (draft?.dirty || draft?.editedDuring) {
        if (fingerprint(latest) !== fingerprint(draft.baseline)) {
          conflict = true;
          setStatus('Cloud conflict — local edits kept. Export local data before reloading.');
        } else if (baseline !== undefined) {
          pending = { workbook: useStore.getState().workbook, epoch: sessionEpoch };
          schedule();
        }
      } else if (!writing && latest !== undefined) applyRemote(latest);
    });

    const initialize = async () => {
      if (closed) throw new Error('The active account changed. Reopen the upload.');
      if (workbookSyncPaused(cloudPathSuffix) || writing) throw new Error('A data operation is in progress.');
      refreshEpoch();
      if (baseline !== null || latest !== null || conflict) throw new Error('Cloud storage must be confirmed empty before upload.');
      clearTimeout(timer);
      pending = undefined;
      await persist({ workbook: useStore.getState().workbook, epoch: sessionEpoch }, createEmpty() as Snapshot);
    };
    upload.current = { uid: user.uid, run: initialize };

    return () => {
      closed = true;
      upload.current = null;
      clearTimeout(timer);
      unsubscribeStore();
      unsubscribeMaintenance();
      unsubscribeRemote();
      if (reviewedCommitters.get(commitKey) === commitReviewed) reviewedCommitters.delete(commitKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid, cloudPathSuffix, useStore]);

  const uploadLocalToCloud = async () => {
    if (!user || !upload.current) throw new Error('Not signed in');
    if (upload.current.uid !== user.uid) throw new Error('The active account changed. Reopen the upload.');
    await upload.current.run();
  };

  return { status, cloudEmpty, cloudReady: !user || resolvedUid === user.uid, uploadLocalToCloud, workbookOwner: user?.uid === workbookOwner ? workbookOwner : undefined };
}
