import { createWorkbookStore } from './createWorkbookStore';
import { createEmptyWorkbook } from './defaultWorkbook';

export const QSE_WORKBOOK_STORAGE_KEY = 'WealthCrescent_qse_workbook_v1';
export const useWorkbookStore = createWorkbookStore(QSE_WORKBOOK_STORAGE_KEY, createEmptyWorkbook);
