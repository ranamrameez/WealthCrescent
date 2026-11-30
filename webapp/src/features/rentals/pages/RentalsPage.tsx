import { mappedStatementDate, readStatementImportFile, STATEMENT_FILE_ACCEPT, STATEMENT_FILE_FORMATS, statementColumnLabel, suggestStatementColumn } from '../../../lib/statementImportFile';
import { useTablePagination } from '../../../hooks/useTablePagination';
import { RecordRow } from '../../../components/RecordRow';
import { TableCard } from '../../../components/TableCard';
import { useDateTableSort } from '../../../hooks/useDateTableSort';
import { DateValue } from '../../../components/DateValue';
import { ToggleChip } from '../../../components/ui/ToggleChip';
import { QuickEntitySwitch } from '../../../components/QuickEntitySwitch';
import { fulfillRentalPlan } from '../../../services/finance/rentalPlanPaymentService';
import { FinancePlanEditor } from '../../../components/FinancePlanEditor';
import { PlanEditorModal } from '../../../components/PlanEditorModal';
import { EntityEditorModal, EntityActions } from '../../../components/EntityEditorModal';
import { PageHeading } from '../../../components/PageHeading';
import { PageFilters } from '../../../components/PageFilters';
import { BackButton } from '../../../components/BackButton';
import type { User } from 'firebase/auth';
import { BalanceSummaryCards } from '../../../components/BalanceSummaryCards';
import { RentalPlanEditor } from './RentalPlanEditor';
import type { PlannedRentalEntry } from '../../../types/plannedRentals';
import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { EntityScopeMenu, selectedEntityValues } from '../../../components/EntityScopeMenu';
import { TransactionFilterMenu } from '../../../components/TransactionFilterMenu';
import { TopBarControls } from '../../../components/TopBarControls';
import { usePageTopBarRightSlot } from '../../../hooks/usePageTopBar';
import { useUrlTransactionFilters, type TransactionPageFilters } from '../../../hooks/useUrlTransactionFilters';
import { AppBar as Bar, AppDoughnut as Doughnut } from '../../../components/AppCharts';
import { Card, EntityCard, MoneyValue } from '../../../components/Card';
import { Notice } from '../../../components/Notice';
import { confirmDialog } from '../../../components/ConfirmDialog';
import { ArchiveIcon, CheckIcon, EditIcon, PlusIcon, RestoreIcon, SaveIcon, StarIcon, TransferIcon, TrashIcon } from '../../../components/icons';
import { StandardPageSections } from '../../../components/StandardPageSections';
import { toast } from '../../../components/Toast';
import { Field, Select, TextInput } from '../../../components/ui/Field';
import { PendingToggle } from '../../../components/ui/PendingToggle';
import { IconButton } from '../../../components/ui/IconButton';
import { TransactionEntryModal } from '../../../components/TransactionEntryModal';
import { RecordDetailModal } from '../../../components/RecordDetailModal';
import { CategorySelect } from '../../../components/CategorySelect';
import { FinanceEditModal } from '../../../components/FinanceEditModal';
import { TimeZoneFields } from '../../../components/ui/TimeZoneFields';
import { useEnabledCurrencies } from '../../../hooks/useEnabledCurrencies';
import { useLastCurrency } from '../../../hooks/useLastCurrency';
import { usePrimaryCurrency } from '../../../hooks/usePrimaryCurrency';
import { useSortableRows } from '../../../hooks/useSortableRows';
import { categoryName, RENT_CATEGORY_ID, UNCATEGORIZED_ID } from '../../../lib/categories';
import { useCategoryStore } from '../../../store/categoryStore';
import { netIncomeByProperty, propertyByCategory, propertyMonthlyRollup, propertyNetIncome } from '../../../lib/calc/rentalsModule';
import { generateLeaseRentPlans, nextPendingBalance, proposeRentCollection } from '../../../lib/calc/rentalPlanning';
import { toCSV } from '../../../lib/csv';
import { fmtMoney, formatDate } from '../../../lib/format';
import { RentalTransactionsBatchEditor } from '../../../components/LazyFinanceBatchEditors';
import { confirmAndDeleteLinkable, createLinkedTransfer, propagateLinkedEdit, resolveLinkedEdit } from '../../../lib/linkCascade';
import { getLastTransferSource, rememberTransferSource } from '../../../hooks/useLastTransferSource';
import { useBankWorkbookStore } from '../../../store/bankWorkbookStore';
import { useCashWorkbookStore } from '../../../store/cashWorkbookStore';
import type { LinkSideConfig } from '../../../types/interEntityTransfer';
import { dlBarV, dlDoughnut } from '../../../lib/chartLabels';
import { applyChartTheme } from '../../../lib/chartSetup';
import { cssVar, tickerColor } from '../../../lib/cssVar';
import { useEnsureSignedIn } from '../../../lib/firebase/useEnsureSignedIn';
import { firebaseReady } from '../../../lib/firebase/client';
import { useAppearanceStore } from '../../../store/appearanceStore';
import { createEmptyRentalsWorkbook } from '../../../store/defaultRentalsWorkbook';
import { useRentalsWorkbookStore } from '../../../store/rentalsWorkbookStore';
import { useInterEntityTransfersStore } from '../../../store/interEntityTransfersStore';
import { linkTargetPath, useLinkSideLabel } from '../../transfers/pages/TransferLinksPage';
import { usePlannedRentalsWorkbookStore } from '../../../store/plannedRentalsWorkbookStore';
import type { Property, RentalEntry } from '../../../types/rentalsWorkbook';
import { ChartCard } from '../../qse/components/ChartCard';
import { gridAutoStyle } from '../../../lib/gridStyle';
const uid = () => crypto.randomUUID();

export function RentalAccountSummary({ properties, entries, visible, filters, plansOverride }: { properties: Property[]; entries: RentalEntry[]; visible: RentalEntry[]; filters: TransactionPageFilters; plansOverride?: PlannedRentalEntry[] }) {
  const plans = usePlannedRentalsWorkbookStore(state => state.workbook.entries);
  return <div className="stack-lg">{[...new Set(properties.map(p => p.currencyCode))].sort().map(currency => {
    const ids = new Set(properties.filter(p => p.currencyCode === currency).map(p => p.id));
    const signed = (entry: RentalEntry) => entry.isDeposit ? entry.amount : -entry.amount;
    const history = entries.filter(entry => ids.has(entry.propertyId) && !entry.isPending);
    const rows = visible.filter(entry => ids.has(entry.propertyId));
    const total = (pending: boolean, deposit: boolean) => rows.filter(entry => !!entry.isPending === pending && entry.isDeposit === deposit).reduce((sum, entry) => sum + signed(entry), 0);
    const upcoming = (plansOverride ?? plans).filter(plan => ids.has(plan.propertyId) && !plan.executed && (!filters.fromDate || plan.date >= filters.fromDate) && (!filters.toDate || plan.date <= filters.toDate))
      .filter(plan => filters.category === 'all' || plan.category === filters.category)
      .filter(plan => filters.direction === 'all' || (filters.direction === 'in' ? plan.type === 'RENT_INCOME' : plan.type === 'EXPENSE'))
      .filter(() => filters.source !== 'statement-import');
    return <div key={currency}><h3>{currency}</h3><BalanceSummaryCards kind="rentals" currency={currency} summary={{
      start: history.filter(entry => filters.fromDate && entry.date < filters.fromDate).reduce((sum, entry) => sum + signed(entry), 0),
      current: history.filter(entry => !filters.toDate || entry.date <= filters.toDate).reduce((sum, entry) => sum + signed(entry), 0),
      inflow: total(false, true), outflow: total(false, false), pendingInflow: total(true, true), pendingOutflow: total(true, false),
      plannedInflow: upcoming.filter(plan => plan.type === 'RENT_INCOME').reduce((sum, plan) => sum + plan.amount, 0),
      plannedOutflow: -upcoming.filter(plan => plan.type === 'EXPENSE').reduce((sum, plan) => sum + plan.amount, 0),
    }} /></div>;
  })}</div>;
}

export function filterRentalEntries(entries: RentalEntry[], filters: TransactionPageFilters, categories: ReturnType<typeof useCategoryStore.getState>['workbook']['categories']) {
  return entries.filter((entry) => {
    if (filters.fromDate && entry.date < filters.fromDate) return false;
    if (filters.toDate && entry.date > filters.toDate) return false;
    if (filters.direction === 'in' && !entry.isDeposit) return false;
    if (filters.direction === 'out' && entry.isDeposit) return false;
    if (filters.category !== 'all' && categoryName(entry.categoryID, categories) !== filters.category) return false;
    if (filters.source !== 'all' && (entry.source ?? 'manual') !== filters.source) return false;
    return true;
  });
}

function emptyProperty(defaultCurrency: string): Property {
  return { id: '', name: '', currencyCode: defaultCurrency, purchasePrice: undefined };
}

/* ============================== Properties ============================== */

/** Floating "add a property" button (user feedback 2026-08-27: adding an
 * entity isn't a routine task, use FABs — same pattern already established
 * for EMI/Banking/Cash/Bank Planning, README Done items 166/170).
 *
 * User-reported (2026-08-28, real audit after "you're ignoring what's
 * asked for"): the Transfers FAB shipped on Bank's and EMI's LANDING pages
 * (both actions in one panel) but Rentals/Personal Loans/Funds only ever
 * got it on a specific record's own detail view — their landing page was
 * still "Add [entity]" alone, contradicting the original ask ("add it to
 * our FAB panel in the WHOLE app," a single button reachable everywhere).
 * Fixed by matching Bank's/EMI's own landing-FAB shape exactly: Transfers
 * with no `ref` pre-filled — `SideFields` inside the modal still lets the
 * user pick which property from its own dropdown, same "still choosable"
 * design the modal was always built for. */
function AddPropertyFab() {
  const [open, setOpen] = useState<'property' | 'transfer' | null>(null);
  return (
    <>
      <EntityActions
        actions={[
          { label: 'Add a property', icon: <PlusIcon />, onClick: () => setOpen('property') },
          { label: 'Transfers', icon: <TransferIcon />, onClick: () => setOpen('transfer') },
        ]}
      />
      {open === 'property' && (
        <EntityEditorModal title="Add a property" onClose={() => setOpen(null)}>
          <AddPropertyForm onSaved={() => setOpen(null)} />
        </EntityEditorModal>
      )}
      {open === 'transfer' && <TransactionEntryModal defaultFinance={{ module: 'rentals' }} onClose={() => setOpen(null)} />}
    </>
  );
}

/** `initialCurrency`/`onSaved(id)` — see `AddAccountForm`'s own comment
 * (`features/bank/pages/BankPage.tsx`) for why: the shared "+" quick-add in
 * `SideFields` reuses this exact form from `TransactionEntryModal`. */
export function AddPropertyForm({ onSaved, initialCurrency }: { onSaved?: (id: string) => void; initialCurrency?: string } = {}) {
  const addProperty = useRentalsWorkbookStore((s) => s.addProperty);
  const primaryCurrency = usePrimaryCurrency();
  const [lastCurrency, setLastCurrency] = useLastCurrency('rentals', primaryCurrency ?? 'USD');
  const ensureSignedIn = useEnsureSignedIn();
  const [p, setP] = useState(() => emptyProperty(initialCurrency ?? lastCurrency));

  const submit = async () => {
    if (!p.name.trim()) return toast('Enter a property name.');
    if (!(await ensureSignedIn('Sign in to save rental properties.'))) return;
    const id = uid();
    addProperty({ ...p, id, name: p.name.trim() });
    toast(`Property "${p.name.trim()}" added.`);
    setP(emptyProperty(p.currencyCode));
    onSaved?.(id);
  };

  return (
    <div>
      <PropertyFormFields property={p} onChange={next => { setP(next); setLastCurrency(next.currencyCode); }} />
      <button className="btn mt-12" onClick={submit}>
        <PlusIcon />Add property
      </button>
    </div>
  );
}

// Converted from a sortable table to an EntityCard grid (2026-09-09) —
// continues README Pending item 114's rollout (Bank/Banks, Funds/Brokers,
// Personal Loans, EMI already converted). Per UI rule 1/3: entity items
// belong on cards in a wrap-flex grid, not a table with its own per-column
// reorder controls — dropped this list's own `useSortableRows` usage in
// favor of favorite-first ordering (the file's OTHER table, the entries
// ledger, still uses `useSortableRows`, so the import stays). The old
// inline table-row edit (Name/Currency/Purchase price) is gone — those
// fields moved into `PropertyDetailModal`'s own "Property details" section,
// so the click-to-open-detail flow now shows/edits every attribute in one
// place, matching the "Often" tier convention every other converted list
// follows. Archive/Restore/Delete stay in this list's own card actions
// (not the modal) since `Modal` has no header-action slot — same reasoning
// already documented for this module in README Done item 223.
function PropertiesList({ selectedIds }: { selectedIds?: string[] } = {}) {
  const allProperties = useRentalsWorkbookStore((s) => s.workbook.settings.properties);
  const entries = useRentalsWorkbookStore((s) => s.workbook.entries);
  const updateProperty = useRentalsWorkbookStore((s) => s.updateProperty);
  const deleteProperty = useRentalsWorkbookStore((s) => s.deleteProperty);
  const ensureSignedIn = useEnsureSignedIn();
  const [detailProperty, setDetailProperty] = useState<Property | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const archivedCount = useMemo(() => allProperties.filter((p) => p.isActive === false).length, [allProperties]);
  const properties = useMemo(() => (showArchived ? allProperties : allProperties.filter((p) => p.isActive !== false)).filter((p) => !selectedIds || selectedIds.includes(p.id)), [allProperties, showArchived, selectedIds]);
  // Pending item 115(c): Sr# = the property's own stable position in the
  // underlying (unfiltered) array, creation order — same convention as
  // Bank/Personal Loans/EMI/Funds.
  const navigate = useNavigate();
  const srNumOf = useMemo(() => new Map(allProperties.map((p, i) => [p.id, i + 1])), [allProperties]);

  // User-requested (2026-09-03): "add isActive flag to all modules where
  // applicable" — same archive/restore pattern as `BankAccount.isActive`.
  const toggleArchived = async (p: Property) => {
    if (!(await ensureSignedIn(p.isActive === false ? 'Sign in to reopen this property.' : 'Sign in to close this property.'))) return;
    updateProperty(p.id, { isActive: p.isActive === false ? true : false });
    toast(p.isActive === false ? 'Property reopened.' : 'Property closed.');
  };

  const toggleFavorite = async (p: Property) => {
    if (!(await ensureSignedIn(p.isFavorite ? 'Sign in to unfavorite this property.' : 'Sign in to favorite this property.'))) return;
    updateProperty(p.id, { isFavorite: !p.isFavorite });
  };

  const sorted = useMemo(
    () => [...properties].sort((a, b) => Number(!!b.isFavorite) - Number(!!a.isFavorite)),
    [properties],
  );

  return (
    <div>
      {archivedCount > 0 && (
        <button className="btn secondary small mb-sm" onClick={() => setShowArchived((v) => !v)}>
          {showArchived ? 'Hide' : 'Show'} closed ({archivedCount})
        </button>
      )}
      {!sorted.length ? (
        <p className="text-muted">
          {allProperties.length ? 'Every property is closed — click "Show closed" above to see them.' : 'No properties yet — add one above.'}
        </p>
      ) : (
        <div className="entity-card-grid">
          {sorted.map((p) => {
            const netIncome = propertyNetIncome(p, entries);
            return (
              <EntityCard
                key={p.id}
                title={<><span className="text-muted entity-card-sr">#{srNumOf.get(p.id)}</span>{p.name}</>}
                subtitle={<>{p.currencyCode}{p.purchasePrice ? ` · Purchase price: ${fmtMoney(p.purchasePrice, p.currencyCode)}` : ''}</>}
                badge={p.isActive === false ? <span className="pill-warn fs-10">Closed</span> : undefined}
                statLabel="Net income (all time)"
                stat={<MoneyValue n={netIncome} currency={p.currencyCode} />}
                hue={netIncome >= 0 ? 'var(--profit)' : 'var(--loss)'}
                onClick={() => navigate(`/rentals/${encodeURIComponent(p.id)}`)}
                actions={
                  <>
                    <IconButton
                      label={p.isFavorite ? 'Unfavorite' : 'Favorite'}
                      icon={<StarIcon size={13} filled={p.isFavorite} />}
                      align="right"
                      onClick={() => toggleFavorite(p)}
                    />
                    <IconButton label="Edit" icon={<EditIcon size={13} />} align="right" onClick={() => setDetailProperty(p)} />
                    <IconButton
                      label={p.isActive === false ? 'Reopen' : 'Close'}
                      icon={p.isActive === false ? <RestoreIcon size={13} /> : <ArchiveIcon size={13} />}
                      align="right"
                      onClick={() => toggleArchived(p)}
                    />
                    <IconButton
                      label="Delete"
                      icon={<TrashIcon size={13} />}
                      align="right"
                      onClick={async () => {
                        if (await confirmDialog('This deletes the property and all its income/expense entries.', `Delete property "${p.name}"?`)) deleteProperty(p.id);
                      }}
                    />
                  </>
                }
              />
            );
          })}
        </div>
      )}
      {detailProperty && <PropertyDetailModal property={detailProperty} onClose={() => setDetailProperty(null)} />}
    </div>
  );
}

/** User-reported (2026-09-08): "Rental Income linking with an account
 * option is gone." The regular Income & expenses add flow (the shared
 * `TransactionEntryModal` "Transfers" popup) still has this — confirmed
 * live, its own "Link to another finance" checkbox + Account picker work
 * correctly for Rentals. The genuine gap turned out to be here instead:
 * the semi-automated "Rent collection" approve flow (`logCollection`
 * below) always called `addRentalEntry` directly with no linking option
 * at all — unlike every other module's own "approve and log" shortcut
 * (EMI's `LinkedEMIRepaymentFields`, which this mirrors exactly), so
 * approving a real rent collection never actually credited the real
 * Bank/Cash account it was deposited into. Rent is always RENT_INCOME
 * (never EXPENSE) here, so — per `interEntityLink.ts`'s own documented
 * exception for Rentals having no real balance of its own — the property
 * is always the `from` side and the real Bank/Cash account is always
 * `to`, unlike EMI where the paying account is always `from`. */
function LinkedRentCollectionFields({
  property,
  amount,
  date,
  onLinked,
}: {
  property: Property;
  amount: number;
  date: string;
  onLinked: () => void;
}) {
  const ensureSignedIn = useEnsureSignedIn();
  const bankAccounts = useBankWorkbookStore((s) => s.workbook.settings.accounts);
  const cashCurrency = useCashWorkbookStore((s) => s.workbook.settings.defaultCurrency);
  const propertySide: LinkSideConfig = { module: 'rentals', ref: property.id };
  const remembered = getLastTransferSource(propertySide);
  const [otherModule, setOtherModule] = useState<'bank' | 'cash'>(remembered?.module === 'cash' ? 'cash' : 'bank');
  const [otherAccountId, setOtherAccountId] = useState(remembered?.ref ?? bankAccounts[0]?.id ?? '');

  const create = async () => {
    if (!(amount > 0)) return toast('Enter an amount greater than zero.');
    if (otherModule === 'bank' && !otherAccountId) return toast('Add a bank account on the Banking page first.');
    if (!(await ensureSignedIn('Sign in to link this collection.'))) return;
    const other: LinkSideConfig = otherModule === 'bank' ? { module: 'bank', ref: otherAccountId } : { module: 'cash', currencyCode: cashCurrency };
    const result = createLinkedTransfer({ date, fromAmount: amount, toAmount: amount, from: propertySide, to: other });
    if ('error' in result) return toast(result.error);
    rememberTransferSource(propertySide, other);
    toast('Linked rent collection logged — also recorded on the other side.');
    onLinked();
  };

  return (
    <div className="row" style={{ gap: 6, alignItems: 'flex-end' }}>
      <select value={otherModule} onChange={(e) => setOtherModule(e.target.value as 'bank' | 'cash')}>
        <option value="bank">Bank account</option>
        <option value="cash">Cash</option>
      </select>
      {otherModule === 'bank' && (
        bankAccounts.length ? (
          <select value={otherAccountId} onChange={(e) => setOtherAccountId(e.target.value)}>
            {bankAccounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.currencyCode})</option>)}
          </select>
        ) : (
          <span className="text-muted">No bank accounts yet.</span>
        )
      )}
      <button className="btn small" onClick={create}>Link &amp; log</button>
    </div>
  );
}

/** README items 38/13: lease/tenant/security-deposit info per property,
 * plus a one-click "Generate projected rent" that creates a Planning-
 * feature plan (via `usePlannedRentalsWorkbookStore`) for every rent cycle
 * from the lease's own details — see `lib/calc/rentalPlanning.ts` for the
 * pure date-math this button calls. */
function PropertyDetailModal({ property, onClose }: { property: Property; onClose: () => void }) {
  const dateSort = useDateTableSort();
  const updateProperty = useRentalsWorkbookStore((s) => s.updateProperty);
  const addRentalEntry = useRentalsWorkbookStore((s) => s.addEntry);
  const ensureSignedIn = useEnsureSignedIn();
  const [lease, setLease] = useState<Property>(property);
  const [editingPlan, setEditingPlan] = useState<PlannedRentalEntry | 'new' | null>(null);

  const plannedEntries = usePlannedRentalsWorkbookStore((s) => s.workbook.entries);
  const addPlannedEntries = usePlannedRentalsWorkbookStore((s) => s.addEntries);
  const deletePlannedEntry = usePlannedRentalsWorkbookStore((s) => s.deleteEntry);
  const propertyPlans = plannedEntries
    .filter((p) => p.propertyId === property.id)
    .sort((a, b) => a.date.localeCompare(b.date));
  const sortedPropertyPlans = dateSort.rows(propertyPlans, { date: row => row });
  const { rows: pagePropertyPlans, controls: propertyPlansControls } = useTablePagination(sortedPropertyPlans);

  // README item 61: semi-automated rent collection — a separate, simpler
  // mechanism from the bulk lease-plan generator above. `proposal` is
  // recomputed from the committed `property` (not the unsaved `lease`
  // draft) every render, so it always reflects what's actually saved.
  // `collectDate`/`collectAmount` are the user's editable draft for THIS
  // one proposal — reset whenever the underlying due date changes, so
  // approving an old edited value against a newly-advanced proposal can't
  // happen by accident.
  const proposal = proposeRentCollection(property);
  const [collectDate, setCollectDate] = useState(proposal?.dueDate ?? '');
  const [collectAmount, setCollectAmount] = useState(proposal?.amount ?? 0);
  const [collectLinkMode, setCollectLinkMode] = useState(false);
  const lastProposalDueDate = useRef(proposal?.dueDate);
  if (proposal && lastProposalDueDate.current !== proposal.dueDate) {
    lastProposalDueDate.current = proposal.dueDate;
    setCollectDate(proposal.dueDate);
    setCollectAmount(proposal.amount);
  }

  // Shared post-collection bookkeeping (advance the collection cycle's own
  // anchor date + carry any partial-payment shortfall forward) — used by
  // both the plain and the linked-to-a-real-account path below, since
  // `LinkedRentCollectionFields` only knows how to create the linked
  // transfer itself, not this property-specific cycle state.
  const applyCollectionResult = () => {
    if (!proposal) return;
    const pendingRentBalance = nextPendingBalance(proposal.amount, collectAmount);
    updateProperty(property.id, { lastCollectionDate: collectDate, pendingRentBalance });
    setLease((prev) => ({ ...prev, lastCollectionDate: collectDate, pendingRentBalance }));
    return pendingRentBalance;
  };

  const logCollection = async () => {
    if (!proposal) return;
    const ok = await confirmDialog(
      `Log ${fmtMoney(collectAmount, property.currencyCode)} rent income on ${collectDate}?`,
      'Approve this collection?',
    );
    if (!ok) return;
    if (!(await ensureSignedIn('Sign in to record this transaction.'))) return;
    addRentalEntry({ id: uid(), propertyId: property.id, date: collectDate, isDeposit: true, amount: collectAmount, categoryID: RENT_CATEGORY_ID });
    const pendingRentBalance = applyCollectionResult();
    toast(pendingRentBalance ? `Logged — ${fmtMoney(pendingRentBalance, property.currencyCode)} still pending, carried to next cycle.` : 'Logged to the ledger.');
  };


  const saveLease = async () => {
    if (!(await ensureSignedIn('Sign in to save property details.'))) return;
    updateProperty(property.id, lease);
    toast('Property details saved.');
  };

  const generatePlans = async () => {
    if (!(await ensureSignedIn('Sign in to generate projected rent plans.'))) return;
    const completedDates = new Set(propertyPlans.filter(plan => plan.executed && plan.sourceLeasePropertyId === property.id).map(plan => plan.date));
    const generated = generateLeaseRentPlans(lease).filter(plan => !completedDates.has(plan.date));
    if (!generated.length) return toast('Add monthly rent, a cycle day, and a lease start date first.');
    const existing = plannedEntries.filter((p) => p.sourceLeasePropertyId === property.id && !p.executed);
    if (existing.length) {
      const ok = await confirmDialog(
        'This replaces this property\'s not-yet-done projected plans with fresh ones. Already-completed plans are untouched.',
        'Regenerate projected rent?',
      );
      if (!ok) return;
      existing.forEach((p) => deletePlannedEntry(p.id));
    }
    addPlannedEntries(generated);
    toast(`${generated.length} projected rent plan${generated.length > 1 ? 's' : ''} added.`);
  };

  const markDone = async (planId: string) => {
    const plan = plannedEntries.find((p) => p.id === planId);
    if (!plan) return;
    const ok = await confirmDialog(`Add this ${fmtMoney(plan.amount, property.currencyCode)} ${plan.type === 'RENT_INCOME' ? 'rent income' : 'expense'} to the ledger?`, 'Mark as done?');
    if (!ok) return;
    if (!(await ensureSignedIn('Sign in to record this transaction.'))) return;
    const error=fulfillRentalPlan(planId,plan);
    if (error) return toast(error);
    toast('Logged to the ledger.');
  };

  return (
    <EntityEditorModal title={`Edit property: ${property.name}`} onClose={onClose}>
      {/* Pending item 114/README item 271-272's own precedent: an entity's
         "Often" tier detail view must show/edit EVERY attribute, not just
         the module-specific ones — Name/Currency/Purchase price used to be
         editable only via a separate inline table-row edit in
         `PropertiesList`, which no longer exists once that list became an
         EntityCard grid (2026-09-09). Reuses the SAME `lease` state (already
         the full Property object) and `saveLease` handler, since these
         fields save identically to every lease/tenant field below. */}
      <PropertyFormFields property={lease} onChange={setLease} />
      <div className="row" style={{ gap: 8, marginBottom: 16 }}>
        <button className="btn secondary" onClick={saveLease}><SaveIcon size={12} />Save details</button>
        <button className="btn" onClick={generatePlans}>Generate projected rent</button>
      </div>

      {property.collectionCycle && (
        <Card className="mb-md">
          <h4 style={{ margin: '0 0 6px' }}>Rent collection</h4>
          {proposal ? (
            <>
              <p className="text-muted mb-sm">
                {proposal.isDue ? 'Due for collection' : 'Next collection'} — approve to log it, or adjust the date/amount first
                (e.g. a partial payment).
                {(property.pendingRentBalance ?? 0) > 0 && (
                  <> Includes {fmtMoney(property.pendingRentBalance!, property.currencyCode)} carried over from a previous
                  partial payment.</>
                )}
              </p>
              <div className="row gap-sm">
                <Field label="Collection date">
                  <TextInput type="date" value={collectDate} onChange={(e) => setCollectDate(e.target.value)} />
                </Field>
                <Field label="Amount" title="Pre-filled with the full expected amount — lower it to record a partial payment; the shortfall carries into the next proposal.">
                  <TextInput type="number" step="0.01" value={collectAmount} onChange={(e) => setCollectAmount(Number(e.target.value))} />
                </Field>
                {collectLinkMode ? (
                  <LinkedRentCollectionFields
                    property={property}
                    amount={collectAmount}
                    date={collectDate}
                    onLinked={() => { applyCollectionResult(); setCollectLinkMode(false); }}
                  />
                ) : (
                  <button className="btn" onClick={logCollection}>Approve &amp; log</button>
                )}
              </div>
              <ToggleChip checked={collectLinkMode} onChange={next => setCollectLinkMode(next)}  label={<>Link this to a Bank account or Cash (creates a matching entry there too, instead of just here)
              </>} />
            </>
          ) : (
            <p className="text-muted">Set a Last collection date (or a Lease start) above so the next due date can be computed.</p>
          )}
        </Card>
      )}

      <h4 style={{ margin: '0 0 6px' }}>Property plans</h4>
      <button className="btn secondary small" onClick={() => setEditingPlan('new')}><PlusIcon />Add plan</button>
      {editingPlan && <RentalPlanEditor key={editingPlan === 'new' ? 'new' : editingPlan.id} propertyId={property.id} plan={editingPlan === 'new' ? undefined : editingPlan} onClose={() => setEditingPlan(null)} />}
      <div className="table-scroll" style={{ maxHeight: 260, overflowY: 'auto' }}>
        <table>
          <thead><tr><dateSort.Th rows={propertyPlans} column="date">Date</dateSort.Th><th>Type</th><th>Description</th><th>Amount</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {pagePropertyPlans.map((p) => (
              <RecordRow onEdit={(!p.executed) ? () => setEditingPlan(p) : undefined}  record={p}  key={p.id}>
                <td><DateValue value={p.date} /></td>
                <td>{p.type === 'RENT_INCOME' ? 'Rent income' : 'Expense'}</td>
                <td>{p.note || p.category || '—'}</td>
                <td>{fmtMoney(p.amount, property.currencyCode)}</td>
                <td>{p.executed ? <span className="pill-positive">Done</span> : <span className="text-muted">Planned</span>}</td>
                <td>
                  {!p.executed && (
                    <>
                      <button className="btn secondary small" onClick={() => markDone(p.id)}>Mark done</button>{' '}
                      <button className="btn secondary small" onClick={() => setEditingPlan(p)}><EditIcon size={12} />Edit plan</button>{' '}
                      <button className="btn secondary small" onClick={() => deletePlannedEntry(p.id)}><TrashIcon size={12} />Remove</button>
                    </>
                  )}
                </td>
              </RecordRow>
            ))}
            {!propertyPlans.length && <tr><td colSpan={6} className="text-muted">No plans yet. Add a plan or generate projected rent from the lease details above.</td></tr>}
          </tbody>
        </table>
      </div>
      {propertyPlans.length > 0 ? propertyPlansControls : null}
    </EntityEditorModal>
  );
}

function PropertiesTab({ selectedIds }: { selectedIds?: string[] } = {}) {
  return (
    <div>

      <PropertiesList selectedIds={selectedIds} />

    </div>
  );
}

/* ============================== Entries ============================== */

/** Used by the Entries/Import tabs — "which property should this new entry
 * belong to." Archived properties are excluded (2026-09-03), same rule as
 * Banking's own `useAccountPicker`: hide from pickers for new activity,
 * never from a total (the property's own already-logged entries keep
 * counting toward Net Worth/summary totals unchanged either way). */
/* ============================== Analytics ============================== */

/** MODULES_PLAN.md §11's Rentals sketch: net income by property (portfolio-
 * wide, currency-scoped) plus a category breakdown and monthly rollup for
 * one selected property — the latter two reuse `propertyByCategory`/
 * `propertyMonthlyRollup`, already computed for the plain tables in the
 * Entries tab (README item 23), just charted here instead. */
function AnalyticsTab({ selectedIds, entries: suppliedEntries }: { selectedIds?: string[]; entries?: RentalEntry[] } = {}) {
  const properties = useRentalsWorkbookStore((s) => s.workbook.settings.properties).filter((property) => !selectedIds || selectedIds.includes(property.id));
  const storedEntries = useRentalsWorkbookStore((s) => s.workbook.entries);
  const entries = suppliedEntries ?? storedEntries;
  useAppearanceStore((s) => s.appearance);
  applyChartTheme();

  const currencies = useMemo(() => [...new Set(properties.map((p) => p.currencyCode))].sort(), [properties]);
  const [currency, setCurrency] = useState(currencies[0] ?? 'USD');
  const effectiveCurrency = currencies.includes(currency) ? currency : (currencies[0] ?? currency);

  const [propertyId, setPropertyId] = useState(properties[0]?.id ?? '');
  const selectedProperty = properties.find((p) => p.id === propertyId) ?? properties[0] ?? null;

  const netByProperty = useMemo(
    () => netIncomeByProperty(properties, entries, effectiveCurrency),
    [properties, entries, effectiveCurrency],
  );
  const categoryList = useCategoryStore((s) => s.workbook.categories);
  const byCategory = useMemo(() => (selectedProperty ? propertyByCategory(selectedProperty, entries, categoryList) : {}), [selectedProperty, entries, categoryList]);
  const categories = Object.keys(byCategory);
  const rollup = useMemo(() => (selectedProperty ? propertyMonthlyRollup(selectedProperty, entries) : []), [selectedProperty, entries]);

  if (!properties.length) {
    return <p className="text-muted">Add a property first (Properties tab) to see charts here.</p>;
  }

  return (
    <div>
      {selectedIds?.length !== 1 && <PageFilters><div className="row gap-sm">
        {(!selectedIds || selectedIds.length !== 1) && currencies.length > 1 && (
          <Field label="Currency" width={120}>
            <Select value={effectiveCurrency} onChange={(e) => setCurrency(e.target.value)}>
              {currencies.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          </Field>
        )}
        {(!selectedIds || selectedIds.length !== 1) && <Field label="Property" width={220}>
          <Select value={selectedProperty?.id ?? ''} onChange={(e) => setPropertyId(e.target.value)}>
            {properties.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.currencyCode})</option>)}
          </Select>
        </Field>}
      </div></PageFilters>}
      <div className="grid-auto" style={{ ...gridAutoStyle(320, 16), marginTop: 12 }}>
        <ChartCard title="Net income by property" empty={!netByProperty.length}>
          <Bar
            data={{
              labels: netByProperty.map((r) => r.name),
              datasets: [
                {
                  data: netByProperty.map((r) => r.net),
                  backgroundColor: netByProperty.map((r) => (r.net >= 0 ? cssVar('--profit') || '#3ecf8e' : cssVar('--loss') || '#e5484d')),
                },
              ],
            }}
            options={{ indexAxis: 'y', plugins: { legend: { display: false }, datalabels: dlBarV((v) => fmtMoney(v, effectiveCurrency)) } }}
          />
        </ChartCard>
        {selectedProperty && (
          <>
            <ChartCard title={`By category — ${selectedProperty.name}`} empty={!categories.length}>
              <Doughnut
                data={{
                  labels: categories,
                  datasets: [{ data: categories.map((c) => Math.abs(byCategory[c])), backgroundColor: categories.map((c) => tickerColor(c)) }],
                }}
                options={{ cutout: '55%', plugins: { datalabels: dlDoughnut((v) => fmtMoney(v, selectedProperty.currencyCode)) } }}
              />
            </ChartCard>
            <ChartCard title={`Monthly rollup — ${selectedProperty.name}`} empty={!rollup.length}>
              <Bar
                data={{
                  labels: rollup.map((r) => r.month),
                  datasets: [
                    { label: 'Income', data: rollup.map((r) => r.income), backgroundColor: cssVar('--profit') || '#3ecf8e' },
                    { label: 'Expense', data: rollup.map((r) => r.expense), backgroundColor: cssVar('--loss') || '#e5484d' },
                  ],
                }}
                options={{ plugins: { datalabels: dlBarV((v) => fmtMoney(v, selectedProperty.currencyCode)) } }}
              />
            </ChartCard>
          </>
        )}
      </div>
    </div>
  );
}

/** User-requested (2026-08-28): the property's own "Transfers" FAB,
 * replacing the old always-visible add-entry card AND its own bank/cash-
 * only `LinkedEntryFields` shortcut — the shared `TransactionEntryModal`
 * supersedes both (it links to any module, not just Bank/Cash), defaulted
 * to THIS property. */
function EntriesFab({ propertyId, currencyCode }: { propertyId: string; currencyCode: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <EntityActions actions={[{ label: 'Transfers', icon: <TransferIcon />, onClick: () => setOpen(true) }]} />
      {open && <TransactionEntryModal defaultFinance={{ module: 'rentals', ref: propertyId, currencyCode }} onClose={() => setOpen(false)} />}
    </>
  );
}


/** Shared "which property am I adding to" picker for the Import tab.
 * Only active properties are offered (closed ones are archived, matching
 * the other "add new" pickers). Falls back to the first active property
 * until one is chosen, or if the chosen one is closed/deleted. */
function usePropertyPicker() {
  const allProperties = useRentalsWorkbookStore((s) => s.workbook.settings.properties);
  const properties = useMemo(() => allProperties.filter((p) => p.isActive !== false), [allProperties]);
  const [pickedId, setPickedId] = useState('');
  const property = properties.find((p) => p.id === pickedId) ?? properties[0] ?? null;
  return { properties, property, propertyId: property?.id ?? '', setPropertyId: setPickedId };
}

/** Popup edit form for one Rentals entry — replaces the old inline
 * table-row editing, same "editing done in a popup for UI consistency"
 * reasoning as `CashPage.tsx`'s `EditEntryModal`. */
function EditEntryModal({ entry, onClose }: { entry: RentalEntry; onClose: () => void }) {
  const updateEntry = useRentalsWorkbookStore((s) => s.updateEntry);
  const [draft, setDraft] = useState<RentalEntry>({ ...entry });

  const save = async () => {
    const choice = await resolveLinkedEdit('rentals', entry.id);
    if (choice === 'cancel') return;
    updateEntry(entry.id, draft);
    let msg = 'Entry updated.';
    if (choice === 'both') {
      const result = propagateLinkedEdit('rentals', entry.id, { date: draft.date, amount: draft.amount, note: draft.note, direction: draft.isDeposit ? 'in' : 'out' });
      if (result.error) msg = result.error;
      else if (result.message) msg = result.message;
    }
    toast(msg);
    onClose();
  };

  return (
    <FinanceEditModal titleText="Edit rental entry" onClose={onClose} onSave={save}>
      <div className="row gap-sm">
        <Field label="Date">
          <TextInput type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
        </Field>
        <Field label="Type">
          <Select value={draft.isDeposit ? 'RENT_INCOME' : 'EXPENSE'} onChange={(e) => setDraft({ ...draft, isDeposit: e.target.value === 'RENT_INCOME' })}>
            <option value="RENT_INCOME">Rent income</option>
            <option value="EXPENSE">Expense</option>
          </Select>
        </Field>
        <Field label="Amount" required>
          <TextInput type="number" step="0.01" value={draft.amount} onChange={(e) => setDraft({ ...draft, amount: Number(e.target.value) })} />
        </Field>
        <Field label="Category">
          <CategorySelect value={draft.categoryID ?? UNCATEGORIZED_ID} onChange={(categoryID) => setDraft({ ...draft, categoryID })} />
        </Field>
        <Field label="Note (optional)">
          <TextInput value={draft.note ?? ''} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
        </Field>
        <TimeZoneFields
          time={draft.time}
          timezone={draft.timezone}
          onTimeChange={(time) => setDraft({ ...draft, time })}
          onTimezoneChange={(timezone) => setDraft({ ...draft, timezone })}
        />
      </div>
      <div className="mt-sm">
        <PendingToggle
          checked={!!draft.isPending}
          onChange={(v) => setDraft({ ...draft, isPending: v })}
          label="Pending (not yet cleared)"
          title="Not yet cleared — excluded from Net income until unchecked."
        />
      </div>
      <p className="text-muted mt-sm">
        {draft.source === 'statement-import' ? `Imported${draft.statementRef ? ` from ${draft.statementRef}` : ''}` : 'Entered manually'}
      </p>
    </FinanceEditModal>
  );
}

/** User-requested (2026-09-03): "add filters to other tables as well" —
 * extends the Type/Category filter treatment Cash's statement tables got
 * (README Done item 224) here too. */
function EntriesList({ property, filters }: { property: Property; filters: TransactionPageFilters }) {
  const [batchOpen, setBatchOpen] = useState(false);
  const dateFormat = useAppearanceStore(s => s.appearance.dateFormat);
  const allEntries = useRentalsWorkbookStore((s) => s.workbook.entries);
  const deleteEntry = useRentalsWorkbookStore((s) => s.deleteEntry);
  const updateEntry = useRentalsWorkbookStore((s) => s.updateEntry);
  const ensureSignedIn = useEnsureSignedIn();
  const categories = useCategoryStore((s) => s.workbook.categories);
  const links = useInterEntityTransfersStore((s) => s.workbook.entries);
  const sideLabel = useLinkSideLabel();
  const [editingEntry, setEditingEntry] = useState<RentalEntry | null>(null);
  const [detailEntry, setDetailEntry] = useState<RentalEntry | null>(null);

  const allPropertyEntries = useMemo(() => allEntries.filter((e) => e.propertyId === property.id), [allEntries, property.id]);
  const entries = useMemo(
    () => filterRentalEntries(allPropertyEntries, filters, categories),
    [allPropertyEntries, filters, categories],
  );
  const linkByRecordId = useMemo(() => {
    const map = new Map<string, (typeof links)[number]>();
    for (const l of links) {
      if (l.from.module === 'rentals') map.set(l.fromRecordId, l);
      if (l.to.module === 'rentals') map.set(l.toRecordId, l);
    }
    return map;
  }, [links]);

  type Col = 'date' | 'type' | 'amount' | 'category';
  const sortValue = (e: RentalEntry, col: Col): number | string => {
    switch (col) {
      case 'type': return e.isDeposit ? 1 : 0;
      case 'amount': return e.amount;
      case 'category': return categoryName(e.categoryID, categories);
      default: return e.date;
    }
  };
  const { sorted, Th } = useSortableRows(entries, sortValue, 'date', 'desc');
  const { rows: pageRows, controls: paginationControls } = useTablePagination(sorted);
  const exportStatement = () => {
    const header = ['Date', 'Type', 'Amount', 'Category', 'Note'];
    const body = sorted.map((entry) => [entry.date, entry.isDeposit ? 'Rent income' : 'Expense', entry.isDeposit ? entry.amount : -entry.amount, categoryName(entry.categoryID, categories), entry.note ?? '']);
    const blob = new Blob([toCSV([header, ...body])], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${property.name.replace(/\s+/g, '_')}_statement_${filters.fromDate || 'start'}_to_${filters.toDate || 'now'}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast('Filtered statement downloaded.');
  };

  return (
    <div>
      {batchOpen && <RentalTransactionsBatchEditor property={property} rows={sorted} onClose={() => setBatchOpen(false)} />}
      <div className="row gap-sm mb-sm justify-end">
        <button className="btn secondary" disabled={!entries.length} onClick={exportStatement}>Export CSV</button>
        <button className="btn secondary" onClick={() => setBatchOpen(true)}>Batch edit</button>
      </div>
      <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <Th col="date">Date</Th><Th col="type">Type</Th><Th col="amount">Amount</Th>
            <Th col="category">Category</Th><th>Note</th><th>Source</th><th></th>
          </tr>
        </thead>
        <tbody>
          {pageRows.map((e) => {
            const link = linkByRecordId.get(e.id);
            const otherSide = link ? (link.from.module === 'rentals' && link.fromRecordId === e.id ? link.to : link.from) : undefined;
            return (
              <RecordRow onEdit={() => setEditingEntry(e)}    record={e}  key={e.id}  className="clickable">
                <td>{formatDate(e.date, dateFormat)}</td>
                <td className={e.isDeposit ? 'pill-positive' : 'pill-negative'}>{e.isDeposit ? 'Rent income' : 'Expense'}</td>
                <td className={e.isDeposit ? 'pill-positive' : 'pill-negative'}>{fmtMoney(e.isDeposit ? e.amount : -e.amount, property.currencyCode)}</td>
                <td>{e.isDeposit ? '—' : <span className="pill-info">{categoryName(e.categoryID, categories)}</span>}</td>
                <td className="cell-clip" title={e.note}>
                  {e.note}
                  {e.isPending && (
                    <span className="pill-warn ml-6" title="Not yet cleared — excluded from Net income above until marked cleared.">Pending</span>
                  )}
                  {link && (
                    <Link to={linkTargetPath(otherSide!)} className="pill-info ml-6" title="Linked — go to the other side" onClick={(ev) => ev.stopPropagation()}>
                      🔗 {sideLabel(link.from)} → {sideLabel(link.to)}
                    </Link>
                  )}
                </td>
                <td className="text-muted cell-clip" title={e.source === 'statement-import' ? `Import${e.statementRef ? ` (${e.statementRef})` : ''}` : 'Manual'}>
                  {e.source === 'statement-import' ? `Import${e.statementRef ? ` (${e.statementRef})` : ''}` : 'Manual'}
                </td>
                <td onClick={(ev) => ev.stopPropagation()}>
                  {e.isPending && (
                    <IconButton
                      label="Mark cleared"
                      icon={<CheckIcon size={13} />}
                      align="right"
                      onClick={async () => {
                        if (!(await ensureSignedIn('Sign in to update this entry.'))) return;
                        updateEntry(e.id, { isPending: false });
                        toast('Marked cleared.');
                      }}
                    />
                  )}{' '}
                  <IconButton label="Edit" icon={<EditIcon size={13} />} align="right" onClick={() => setEditingEntry(e)} />{' '}
                  <IconButton
                    label="Delete"
                    icon={<TrashIcon size={13} />}
                    align="right"
                    onClick={() => confirmAndDeleteLinkable('rentals', e.id, () => deleteEntry(e.id))}
                  />
                </td>
              </RecordRow>
            );
          })}
          {!sorted.length && (
            <tr>
              <td colSpan={7} className="text-muted">
                {allPropertyEntries.length ? 'No entries match these filters.' : 'No entries for this property yet.'}
              </td>
            </tr>
          )}
        </tbody>
      </table>
      </div>
      {paginationControls}
      {editingEntry && <EditEntryModal entry={editingEntry} onClose={() => setEditingEntry(null)} />}
      {detailEntry && (
        <RecordDetailModal
          title={detailEntry.isDeposit ? 'Rent income' : 'Expense'}
          onClose={() => setDetailEntry(null)}
          fields={[
            { label: 'Date', value: detailEntry.date },
            { label: 'Time', value: detailEntry.time ?? '— (defaults to noon)' },
            { label: 'Timezone', value: detailEntry.timezone ?? '—' },
            { label: 'Type', value: detailEntry.isDeposit ? 'Rent income' : 'Expense' },
            { label: 'Amount', value: fmtMoney(detailEntry.isDeposit ? detailEntry.amount : -detailEntry.amount, property.currencyCode) },
            ...(detailEntry.isDeposit ? [] : [{ label: 'Category', value: categoryName(detailEntry.categoryID, categories) }]),
            { label: 'Note', value: detailEntry.note || '—' },
            { label: 'Source', value: detailEntry.source === 'statement-import' ? `Import${detailEntry.statementRef ? ` (${detailEntry.statementRef})` : ''}` : 'Manual' },
            { label: 'Status', value: detailEntry.isPending ? 'Pending (not yet cleared)' : 'Cleared' },
            ...(linkByRecordId.get(detailEntry.id)
              ? (() => {
                  const l = linkByRecordId.get(detailEntry.id)!;
                  return [{ label: 'Linked', value: `${sideLabel(l.from)} → ${sideLabel(l.to)}` }];
                })()
              : []),
          ]}
        />
      )}
    </div>
  );
}

/** README item 25 / MODULES_PLAN.md §13: same browser-only "map these
 * columns" CSV import pattern as Banking/Cash — no new infra. A rental
 * entry's amount is unsigned with a separate `type`, so the mapped Amount
 * column's sign (after an optional flip) decides RENT_INCOME vs EXPENSE
 * and the stored amount is always the absolute value, same approach as
 * Cash's `ImportTab`. */
function ImportTab() {
  const dateSort = useDateTableSort();
  const { properties, property, propertyId, setPropertyId } = usePropertyPicker();
  const addEntries = useRentalsWorkbookStore((s) => s.addEntries);
  const ensureSignedIn = useEnsureSignedIn();
  const fileInput = useRef<HTMLInputElement>(null);

  const [fileName, setFileName] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [dateCol, setDateCol] = useState('');
  const [amountCol, setAmountCol] = useState('');
  const [categoryCol, setCategoryCol] = useState('');
  const [flipSign, setFlipSign] = useState(false);

  const statementReadVersion = useRef(0);
  const onFile = async (file: File) => {
    const version = ++statementReadVersion.current;
    setRows([]);
    try {
      const parsed = await readStatementImportFile(file);
      if (version !== statementReadVersion.current) return;
      if (parsed.length < 2) {
        toast('Could not find any data rows in that file.');
        return;
      }
      const [head, ...body] = parsed;
      setFileName(file.name);
      setHeaders(head);
      setRows(body);
      setDateCol(suggestStatementColumn(head, 'date'));
      setAmountCol(suggestStatementColumn(head, 'amount'));
      setCategoryCol(suggestStatementColumn(head, 'category'));
    } catch (cause) {
      if (version === statementReadVersion.current) toast(cause instanceof Error ? cause.message : 'Could not read that statement.');
    }
  };

  const colIndex = (col: string) => headers.indexOf(col);
  const mapRow = (r: string[]) => {
    const rawAmount = Number(r[colIndex(amountCol)] ?? 0) * (flipSign ? -1 : 1);
    return {
      date: mappedStatementDate(r, colIndex(dateCol)),
      isDeposit: rawAmount >= 0,
      amount: Math.abs(rawAmount),
      category: categoryCol ? (r[colIndex(categoryCol)] ?? '').trim() || undefined : undefined,
    };
  };
  const mappedPreview = rows.slice(0, 5).map(mapRow);

  const doImport = async () => {
    if (!property) return toast('Add and select a property first.');
    if (!dateCol || !amountCol) return toast('Map at least the date and amount columns.');
    if (!(await ensureSignedIn('Sign in to import entries.'))) return;
    const imported: RentalEntry[] = rows
      .map(mapRow)
      .filter((r) => r.date && Number.isFinite(r.amount) && r.amount !== 0)
      .map((r) => ({
        id: uid(),
        propertyId: property.id,
        date: r.date,
        isDeposit: r.isDeposit,
        amount: r.amount,
        category: r.category,
        source: 'statement-import' as const,
        statementRef: fileName,
      }));
    if (!imported.length) return toast('No valid rows to import after mapping — check your column choices.');
    addEntries(imported);
    toast(`Imported ${imported.length} entr${imported.length === 1 ? 'y' : 'ies'} from ${fileName}.`);
    setHeaders([]);
    setRows([]);
    setFileName('');
  };

  if (!properties.length) {
    return <p className="text-muted">Add a property first (Properties tab) before importing entries.</p>;
  }

  return (
    <div>
      <p className="text-muted mb-12">
        Supported files include {STATEMENT_FILE_FORMATS}. Review the suggested columns before importing.
        Positive amounts are rent income. Negative amounts are expenses. Use YYYY-MM-DD for text dates.
      </p>
      <Field label="Import into property" width={220}>
        <Select value={propertyId} onChange={(e) => setPropertyId(e.target.value)}>
          {properties.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.currencyCode})</option>)}
        </Select>
      </Field>
      <div className="mt-sm">
        <button className="btn secondary" onClick={() => fileInput.current?.click()}>Choose statement file</button>
        <input
          ref={fileInput}
          type="file"
          accept={STATEMENT_FILE_ACCEPT} aria-label={`Statement file (${STATEMENT_FILE_FORMATS})`}
          className="hidden-file-input"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onFile(file);
            e.target.value = '';
          }}
        />
        {fileName && <span className="text-muted" style={{ marginLeft: 8 }}>{fileName} ({rows.length} rows)</span>}
      </div>

      {headers.length > 0 && (
        <TableCard title={<>Map columns</>} dateSort={dateSort} className="mt-12">

          <div className="row gap-sm">
            <Field label="Date column" width={160}>
              <Select value={dateCol} onChange={(e) => setDateCol(e.target.value)}>
                <option value="">Select a column</option>
                {headers.map((h, index) => <option key={h} value={h}>{statementColumnLabel(h, index, rows)}</option>)}
              </Select>
            </Field>
            <Field label="Amount column" width={160}>
              <Select value={amountCol} onChange={(e) => setAmountCol(e.target.value)}>
                <option value="">Select a column</option>
                {headers.map((h, index) => <option key={h} value={h}>{statementColumnLabel(h, index, rows)}</option>)}
              </Select>
            </Field>
            <Field label="Category column (optional)" width={160}>
              <Select value={categoryCol} onChange={(e) => setCategoryCol(e.target.value)}>
                <option value="">None</option>
                {headers.map((h, index) => <option key={h} value={h}>{statementColumnLabel(h, index, rows)}</option>)}
              </Select>
            </Field>
            <ToggleChip checked={flipSign} onChange={next => setFlipSign(next)}  label={<>Flip sign
            </>} />
          </div>

          <h4>Preview (first 5 rows)</h4>
          <div className="table-scroll">
            <table>
              <thead><tr><dateSort.Th rows={mappedPreview} column="date">Date</dateSort.Th><th>Type</th><th>Amount</th><th>Category</th></tr></thead>
              <tbody>
                {dateSort.rows(mappedPreview, { date: row => row }).map((r, i) => (
                  <RecordRow record={r} key={i}>
                    <td><DateValue value={r.date} /></td>
                    <td className={r.isDeposit ? 'pill-positive' : 'pill-negative'}>{r.isDeposit ? 'Rent income' : 'Expense'}</td>
                    <td>{property ? fmtMoney(r.amount, property.currencyCode) : r.amount}</td>
                    <td>{r.category || '—'}</td>
                  </RecordRow>
                ))}
              </tbody>
            </table>
          </div>
          <button className="btn mt-12" onClick={doImport}>
            <PlusIcon />Import {rows.length} entr{rows.length === 1 ? 'y' : 'ies'}
          </button>
        </TableCard>
      )}
    </div>
  );
}

function CategoryAndRollup({ property, entries: suppliedEntries }: { property: Property; entries?: RentalEntry[] }) {
  const dateSort = useDateTableSort();
  const storedEntries = useRentalsWorkbookStore((s) => s.workbook.entries);
  const entries = suppliedEntries ?? storedEntries;
  const categories = useCategoryStore((s) => s.workbook.categories);
  const byCategory = propertyByCategory(property, entries, categories);
  const rollup = useMemo(() => propertyMonthlyRollup(property, entries), [property, entries]);
  const sortedRollup = dateSort.rows(rollup, { date: row => row.month });
  const { rows: pageRollup, controls: rollupControls } = useTablePagination(sortedRollup);
  const cats = Object.keys(byCategory);
  const { rows: pageCats, controls: categoryControls } = useTablePagination(cats);

  return (
    <div className="grid-auto" style={{ ...gridAutoStyle(260, 16), marginBottom: 16 }}>
      {cats.length > 0 && (
        <TableCard rows={cats} title={<h3 className="m-0">By category</h3>}>
          <div className="table-scroll">
            <table>
              <tbody>
                {pageCats.map((cat) => (
                  <RecordRow record={cat} key={cat}>
                    <td>{cat}</td>
                    <td className={byCategory[cat] >= 0 ? 'pill-positive' : 'pill-negative'}>{fmtMoney(byCategory[cat], property.currencyCode)}</td>
                  </RecordRow>
                ))}
              </tbody>
            </table>
          </div>
          {categoryControls}
        </TableCard>
      )}
      {rollup.length > 0 && (
        <TableCard dateSort={dateSort} title={<h3 className="m-0">Monthly rollup</h3>}>
          <div className="table-scroll">
            <table>
              <thead><tr><dateSort.Th rows={rollup} column="date">Month</dateSort.Th><th>Income</th><th>Expense</th><th>Net</th></tr></thead>
              <tbody>
                {pageRollup.map((r) => (
                  <RecordRow record={r} key={r.month}>
                    <td>{r.month}</td>
                    <td>{fmtMoney(r.income, property.currencyCode)}</td>
                    <td>{fmtMoney(r.expense, property.currencyCode)}</td>
                    <td className={r.net >= 0 ? 'pill-positive' : 'pill-negative'}>{fmtMoney(r.net, property.currencyCode)}</td>
                  </RecordRow>
                ))}
              </tbody>
            </table>
          </div>
          {rollupControls}
        </TableCard>
      )}
    </div>
  );
}

function EntriesTab({
  properties,
  selectedIds,
  filters,
  entries,
}: {
  properties: Property[];
  selectedIds: string[];
  filters: TransactionPageFilters;
  entries: RentalEntry[];
}) {
  if (!properties.length) {
    return <p className="text-muted">Add a property first (Properties tab) before logging income/expenses.</p>;
  }

  const scopedProperties = properties.filter((property) => selectedIds.includes(property.id));
  return <div className="stack-lg">
    {scopedProperties.map((property) => <Card key={property.id}>
      <h3 className="mt-0">{property.name} <span className="text-muted">({property.currencyCode})</span></h3>
      <CategoryAndRollup property={property} entries={entries} />
      <EntriesList property={property} filters={filters} />

    </Card>)}
  </div>;
}

/* ============================== Settings ============================== */

// User-reported (2026-08-27, then again 2026-08-28): duplicated the global
// /account hub's own Sync status section — dropped the status text/heading
// here, same fix already applied app-wide (see BankPage.tsx for the
// fullest write-up).
function AccountSection({
  cloudEmpty,
  uploadLocalToCloud,
}: {
  cloudEmpty: boolean;
  uploadLocalToCloud: () => Promise<void>;
}) {
  const entries = useRentalsWorkbookStore((s) => s.workbook.entries);
  const [busy, setBusy] = useState(false);

  if (!firebaseReady || !cloudEmpty) return null;
  return (
    <Card className="mb-md">
      {cloudEmpty && (
        <Notice tone="warning" className="mt-sm">
          <p className="mt-0">No data found in the cloud for this account's Rentals workbook. This won't upload automatically.</p>
          <button
            className="btn secondary"
            disabled={busy}
            onClick={async () => {
              const ok = await confirmDialog(
                'This will overwrite anything currently in the cloud (there is nothing there now, but confirming since this can\'t be undone).',
                `Upload ${entries.length} local entr${entries.length === 1 ? 'y' : 'ies'} to the cloud?`,
              );
              if (!ok) return;
              setBusy(true);
              try {
                await uploadLocalToCloud();
              } catch (e) {
                toast(e instanceof Error ? e.message : 'Something went wrong.');
              } finally {
                setBusy(false);
              }
            }}
          >
            Upload local data to cloud ({entries.length} entries)
          </button>
        </Notice>
      )}
    </Card>
  );
}

// User-requested (2026-09-16): "No need of settings in individual modules!"
// — Default currency and JSON export/import were per-module settings
// duplicating two already-unified hubs: currency is now driven app-wide by
// the Account page's Primary/Secondary/Other ranking (`usePrimaryCurrency`),
// and export/import lives at `/app-data` (Done item 177). Only "Clear all
// data" stays here — a real, destructive, module-scoped action `/app-data`
// has no equivalent for.
function DataManagement() {
  const setWorkbook = useRentalsWorkbookStore((s) => s.setWorkbook);

  const clearAll = async () => {
    const ok = await confirmDialog('This cannot be undone (export a backup first if unsure).', 'Clear all rentals data?');
    if (!ok) return;
    setWorkbook(createEmptyRentalsWorkbook());
    toast('All rentals data cleared.');
  };

  return (
    <Card>
      <h3 className="mt-0">Data management</h3>
      <p className="text-muted" style={{ marginTop: 0 }}>
        Currency preferences live on the <Link to="/account">Account page</Link>; whole-app JSON
        export/import lives on the <Link to="/app-data">Data page</Link>.
      </p>
      <div className="row gap-sm">
        <button className="btn secondary" onClick={clearAll}><TrashIcon size={12} />Clear all data</button>
      </div>
    </Card>
  );
}

function RentalPlansOverview({ propertyIds, filters }: { propertyIds: string[]; filters: TransactionPageFilters }) {
  const dateSort = useDateTableSort();
  const plans = usePlannedRentalsWorkbookStore(state => state.workbook.entries);
  const properties = useRentalsWorkbookStore(state => state.workbook.settings.properties).filter(property => propertyIds.includes(property.id));
  const [editing, setEditing] = useState<PlannedRentalEntry | 'new' | null>(null);
  const [financePlanId,setFinancePlanId] = useState<string | null>(null);
  const [newPropertyId, setNewPropertyId] = useState(propertyIds[0] ?? '');
  const effectiveId = propertyIds.includes(newPropertyId) ? newPropertyId : propertyIds[0] ?? '';
  const ensureSignedIn = useEnsureSignedIn();
  const rows = plans.filter(plan => propertyIds.includes(plan.propertyId) && (!filters.fromDate || plan.date >= filters.fromDate) && (!filters.toDate || plan.date <= filters.toDate) && (filters.category === 'all' || plan.category === filters.category) && (filters.direction === 'all' || (filters.direction === 'in' ? plan.type === 'RENT_INCOME' : plan.type === 'EXPENSE')) && filters.source !== 'statement-import');
  const sortedRows = dateSort.rows(rows, { date: row => row });
  const { rows: pageRows, controls } = useTablePagination(sortedRows);
  const fulfill = async (id: string) => {
    if (!(await ensureSignedIn('Sign in to fulfill this plan.'))) return;
    const plan = usePlannedRentalsWorkbookStore.getState().workbook.entries.find(item => item.id === id);
    if (!plan || plan.executed) return;
    const error=fulfillRentalPlan(id,plan);
    if (error) toast(error);
  };
  return <><button className="btn secondary small" disabled={!properties.length} onClick={() => setEditing('new')}>+ Add plan</button><div className="table-scroll mt-12"><table><thead><tr><dateSort.Th rows={rows} column="date">Date</dateSort.Th><th>Property</th><th>Plan</th><th>Amount</th><th>Status</th><th>Actions</th></tr></thead><tbody>{pageRows.map(plan => <RecordRow onEdit={(!plan.executed) ? () => setEditing(plan) : undefined}    record={plan}  key={plan.id}><td><DateValue value={plan.date} /></td><td>{properties.find(p => p.id === plan.propertyId)?.name}</td><td>{plan.note || plan.category || plan.type}</td><td>{fmtMoney(plan.amount, properties.find(p => p.id === plan.propertyId)?.currencyCode ?? '')}</td><td>{plan.executed ? 'Done' : 'Planned'}</td><td>{!plan.executed && <><button className="btn secondary small" onClick={() => setEditing(plan)}>Edit</button>{' '}<button className="btn secondary small" onClick={() => setFinancePlanId(plan.id)}>Link finance</button>{' '}<button className="btn secondary small" onClick={() => void fulfill(plan.id)}>Mark done</button>{' '}<button className="btn secondary small" onClick={async () => { if (await ensureSignedIn('Sign in to remove this plan.')) usePlannedRentalsWorkbookStore.getState().deleteEntry(plan.id); }}>Remove</button></>}</td></RecordRow>)}</tbody></table>{!rows.length && <p className="text-muted">No plans in this period.</p>}</div>{rows.length ? controls : null}{financePlanId && <FinancePlanEditor reference={{ module:"rentals",id:financePlanId }} onClose={() => setFinancePlanId(null)} />}{editing && <PlanEditorModal title={editing === 'new' ? 'Add rental plan' : 'Edit rental plan'} onClose={() => setEditing(null)}>{editing === 'new' && properties.length > 1 && <Field label="Property"><Select value={effectiveId} onChange={event => setNewPropertyId(event.target.value)}>{properties.map(property => <option key={property.id} value={property.id}>{property.name}</option>)}</Select></Field>}<RentalPlanEditor key={editing === 'new' ? effectiveId : editing.id} propertyId={editing === 'new' ? effectiveId : editing.propertyId} plan={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} /></PlanEditorModal>}</>;
}

export function RentalsPage({
  cloudEmpty,
  uploadLocalToCloud,
}: {
  user: User | null;
  syncStatus: string;
  cloudEmpty: boolean;
  uploadLocalToCloud: () => Promise<void>;
}) {
  const properties = useRentalsWorkbookStore((state) => state.workbook.settings.properties);
  const entries = useRentalsWorkbookStore((state) => state.workbook.entries);
  const categories = useCategoryStore((state) => state.workbook.categories);
  const [params] = useSearchParams();
  const { propertyId } = useParams();
  const navigate=useNavigate();
  const selectedProperty = properties.find(p => p.id === propertyId);
  const [editDetails, setEditDetails] = useState(false);
  const selectedIds = propertyId ? (selectedProperty ? [propertyId] : []) : selectedEntityValues(params, properties.map((item) => item.id));
  const { filters, setFilters, resetFilters, activeCount } = useUrlTransactionFilters();
  const filteredEntries = useMemo(() => filterRentalEntries(entries, filters, categories).filter((entry) => selectedIds.includes(entry.propertyId)), [entries, filters, categories, selectedIds]);
  const filterCategories = useMemo(() => [...new Set(entries.filter((entry) => selectedIds.includes(entry.propertyId)).map((entry) => categoryName(entry.categoryID, categories)))].sort(), [entries, selectedIds, categories]);
  usePageTopBarRightSlot(properties.length ? <TopBarControls><QuickEntitySwitch label="Property" value={propertyId ?? ""} options={[{value:"",label:"All properties"},...properties.filter(p=>p.isActive!==false || p.id===propertyId).map(p=>({value:p.id,label:p.name+" ("+p.currencyCode+")"}))]} onChange={id=>navigate({pathname:id ? `/rentals/${id}` : "/rentals",search:params.toString()})} />
    {!propertyId && <EntityScopeMenu label="Properties" options={properties.map((item) => ({ value: item.id, label: item.name }))} />}
    <TransactionFilterMenu value={filters} categories={filterCategories} activeCount={activeCount} onChange={setFilters} onClear={resetFilters} />
  </TopBarControls> : null);

  return (
    <div className="standard-page">
      <PageHeading back={<BackButton to={propertyId ? "/rentals" : "/net-worth"}>{propertyId ? "All properties" : "Overview"}</BackButton>}><h1 className="pagetitle">{selectedProperty?.name ?? "Rentals"}</h1></PageHeading>
      <p className="text-muted mb-12">
        Rental property income and expenses — recurring rent received and costs (maintenance, property tax,
        management fees) against one or more properties, not discrete buy/sell trades.
      </p>
      {!propertyId && <AddPropertyFab />}
      {selectedProperty && <EntriesFab propertyId={selectedProperty.id} currencyCode={selectedProperty.currencyCode} />}
      {selectedProperty && editDetails && <PropertyDetailModal property={selectedProperty} onClose={() => setEditDetails(false)} />}
      <StandardPageSections sections={[
          { key: 'summary', label: 'Account summary', defaultOpen: true, content: <RentalAccountSummary properties={properties.filter(p => selectedIds.includes(p.id))} entries={entries} visible={filteredEntries} filters={filters} /> },
          ...(propertyId ? [{ key: 'details', label: 'Property details', actions: [{ label: 'Edit property', onClick: () => setEditDetails(true) }], content: <dl><dt>Name</dt><dd>{selectedProperty?.name}</dd><dt>Currency</dt><dd>{selectedProperty?.currencyCode}</dd><dt>Monthly rent</dt><dd>{fmtMoney(selectedProperty?.monthlyRent ?? 0, selectedProperty?.currencyCode ?? '')}</dd><dt>Tenant</dt><dd>{selectedProperty?.tenantName || 'Unspecified'}</dd><dt>Lease</dt><dd>{selectedProperty?.leaseStartDate || 'Unspecified'} to {selectedProperty?.leaseEndDate || 'Open ended'}</dd></dl> }] : [{ key: 'properties', label: 'Properties', content: <PropertiesTab selectedIds={selectedIds} /> }]),
          { table: true, key: 'plans', label: 'Plans', content: <RentalPlansOverview propertyIds={selectedIds} filters={filters} /> },
          { table: true,
            key: 'entries',
            label: 'Income & expenses',
            content: <EntriesTab properties={properties} selectedIds={selectedIds} filters={filters} entries={filteredEntries} />,
          },
          ...(propertyId ? [] : [{ table: true, key: 'import', label: 'Import', content: <ImportTab /> }]),
          { table: true, key: 'analytics', label: 'Analytics', content: <AnalyticsTab selectedIds={selectedIds} entries={filteredEntries} /> },
          ...(propertyId ? [] : [{
            key: 'settings',
            label: 'Settings',
            content: (
              <div>
                <p className="text-muted mt-0">
                  Sign-in, profile, appearance, and a whole-app backup live on the{' '}
                  <Link to="/account">Account page →</Link>. What's below is specific to Rentals.
                </p>
                <AccountSection cloudEmpty={cloudEmpty} uploadLocalToCloud={uploadLocalToCloud} />
                <DataManagement />
              </div>
            ),
          }]),
        ]}
      />
    </div>
  );
}

function PropertyFormFields({ property: lease, onChange: setLease }: { property: Property; onChange: (property: Property) => void }) {
  const currencyOptions = useEnabledCurrencies(lease.currencyCode);
  return <>      <h4 style={{ margin: '0 0 8px' }}>Property details</h4>
      <div className="row gap-sm mb-sm">
        <Field label="Name">
          <TextInput value={lease.name} onChange={(e) => setLease({ ...lease, name: e.target.value })} />
        </Field>
        <Field label="Currency">
          <Select value={lease.currencyCode} onChange={(e) => setLease({ ...lease, currencyCode: e.target.value })}>
            {currencyOptions.map((c) => <option key={c.code} value={c.code}>{c.code}</option>)}
          </Select>
        </Field>
        <Field label="Purchase price (optional)">
          <TextInput type="number" step="0.01" value={lease.purchasePrice ?? ''} onChange={(e) => setLease({ ...lease, purchasePrice: e.target.value === '' ? undefined : Number(e.target.value) })} />
        </Field>
      </div>
      <h4 style={{ margin: '0 0 8px' }}>Lease &amp; tenant details</h4>
      <div className="row gap-sm mb-sm">
        <Field label="Monthly rent">
          <TextInput type="number" step="0.01" value={lease.monthlyRent ?? ''} onChange={(e) => setLease({ ...lease, monthlyRent: e.target.value === '' ? undefined : Number(e.target.value) })} />
        </Field>
        <Field label="Cycle start day (1-31)">
          <TextInput type="number" min={1} max={31} value={lease.cycleStartDay ?? ''} onChange={(e) => setLease({ ...lease, cycleStartDay: e.target.value === '' ? undefined : Number(e.target.value) })} />
        </Field>
        <Field label="Lease start">
          <TextInput type="date" value={lease.leaseStartDate ?? ''} onChange={(e) => setLease({ ...lease, leaseStartDate: e.target.value || undefined })} />
        </Field>
        <Field label="Lease end (optional)">
          <TextInput type="date" value={lease.leaseEndDate ?? ''} onChange={(e) => setLease({ ...lease, leaseEndDate: e.target.value || undefined })} />
        </Field>
      </div>
      <div className="row gap-sm mb-sm">
        <Field
          label="Collection cycle (optional)"
          title="Opts this property into the separate rent-collection proposal below — pick how often rent is actually collected."
        >
          <Select value={lease.collectionCycle ?? ''} onChange={(e) => setLease({ ...lease, collectionCycle: (e.target.value || undefined) as Property['collectionCycle'] })}>
            <option value="">— Not set —</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
            <option value="annual">Annual</option>
          </Select>
        </Field>
        <Field
          label="Last collection date"
          title="When rent was last actually collected — the next proposal below is computed one cycle forward from this date (falls back to Lease start if left blank)."
        >
          <TextInput type="date" value={lease.lastCollectionDate ?? ''} onChange={(e) => setLease({ ...lease, lastCollectionDate: e.target.value || undefined })} />
        </Field>
      </div>
      <div className="row gap-sm mb-sm">
        <Field label="Tenant name">
          <TextInput value={lease.tenantName ?? ''} onChange={(e) => setLease({ ...lease, tenantName: e.target.value })} />
        </Field>
        <Field label="Tenant contact">
          <TextInput value={lease.tenantContact ?? ''} onChange={(e) => setLease({ ...lease, tenantContact: e.target.value })} />
        </Field>
        <ToggleChip checked={!!lease.utilitiesIncluded} onChange={next => setLease({ ...lease, utilitiesIncluded: next })}  label={<>Utilities included in rent
        </>} />
      </div>
      <div className="row" style={{ gap: 8, marginBottom: 12 }}>
        <Field label="Security deposit">
          <TextInput type="number" step="0.01" value={lease.securityDeposit ?? ''} onChange={(e) => setLease({ ...lease, securityDeposit: e.target.value === '' ? undefined : Number(e.target.value) })} />
        </Field>
        <Field label="Deposit type">
          <Select value={lease.securityDepositType ?? ''} onChange={(e) => setLease({ ...lease, securityDepositType: (e.target.value || undefined) as Property['securityDepositType'] })}>
            <option value="">—</option>
            <option value="cash">Cash</option>
            <option value="cheque">Cheque</option>
            <option value="bank_transfer">Bank transfer</option>
            <option value="other">Other</option>
          </Select>
        </Field>
        <Field label="Deposit date">
          <TextInput type="date" value={lease.securityDepositDate ?? ''} onChange={(e) => setLease({ ...lease, securityDepositDate: e.target.value || undefined })} />
        </Field>
        <ToggleChip checked={!!lease.securityDepositReturned} onChange={next => setLease({ ...lease, securityDepositReturned: next })}  label={<>Deposit returned
        </>} />
      </div>
</>;
}
