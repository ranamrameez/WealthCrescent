import { normalizeInvestmentWorkbook, type BaseWorkbook } from '../../lib/investmentWorkbookNormalization';
import { createEmptyFundsWorkbook, migrateLegacyFundsCashSettings } from '../../store/defaultFundsWorkbook';
import { createEmptyPSXWorkbook } from '../../store/defaultPsxWorkbook';
import { createEmptyWorkbook } from '../../store/defaultWorkbook';
import type { FundsWorkbook } from '../../types/fundsWorkbook';
import type { PSXWorkbook } from '../../types/psxWorkbook';
import type { Workbook } from '../../types/workbook';

type Snapshot<T> = (Partial<T> & { _updated?: string }) | null;

function hydrate<T extends BaseWorkbook<unknown>>(snapshot: Snapshot<T>, createEmpty: () => T): T {
  const defaults = createEmpty();
  if (!snapshot) return defaults;
  const { _updated, ...stored } = snapshot;
  // RTDB omits empty collections. The web cloud sync merges the same defaults before setWorkbook.
  return normalizeInvestmentWorkbook({ ...defaults, ...stored });
}

export function hydrateInvestmentWorkbooks(snapshots: {
  qse: Snapshot<Workbook>;
  psx: Snapshot<PSXWorkbook>;
  funds: Snapshot<FundsWorkbook>;
}) {
  return {
    qse: hydrate(snapshots.qse, createEmptyWorkbook),
    psx: hydrate(snapshots.psx, createEmptyPSXWorkbook),
    funds: migrateLegacyFundsCashSettings(hydrate(snapshots.funds, createEmptyFundsWorkbook)),
  };
}
