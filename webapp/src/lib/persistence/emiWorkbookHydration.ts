import { createEmptyEMIWorkbook } from '../../store/defaultEmiWorkbook';
import type { EMIRepayment, EMIWorkbook } from '../../types/emiWorkbook';

function ensureRepaymentIds(repayments: EMIRepayment[]): EMIRepayment[] {
  return repayments.map((r) => (r.id ? r : { ...r, id: crypto.randomUUID() }));
}

export function normalizeEmiWorkbook(wb: EMIWorkbook): EMIWorkbook {
  return { ...wb, repayments: ensureRepaymentIds(wb.repayments || []) };
}

/** Apply the workbook defaults and legacy repayment migration to a saved snapshot. */
export function hydrateEmiWorkbook(
  snapshot: (Partial<EMIWorkbook> & { _updated?: string }) | null,
): EMIWorkbook {
  const { _updated, ...workbook } = snapshot ?? {};
  return normalizeEmiWorkbook({ ...createEmptyEMIWorkbook(), ...workbook });
}
