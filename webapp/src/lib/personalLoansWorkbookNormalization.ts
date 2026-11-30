import { createEmptyPersonalLoansWorkbook } from '../store/defaultPersonalLoansWorkbook';
import type { PersonalLoanRepayment, PersonalLoansWorkbook } from '../types/personalLoansWorkbook';
import { toInstantMs } from './datetime';
import { backfillSeq } from './seq';

type StoredRepayment = Omit<PersonalLoanRepayment, 'id'> & { id?: string };
type PersonalLoansSnapshot = Partial<Omit<PersonalLoansWorkbook, 'repayments'>> & {
  repayments?: StoredRepayment[];
  _updated?: string;
};

/** Hydrates omitted Firebase collections and backfills legacy repayment identity and order. */
export function normalizePersonalLoansWorkbook(snapshot: PersonalLoansSnapshot | null): PersonalLoansWorkbook {
  const { _updated, ...stored } = snapshot ?? {};
  const defaults = createEmptyPersonalLoansWorkbook();
  const repayments: PersonalLoanRepayment[] = (stored.repayments ?? defaults.repayments)
    .map(repayment => ({ ...repayment, id: repayment.id || crypto.randomUUID() }));
  const chronological = [...repayments].sort(
    (a, b) => toInstantMs(a.date, a.time, a.timezone) - toInstantMs(b.date, b.time, b.timezone),
  );
  return {
    ...stored,
    settings: stored.settings ?? defaults.settings,
    loans: stored.loans ?? defaults.loans,
    repayments: backfillSeq(repayments, chronological),
    plans: stored.plans ?? defaults.plans,
  };
}
