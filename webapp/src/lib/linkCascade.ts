import { toast } from '../components/Toast';
import { confirmDialog } from '../components/ConfirmDialog';
import { linkedEditChoiceDialog, type LinkedEditChoice } from '../components/LinkedEditChoiceDialog';
import { useBankWorkbookStore } from '../store/bankWorkbookStore';
import { useCashWorkbookStore } from '../store/cashWorkbookStore';
import { useCreditCardWorkbookStore } from '../store/creditCardWorkbookStore';
import { useEMIWorkbookStore } from '../store/emiWorkbookStore';
import { useFundsWorkbookStore } from '../store/fundsWorkbookStore';
import { useInterEntityTransfersStore } from '../store/interEntityTransfersStore';
import { usePersonalLoansWorkbookStore } from '../store/personalLoansWorkbookStore';
import { usePSXWorkbookStore } from '../store/psxWorkbookStore';
import { useRentalsWorkbookStore } from '../store/rentalsWorkbookStore';
import { useWorkbookStore } from '../store/workbookStore';
import { isIndependentInstallmentLink, LINK_MODULE_LABELS, type InterEntityTransfer, type InterEntityTransferInput, type LinkModule, type LinkSideConfig } from '../types/interEntityTransfer';
import { buildLinkedRecords, type LinkSideRecord } from './interEntityLink';
import { defaultTimeForDate, defaultTimezoneForCurrency } from './datetime';

/** Dispatches a side record into the module store it belongs to. Shared by
 * the Transfers page (create/edit/delete a link) and every native module's
 * own delete handler (`confirmAndDeleteLinkable` below), so both paths
 * cascade a linked record's deletion identically. */
export function dispatchAdd(side: LinkSideRecord) {
  switch (side.module) {
    case 'cash': return useCashWorkbookStore.getState().addEntry(side.record);
    case 'bank': return useBankWorkbookStore.getState().addTransaction(side.record);
    case 'qse': return useWorkbookStore.getState().addTransfer(side.record);
    case 'psx': return usePSXWorkbookStore.getState().addTransfer(side.record);
    case 'funds': return useFundsWorkbookStore.getState().addTransfer(side.record);
    case 'rentals': return useRentalsWorkbookStore.getState().addEntry(side.record);
    case 'personalLoans': return usePersonalLoansWorkbookStore.getState().addRepayment(side.record);
    case 'emi': return useEMIWorkbookStore.getState().addRepayment(side.record);
    case 'creditCard': return useCreditCardWorkbookStore.getState().addTransaction(side.record);
  }
}

export function dispatchUpdate(side: LinkSideRecord) {
  switch (side.module) {
    case 'cash': return useCashWorkbookStore.getState().updateEntry(side.record.id, side.record);
    case 'bank': return useBankWorkbookStore.getState().updateTransaction(side.record.id, side.record);
    case 'qse': return useWorkbookStore.getState().updateTransfer(side.record.id, side.record);
    case 'psx': return usePSXWorkbookStore.getState().updateTransfer(side.record.id, side.record);
    case 'funds': return useFundsWorkbookStore.getState().updateTransfer(side.record.id, side.record);
    case 'rentals': return useRentalsWorkbookStore.getState().updateEntry(side.record.id, side.record);
    case 'personalLoans': return usePersonalLoansWorkbookStore.getState().updateRepayment(side.record.id, side.record);
    case 'emi': return useEMIWorkbookStore.getState().updateRepayment(side.record.id, side.record);
    case 'creditCard': return useCreditCardWorkbookStore.getState().updateTransaction(side.record.id, side.record);
  }
}

export function dispatchRemove(module: LinkModule, id: string) {
  switch (module) {
    case 'cash': return useCashWorkbookStore.getState().deleteEntry(id);
    case 'bank': return useBankWorkbookStore.getState().deleteTransaction(id);
    case 'qse': return useWorkbookStore.getState().deleteTransfer(id);
    case 'psx': return usePSXWorkbookStore.getState().deleteTransfer(id);
    case 'funds': return useFundsWorkbookStore.getState().deleteTransfer(id);
    case 'rentals': return useRentalsWorkbookStore.getState().deleteEntry(id);
    case 'personalLoans': return usePersonalLoansWorkbookStore.getState().deleteRepayment(id);
    case 'emi': return useEMIWorkbookStore.getState().deleteRepayment(id);
    case 'creditCard': return useCreditCardWorkbookStore.getState().deleteTransaction(id);
  }
}

/** Fill absent exchange fees from user settings; explicit zero stays zero. */
export function resolveTransferSide(cfg: LinkSideConfig, direction: 'in' | 'out', recordId?: string): LinkSideConfig {
  if (!['qse', 'psx', 'funds'].includes(cfg.module)) return cfg;
  const workbook = cfg.module === 'qse' ? useWorkbookStore.getState().workbook : cfg.module === 'psx' ? usePSXWorkbookStore.getState().workbook : useFundsWorkbookStore.getState().workbook;
  const profileSettings = cfg.module === 'qse'
    ? useWorkbookStore.getState().workbook.brokerProfiles?.find((item) => item.id === cfg.ref)?.settings
    : cfg.module === 'psx'
      ? usePSXWorkbookStore.getState().workbook.brokerProfiles?.find((item) => item.id === cfg.ref)?.settings
      : undefined;
  const profileTransfer = recordId && cfg.module === 'qse'
    ? useWorkbookStore.getState().workbook.brokerProfiles?.flatMap((item) => item.data?.transfers ?? []).find((row) => row.id === recordId)
    : recordId && cfg.module === 'psx'
      ? usePSXWorkbookStore.getState().workbook.brokerProfiles?.flatMap((item) => item.data?.transfers ?? []).find((row) => row.id === recordId)
      : undefined;
  const existing = recordId ? workbook.transfers.find(row => row.id === recordId) ?? profileTransfer : undefined;
  const settings = profileSettings ?? workbook.settings;
  const defaultFee = direction === 'in' && 'depositFee' in settings ? Number(settings.depositFee) || 0 : 0;
  return { ...cfg, ...(cfg.module === 'funds' ? { currencyCode: cfg.currencyCode ?? existing?.currencyCode ?? (recordId ? useFundsWorkbookStore.getState().workbook.settings.legacyTransferCurrency : undefined) ?? useFundsWorkbookStore.getState().workbook.settings.defaultCurrency } : {}), fee: existing?.fee ?? cfg.fee ?? defaultFee };
}
function resolveTransferInput(input: InterEntityTransferInput, link?: InterEntityTransfer): InterEntityTransferInput {
  const timezone = input.timezone ?? defaultTimezoneForCurrency(resolveSideCurrency(input.from) ?? resolveSideCurrency(input.to) ?? 'USD');
  return { ...input, time: input.time ?? defaultTimeForDate(input.date, timezone), timezone, from: resolveTransferSide(input.from, 'out', link?.fromRecordId), to: resolveTransferSide(input.to, 'in', link?.toRecordId) };
}
export function getLinkedSideRecord(cfg: LinkSideConfig, id: string): LinkSideRecord['record'] | undefined {
  switch (cfg.module) {
    case 'bank': return useBankWorkbookStore.getState().workbook.transactions.find(row => row.id === id);
    case 'cash': return useCashWorkbookStore.getState().workbook.entries.find(row => row.id === id);
    case 'qse': { const wb = useWorkbookStore.getState().workbook; return wb.transfers.find(row => row.id === id) ?? wb.brokerProfiles?.flatMap((p) => p.data?.transfers ?? []).find(row => row.id === id); }
    case 'psx': { const wb = usePSXWorkbookStore.getState().workbook; return wb.transfers.find(row => row.id === id) ?? wb.brokerProfiles?.flatMap((p) => p.data?.transfers ?? []).find(row => row.id === id); }
    case 'funds': return useFundsWorkbookStore.getState().workbook.transfers.find(row => row.id === id);
    case 'rentals': return useRentalsWorkbookStore.getState().workbook.entries.find(row => row.id === id);
    case 'personalLoans': return usePersonalLoansWorkbookStore.getState().workbook.repayments.find(row => row.id === id);
    case 'emi': return useEMIWorkbookStore.getState().workbook.repayments.find(row => row.id === id);
    case 'creditCard': return useCreditCardWorkbookStore.getState().workbook.transactions.find(row => row.id === id);
  }
}

/** Creates a linked transfer's two side records + the link record itself.
 * Code-review finding (PR #2): the three writes below aren't a real
 * database transaction — there's no way to make a client-only app with
 * per-store in-memory updates + independently-debounced Firebase pushes
 * genuinely atomic. What this *can* do, and does: if a later write throws,
 * it rolls back every side record already written rather than leaving a
 * one-sided (or, per Sourcery's follow-up review, a written-but-unlinked)
 * orphan and reporting success. In practice none of the store actions here
 * throw synchronously (persistence failures are caught and logged inside
 * each store, not surfaced) — this is defense-in-depth for if that ever
 * changes, not a claim of full transactional safety.
 *
 * Sourcery finding (2026-08-23, follow-up review on PR #2): the original
 * version only tracked `fromModule`, so if the link-record write threw
 * *after* both side records had already been written successfully, the
 * catch block rolled back `from` but left `to` orphaned. Fixed by tracking
 * both written sides and rolling back whichever ones actually succeeded,
 * in every failure case — including a failure at the final link-store
 * write. */
export function createLinkedTransfer(input: InterEntityTransferInput): { link: InterEntityTransfer } | { error: string } {
  const ids = { linkId: crypto.randomUUID(), fromRecordId: crypto.randomUUID(), toRecordId: crypto.randomUUID() };
  const written: { module: LinkSideRecord['module']; id: string }[] = [];
  try {
    const { from, to, link } = buildLinkedRecords(resolveTransferInput(input), ids);
    dispatchAdd(from);
    written.push({ module: from.module, id: ids.fromRecordId });
    dispatchAdd(to);
    written.push({ module: to.module, id: ids.toRecordId });
    useInterEntityTransfersStore.getState().addEntry(link);
    return { link };
  } catch (e) {
    for (const side of written) {
      try {
        dispatchRemove(side.module, side.id);
      } catch {
        // Best-effort rollback — if this also fails there's nothing more
        // to do client-side; the error below still surfaces to the user.
      }
    }
    return { error: e instanceof Error ? e.message : 'Failed to create the linked transfer.' };
  }
}

/** Attach a new counterpart to a reviewed native record, retaining its identity
 * and module-specific metadata. Restore the original on a failed local write. */
function restoreWorkbook<T>(state: { workbook: T; setWorkbook: (workbook: T) => void }) {
  return () => state.setWorkbook(state.workbook);
}

const captureLinkWorkbook = {
  cash: () => restoreWorkbook(useCashWorkbookStore.getState()),
  bank: () => restoreWorkbook(useBankWorkbookStore.getState()),
  creditCard: () => restoreWorkbook(useCreditCardWorkbookStore.getState()),
  qse: () => restoreWorkbook(useWorkbookStore.getState()),
  psx: () => restoreWorkbook(usePSXWorkbookStore.getState()),
  funds: () => restoreWorkbook(useFundsWorkbookStore.getState()),
  rentals: () => restoreWorkbook(useRentalsWorkbookStore.getState()),
  personalLoans: () => restoreWorkbook(usePersonalLoansWorkbookStore.getState()),
  emi: () => restoreWorkbook(useEMIWorkbookStore.getState()),
};

export function linkExistingTransfer(
  input: InterEntityTransferInput,
  existing: LinkSideRecord,
  existingIsFrom: boolean,
  existingCounterpart?: LinkSideRecord,
): { link: InterEntityTransfer } | { error: string } {
  const side = existingIsFrom ? input.from : input.to;
  const id = existing.record.id;
  if (side.module !== existing.module) return { error: 'The original finance changed. Reopen the editor.' };
  if (findLinkForRecord(existing.module, id)) return { error: 'This record is already linked. Reopen the editor.' };
  if (JSON.stringify(getLinkedSideRecord(side, id)) !== JSON.stringify(existing.record)) {
    return { error: 'This record changed. Reopen the editor.' };
  }
  const peerSide = existingIsFrom ? input.to : input.from;
  if (existingCounterpart && (existingCounterpart.module !== peerSide.module ||
      findLinkForRecord(peerSide.module, existingCounterpart.record.id) ||
      JSON.stringify(getLinkedSideRecord(peerSide, existingCounterpart.record.id)) !== JSON.stringify(existingCounterpart.record))) {
    return { error: 'The other record changed or became linked. Review it again.' };
  }
  const peerId = existingCounterpart?.record.id ?? crypto.randomUUID();
  const ids = { linkId: crypto.randomUUID(), fromRecordId: existingIsFrom ? id : peerId, toRecordId: existingIsFrom ? peerId : id };
  const rollback = [captureLinkWorkbook[input.from.module](), captureLinkWorkbook[input.to.module](),
    restoreWorkbook(useInterEntityTransfersStore.getState())];
  try {
    const built = buildLinkedRecords(resolveTransferInput(input), ids);
    const own = existingIsFrom ? built.from : built.to;
    const counterpart = existingIsFrom ? built.to : built.from;
    if (existingCounterpart) {
      const record = existingCounterpart.record;
      const magnitude = 'gross' in record ? record.gross : Math.abs(record.amount);
      if (magnitude !== (existingIsFrom ? input.toAmount : input.fromAmount) ||
          ('isDeposit' in record && record.isDeposit !== existingIsFrom) ||
          ('accountId' in record && record.accountId !== peerSide.ref) ||
          ('currencyCode' in record && peerSide.currencyCode && record.currencyCode !== peerSide.currencyCode)) {
        throw new Error('The selected counterpart has a different amount, direction or account. Review both sides.');
      }
    }
    if ('isPending' in existing.record && existing.record.isPending) {
      if (['creditCard', 'emi'].includes(counterpart.module)) throw new Error('This finance requires a settled funding record.');
      Object.assign(counterpart.record, { isPending: true });
    }
    dispatchUpdate({ ...own, record: { ...existing.record, ...own.record,
      ...('source' in existing.record ? { source: existing.record.source } : {}),
    } } as LinkSideRecord);
    if (!existingCounterpart) dispatchAdd(counterpart);
    useInterEntityTransfersStore.getState().addEntry(built.link);
    return { link: built.link };
  } catch (error) {
    for (const restore of rollback) restore();
    return { error: error instanceof Error ? error.message : 'Could not link the existing record.' };
  }
}

const installmentEditMessage = 'This installment receipt and its funding transaction must be corrected together.';

export function updateLinkedTransfer(
  input: InterEntityTransferInput,
  link: InterEntityTransfer,
): { link: InterEntityTransfer } | { error: string } {
  if (isIndependentInstallmentLink(link)) return { error: installmentEditMessage };
  const ids = { linkId: link.id, fromRecordId: link.fromRecordId, toRecordId: link.toRecordId };
  const resolved = resolveTransferInput(input);
  const fromSide = resolveTransferSide(input.from, 'out', link.fromRecordId);
  const toSide = resolveTransferSide(input.to, 'in', link.toRecordId);
  const rollback = [captureLinkWorkbook[input.from.module](), captureLinkWorkbook[input.to.module](),
    restoreWorkbook(useInterEntityTransfersStore.getState())];
  const { from, to, link: updated } = buildLinkedRecords({ ...resolved,
    from: { ...fromSide, ...input.from, ...(input.from.module === 'funds' && !input.from.currencyCode ? { currencyCode: fromSide.currencyCode } : {}) },
    to: { ...toSide, ...input.to, ...(input.to.module === 'funds' && !input.to.currencyCode ? { currencyCode: toSide.currencyCode } : {}) },
  }, ids);
  try {
    for (const side of [from, to]) {
      const config = side === from ? input.from : input.to;
      const original = getLinkedSideRecord(config, side.record.id);
      dispatchUpdate({ ...side, record: { ...original, ...side.record,
        ...(original && 'source' in original ? { source: original.source } : {}),
      } } as LinkSideRecord);
    }
    useInterEntityTransfersStore.getState().updateEntry(link.id, updated);
  } catch (e) {
    for (const restore of rollback) restore();
    return { error: e instanceof Error ? e.message : 'Failed to update the linked transfer.' };
  }
  return { link: updated };
}

/** Removes both side records and the link record itself. Used by the
 * Transfers page's own delete action and by `confirmAndDeleteLinkable`
 * below, so deleting either side from its native module cascades exactly
 * like deleting it from the Transfers page does. */
export function deleteLinkCascade(link: InterEntityTransfer) {
  if (isIndependentInstallmentLink(link)) throw new Error(installmentEditMessage);
  dispatchRemove(link.from.module, link.fromRecordId);
  dispatchRemove(link.to.module, link.toRecordId);
  useInterEntityTransfersStore.getState().deleteEntry(link.id);
}

/** Finds the link (if any) that owns a given module's record — used so a
 * native module's own delete button can detect it's about to remove one
 * side of a linked transfer. */
export function findLinkForRecord(module: LinkModule, recordId: string): InterEntityTransfer | undefined {
  return useInterEntityTransfersStore
    .getState()
    .workbook.entries.find(
      (l) => (l.from.module === module && l.fromRecordId === recordId) || (l.to.module === module && l.toRecordId === recordId),
    );
}

/** `Finance.isLinked`'s only correct source: computed live from the real
 * link store, never a second persisted copy of the same fact (a stored
 * boolean could silently go stale the moment a link is created or removed
 * elsewhere in the app — see `types/finance.ts`'s file-level comment). */
export function hasIndependentInstallmentLinks(module: 'bank' | 'creditCard' | 'emi', entityId: string): boolean {
  return useInterEntityTransfersStore.getState().workbook.entries.some(link =>
    isIndependentInstallmentLink(link) && (module === 'emi'
      ? link.to.ref === entityId
      : link.from.module === module && link.from.ref === entityId));
}

export function isRecordLinked(module: LinkModule, recordId: string): boolean {
  return !!findLinkForRecord(module, recordId);
}

/** README item 27's known remaining gap, now closed at the "honest warning"
 * level (not full propagation — see the reasoning below): editing a linked
 * record's amount/date directly in its native module doesn't update the
 * other side or the link record, and silently letting that happen was the
 * actual gap. Auto-propagating the edit isn't safe to do blindly either —
 * `InterEntityTransferInput.fromAmount`/`toAmount` are independently
 * entered specifically because a cross-currency link has no live FX rate
 * to derive one side from the other, so "just copy the new amount to the
 * other side" would be wrong for exactly the links most likely to need
 * this warning. Call this before saving a native edit to a record that
 * might be linked; if it returns false, the caller should abort the save.
 *
 * Kept as a plain yes/no gate for the one remaining caller
 * (`EMIPage.tsx`'s `applyBigEmi`, a loop over potentially many months at
 * once) where popping the full `resolveLinkedEdit` three-way choice
 * per-iteration would mean stacking several sequential modals for one
 * batch action — every single-record edit flow uses `resolveLinkedEdit`
 * below instead. */
export async function warnIfLinked(module: LinkModule, id: string): Promise<boolean> {
  const link = findLinkForRecord(module, id);
  if (!link) return true;
  if (isIndependentInstallmentLink(link)) { toast(installmentEditMessage); return false; }
  const otherModule = link.from.module === module ? link.to.module : link.from.module;
  const confirmed = await confirmDialog(
    `This entry is linked to a transfer with ${LINK_MODULE_LABELS[otherModule]}. Editing it here updates only this side — the other side and the link record won't change to match.`,
    'Edit this linked entry anyway?',
  );
  return confirmed && findLinkForRecord(module, id) === link;
}

/** User-reported (2026-09-11): the old `warnIfLinked` confirm dialog told
 * the user to "use the Transfers page instead for a fully-synced edit" —
 * but the standalone Transfers page was removed app-wide (README Done item
 * 216) in favor of an app-wide FAB + shared popup, so that instruction
 * pointed at a page that no longer exists. Every single-record edit flow
 * (as opposed to `applyBigEmi`'s batch loop, which still uses the plain
 * `warnIfLinked` gate above) now calls this instead: it offers the actual
 * fully-synced option right there — `'both'` — rather than sending the
 * user somewhere that doesn't exist. Returns `'this'` immediately (no
 * dialog) when the record isn't linked at all. */
export async function resolveLinkedEdit(module: LinkModule, id: string): Promise<LinkedEditChoice> {
  const link = findLinkForRecord(module, id);
  if (!link) return 'this';
  if (isIndependentInstallmentLink(link)) { toast(installmentEditMessage); return 'cancel'; }
  const otherModule = link.fromRecordId === id ? link.to.module : link.from.module;
  const choice = await linkedEditChoiceDialog(LINK_MODULE_LABELS[otherModule]);
  if (choice === 'cancel' || findLinkForRecord(module, id) === link) return choice;
  toast('This link changed. Review it again before editing.');
  return 'cancel';
}

/** Same currency-lookup `useSideCurrency` (`features/transfers/pages/
 * TransferLinksPage.tsx`) does, but as a plain `.getState()` read instead
 * of a hook — this runs from inside an imperative save handler, not a
 * component render, so it can't call a hook. Not reused directly from that
 * file to avoid a real import cycle: `TransferLinksPage.tsx` imports
 * `AddAccountForm`/`AddLoanForm`/etc. from `BankPage.tsx`/`EMIPage.tsx`/
 * `PersonalLoansPage.tsx`/`RentalsPage.tsx`, and every one of those already
 * imports from this file — so this file importing back from
 * `TransferLinksPage.tsx` would close the loop. The switch itself is small
 * enough that duplicating it here is safer than untangling that cycle. */
export function resolveSideCurrency(cfg: LinkSideConfig): string | null {
  switch (cfg.module) {
    case 'cash': return cfg.currencyCode || useCashWorkbookStore.getState().workbook.settings.defaultCurrency;
    case 'bank': return useBankWorkbookStore.getState().workbook.settings.accounts.find((a) => a.id === cfg.ref)?.currencyCode ?? null;
    case 'qse': {
      const workbook = useWorkbookStore.getState().workbook;
      return workbook.brokerProfiles?.find((profile) => profile.id === cfg.ref)?.settings.currency ?? workbook.settings.currency;
    }
    case 'psx': {
      const workbook = usePSXWorkbookStore.getState().workbook;
      return workbook.brokerProfiles?.find((profile) => profile.id === cfg.ref)?.settings.currency ?? workbook.settings.currency;
    }
    case 'funds': return cfg.currencyCode || useFundsWorkbookStore.getState().workbook.settings.defaultCurrency;
    case 'rentals': return useRentalsWorkbookStore.getState().workbook.settings.properties.find((p) => p.id === cfg.ref)?.currencyCode ?? null;
    case 'personalLoans': return usePersonalLoansWorkbookStore.getState().workbook.loans.find((l) => l.id === cfg.ref)?.currencyCode ?? null;
    case 'emi': return useEMIWorkbookStore.getState().workbook.entries.find((l) => l.id === cfg.ref)?.currencyCode ?? null;
    case 'creditCard': return useCreditCardWorkbookStore.getState().workbook.cards.find((c) => c.id === cfg.ref)?.currencyCode ?? null;
  }
}

/** Propagates an edited date/amount/note to the OTHER side of a linked
 * record, plus the link record itself — the actual mechanics behind
 * `resolveLinkedEdit`'s `'both'` choice. Deliberately does NOT re-dispatch
 * an update for `module`/`id`'s own side (the side being natively edited):
 * the caller already saves that side through its own normal
 * `updateEntry`/`updateTransaction`/etc. call, which preserves every
 * module-specific field (Pending flag, time/timezone, category, PSX's fee
 * override, ...) — re-deriving that side from `buildSideRecord` here too
 * would silently reset every one of those back to `buildSideRecord`'s own
 * bare-minimum shape (e.g. a QSE/PSX/Funds `Transfer`'s `fee` would get
 * clobbered back to 0, since `buildSideRecord` always writes `fee: 0`).
 *
 * `amount` is a magnitude (matching `fromAmount`/`toAmount`'s own
 * always-positive convention). When both sides genuinely share a currency,
 * "both sides" means exactly that — the new amount is mirrored onto BOTH
 * `fromAmount` and `toAmount`, on the theory that the user picking this
 * option is a deliberate "yes, keep them equal" choice, not a silent
 * assumption of the kind `InterEntityTransferInput`'s own doc comment
 * warns against. When the currencies differ (or either side's currency
 * can't be resolved, e.g. a picker referencing a since-deleted account),
 * mirroring the raw number would be wrong (100 USD isn't 100 PKR) — same
 * "independently entered, no live FX rate" rule that field's comment
 * documents — so only the side actually being edited gets the new amount,
 * the other side's own (presumably already-converted) figure is left
 * alone, and the returned `message` says so instead of claiming a full
 * sync that didn't happen. */
export function propagateLinkedEdit(
  module: LinkModule,
  id: string,
  changes: { date?: string; time?: string; timezone?: string; amount?: number; note?: string; categoryID?: string; direction?: 'in' | 'out' },
): { error?: string; message?: string } {
  const link = findLinkForRecord(module, id);
  if (!link) return {};
  if (isIndependentInstallmentLink(link)) return { error: installmentEditMessage };

  const wasFromSide = link.fromRecordId === id;
  // For money-pool modules, OUT means this record is the link's from side
  // and IN means it is the to side. Rentals is deliberately inverted by
  // buildSideRecord: rent income lives on the link's from side and an
  // expense on its to side. If a native edit flips direction and the user
  // chooses "both sides", rotate the link itself so the peer record gets
  // the opposite direction instead of ending up with the same direction.
  const wantsFromSide =
    changes.direction === undefined
      ? wasFromSide
      : module === 'rentals'
        ? changes.direction === 'in'
        : changes.direction === 'out';
  const swapSides = wantsFromSide !== wasFromSide;

  const fromCfg = swapSides ? link.to : link.from;
  const toCfg = swapSides ? link.from : link.to;
  const fromRecordId = swapSides ? link.toRecordId : link.fromRecordId;
  const toRecordId = swapSides ? link.fromRecordId : link.toRecordId;
  let fromAmount = swapSides ? link.toAmount : link.fromAmount;
  let toAmount = swapSides ? link.fromAmount : link.toAmount;
  let message: string | undefined;

  if (changes.amount !== undefined) {
    const fromCurrency = resolveSideCurrency(fromCfg);
    const toCurrency = resolveSideCurrency(toCfg);
    if (fromCurrency && toCurrency && fromCurrency === toCurrency) {
      fromAmount = changes.amount;
      toAmount = changes.amount;
    } else {
      if (wantsFromSide) fromAmount = changes.amount;
      else toAmount = changes.amount;
      message = "Entry updated — the linked entry's currency differs, so only the date/direction synced; its own amount is unchanged.";
    }
  }

  const input: InterEntityTransferInput = {
    date: changes.date ?? link.date,
    fromAmount,
    toAmount,
    from: resolveTransferSide(fromCfg, 'out', fromRecordId),
    to: resolveTransferSide(toCfg, 'in', toRecordId),
    time: changes.time ?? link.time,
    timezone: changes.timezone ?? link.timezone,
    categoryID: changes.categoryID !== undefined ? changes.categoryID : link.categoryID,
    note: changes.note !== undefined ? changes.note : link.note,
    rateSource: link.rateSource,
  };

  try {
    const ids = { linkId: link.id, fromRecordId, toRecordId };
    const { from, to, link: updatedLink } = buildLinkedRecords(input, ids);
    const otherSide = from.record.id === id ? to : to.record.id === id ? from : null;
    if (!otherSide) throw new Error('Linked transfer record IDs no longer match this entry.');
    dispatchUpdate(otherSide);
    useInterEntityTransfersStore.getState().updateEntry(link.id, updatedLink);
    return { message };
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Failed to update the linked entry.' };
  }
}

/** Code-review finding (PR #2): deleting a linked record directly from its
 * native module (Cash's ledger, Bank's transactions, QSE/PSX transfers,
 * Rentals entries) used to just remove that one row, leaving the link
 * record pointing at a now-missing id and the *other* side still present
 * — a silent orphan. Every native delete button should call this instead
 * of confirming+deleting directly: if the record isn't part of a link,
 * behavior is unchanged; if it is, the confirm dialog says so and, if
 * confirmed, cascades the delete to both sides + the link record, exactly
 * like deleting from the Transfers page does — never a one-sided delete
 * from either entry point.
 *
 * *Editing* (not deleting) a linked record's amount/date directly in its
 * native module used to just silently update this side only — fixed
 * (2026-09-11) by letting the user choose, right there, whether to also
 * sync the other side: every single-record native edit form calls
 * `resolveLinkedEdit` before saving and, if the user picks "both sides",
 * `propagateLinkedEdit` right after — see both functions' own comments for
 * why full auto-propagation isn't always safe to do blindly (a
 * cross-currency link's amount, in particular) even when the user does
 * ask for it. */
export async function confirmAndDeleteLinkable(module: LinkModule, id: string, plainDelete: () => void): Promise<void> {
  const link = findLinkForRecord(module, id);
  if (!link) {
    if (await confirmDialog('This cannot be undone.', 'Delete this entry?')) {
      if (findLinkForRecord(module, id)) return toast('This entry became linked. Review it again before deleting.');
      plainDelete();
    }
    return;
  }
  if (isIndependentInstallmentLink(link)) { toast(installmentEditMessage); return; }
  const otherModule = link.from.module === module ? link.to.module : link.from.module;
  const ok = await confirmDialog(
    `This entry is part of a linked transfer with ${LINK_MODULE_LABELS[otherModule]} — deleting it here also removes the linked record on the other side and the link itself. This cannot be undone.`,
    'Delete this linked entry?',
  );
  if (!ok) return;
  if (findLinkForRecord(module, id) !== link) return toast('This link changed. Review it again before deleting.');
  deleteLinkCascade(link);
}
