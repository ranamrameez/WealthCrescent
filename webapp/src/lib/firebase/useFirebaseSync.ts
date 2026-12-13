import { useLiveQseSync } from './useLiveQseSync';
import { createEmptyWorkbook } from '../../store/defaultWorkbook';
import { useWorkbookStore } from '../../store/workbookStore';
import { useAuthState } from './useAuthState';
import { useWorkbookCloudSync } from './useWorkbookCloudSync';
import { QSE_WORKBOOK_CLOUD_PATH } from './workbookCloudPaths';

/** QSE's Firebase sync — composes the shared auth listener with the
 * generic per-exchange workbook sync (see useWorkbookCloudSync for the
 * safety guarantees around cloud writes). */
export function useFirebaseSync() {
  const { user, authResolved } = useAuthState();
  useLiveQseSync(user?.uid);
  const sync = useWorkbookCloudSync(QSE_WORKBOOK_CLOUD_PATH, useWorkbookStore, user, createEmptyWorkbook);
  return { user, authResolved, ...sync };
}
