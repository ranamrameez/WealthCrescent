import { beforeEach, expect, it, vi } from 'vitest';
import type { PendingPaymentPlan } from '../../lib/calc/pendingPayment';
import { beginWorkbookMaintenance } from '../../lib/firebase/workbookMaintenance';

const mocks = vi.hoisted(() => ({
  auth: { currentUser: { uid: 'owner' } as { uid: string } | null },
  transaction: vi.fn(),
}));
vi.mock('firebase/database', () => ({ ref: (_db: unknown, path: string) => path, runTransaction: mocks.transaction }));
vi.mock('../../lib/firebase/client', () => ({ auth: mocks.auth, db: {}, firebaseReady: true }));

import { createPendingPayment, settlePendingPayment, voidPendingPayment } from './pendingPaymentService';

const date = '2028-02-29';
const now = new Date('2028-02-29T12:00:00Z');
const cash: Extract<PendingPaymentPlan, { module: 'cash' }> = {
  module: 'cash',
  plan: { id: 'bill./weekly', date: '2028-01-31', amount: 25, currencyCode: 'USD', groupId: 'utilities', type: 'OUT',
    recurrence: { cycle: 'monthly', startDate: '2028-01-31' } },
};
const bank: Extract<PendingPaymentPlan, { module: 'bank' }> = {
  module: 'bank',
  plan: { id: 'bank-bill', date, accountId: 'checking', amount: -40, description: 'Water' },
};

function fixture() {
  return { plannedCash: { entries: [cash.plan] }, plannedBank: { entries: [bank.plan] },
    bank: { settings: { accounts: [{ id: 'checking', currencyCode: 'USD', isActive: true }] } }, preferences: { theme: 'dark' } };
}

function transactionFor(initial: unknown) {
  let cloud = structuredClone(initial);
  mocks.transaction.mockImplementation(async (_path, update) => {
    expect(update(null)).toBeNull();
    const next = update(structuredClone(cloud));
    if (next !== undefined) cloud = next;
    return { committed: next !== undefined, snapshot: { val: () => structuredClone(cloud) } };
  });
  return () => cloud;
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.auth.currentUser = { uid: 'owner' };
});

it('writes one pending native record and its history without completing the open recurrence', async () => {
  const read = transactionFor(fixture());
  const first = await createPendingPayment('owner', cash, date, now);
  expect(mocks.transaction).toHaveBeenCalledWith('users/owner', expect.any(Function), { applyLocally: false });
  expect(read()).toMatchObject({
    ...fixture(),
    cash: { entries: [{ id: first.id, serialNumber: 1, amount: 25, date, isDeposit: false, isPending: true,
      planLink: { module: 'cash', planId: cash.plan.id, occurrenceDate: date, groupId: 'utilities' } }] },
    paymentExecutions: [{ id: first.id, module: 'cash', planId: cash.plan.id, occurrenceDate: date, createdAt: now.toISOString() }],
  });
  const saved = read();
  await expect(createPendingPayment('owner', cash, date, now)).resolves.toEqual(first);
  expect(read()).toEqual(saved);
});

it('replays a concurrent Bank attempt and preserves unrelated server edits', async () => {
  const initial = fixture();
  mocks.transaction.mockImplementation(async (_path, update) => {
    const competing = { ...update(initial), preferences: { theme: 'light' } };
    const saved = update(competing);
    expect(saved).toEqual(competing);
    expect(saved.bank.transactions).toEqual([expect.objectContaining({ amount: -40, accountId: 'checking', isPending: true })]);
    expect(saved.paymentExecutions).toHaveLength(1);
    return { committed: true, snapshot: { val: () => saved } };
  });
  await createPendingPayment('owner', bank, date, now);
});

it.each([
  { ...cash.plan, amount: 26 },
  { ...cash.plan, completedDates: [date] },
  { ...cash.plan, recurrence: { ...cash.plan.recurrence!, excludedDates: [date] } },
  { ...cash.plan, cancelled: true },
])('leaves both paths unchanged when an occurrence becomes stale or ineligible', async plan => {
  const data = { ...fixture(), plannedCash: { entries: [plan] } };
  const read = transactionFor(data);
  const ownPlan = plan.amount === cash.plan.amount ? plan : cash.plan;
  await expect(createPendingPayment('owner', { module: 'cash', plan: ownPlan }, date, now)).rejects.toThrow();
  expect(read()).toEqual(data);
});

it('rejects an inactive account or missing ledger record with existing execution history', async () => {
  const data = fixture();
  data.bank.settings.accounts[0].isActive = false;
  const read = transactionFor(data);
  await expect(createPendingPayment('owner', bank, date, now)).rejects.toThrow('active bank account');
  expect(read()).toEqual(data);
  const history = { ...data, paymentExecutions: [{ id: 'plan:bank:bank-bill:' + date }] };
  const reread = transactionFor(history);
  await expect(createPendingPayment('owner', bank, date, now)).rejects.toThrow('execution history');
  expect(reread()).toEqual(history);
});

it('rejects changed identity upfront and invalidates a transaction retry after sign-out', async () => {
  await expect(createPendingPayment('other', cash, date, now)).rejects.toThrow('sign-in changed');
  expect(mocks.transaction).not.toHaveBeenCalled();
  mocks.transaction.mockImplementation(async (_path, update) => {
    expect(update(fixture())).toHaveProperty('paymentExecutions');
    mocks.auth.currentUser = null;
    expect(update(fixture())).toBeUndefined();
    return { committed: false, snapshot: { val: fixture } };
  });
  await expect(createPendingPayment('owner', cash, date, now)).rejects.toThrow('active account');
});

it('settles the Cash entry, recurrence and execution history in one acknowledged transaction', async () => {
  const read = transactionFor(fixture());
  const { id } = await createPendingPayment('owner', cash, date, now);
  const clearedOn = '2028-03-01';
  const clearedAt = new Date(clearedOn + 'T12:00:00Z');
  const confirmed = await settlePendingPayment('owner', cash, date, clearedOn, clearedAt);
  expect(confirmed).toEqual({ id, occurrenceDate: date, settlementDate: clearedOn });
  expect(read()).toMatchObject({
    cash: { entries: [{ id, date: clearedOn, amount: 25, isPending: false }] },
    plannedCash: { entries: [
      { id: cash.plan.id, completedDates: [date] },
      { id: id + ':fulfilled', date, fulfilledDate: clearedOn, executed: true },
    ] },
    paymentExecutions: [{ id, occurrenceDate: date, settledOn: clearedOn }],
  });
  const saved = read();
  await expect(settlePendingPayment('owner', cash, date, clearedOn, clearedAt)).resolves.toEqual(confirmed);
  expect(read()).toEqual(saved);
});

it('rejects stale Bank review and invalid date before settling the original pending record', async () => {
  const read = transactionFor(fixture());
  const { id } = await createPendingPayment('owner', bank, date, now);
  const pending = read();
  await expect(settlePendingPayment('owner', { ...bank, plan: { ...bank.plan, description: 'Changed' } }, date, date, now))
    .rejects.toThrow('cloud plan changed');
  await expect(settlePendingPayment('owner', bank, date, '2028-03-01', now)).rejects.toThrow('settlement date');
  expect(read()).toEqual(pending);
  await settlePendingPayment('owner', bank, date, date, now);
  expect(read()).toMatchObject({
    bank: { transactions: [{ id, amount: -40, isPending: false }] },
    plannedBank: { entries: [{ id: bank.plan.id, executed: true, fulfilledDate: date }] },
    paymentExecutions: [{ id, settledOn: date }],
  });
});

it.each([cash, bank])('voids a pending $module entry and preserves execution history and plans', async reviewed => {
  const read = transactionFor(fixture());
  const { id } = await createPendingPayment('owner', reviewed, date, now);
  const result = await voidPendingPayment('owner', reviewed, date, now);
  const ledger = reviewed.module === 'cash' ? { cash: { entries: [] } } : { bank: { transactions: [] } };
  const saved = read();
  expect(saved).toMatchObject({
    ...ledger,
    plannedCash: fixture().plannedCash,
    plannedBank: fixture().plannedBank,
    paymentExecutions: [{ id, occurrenceDate: date, voidedAt: now.toISOString() }],
  });
  await expect(voidPendingPayment('owner', reviewed, date, new Date('2028-03-01T12:00:00Z'))).resolves.toEqual(result);
  await expect(createPendingPayment('owner', reviewed, date, now)).rejects.toThrow('execution history');
  await expect(settlePendingPayment('owner', reviewed, date, date, now)).rejects.toThrow('was voided');
  expect(read()).toEqual(saved);
});

it('keeps a settled record when a delayed void command arrives', async () => {
  const read = transactionFor(fixture());
  await createPendingPayment('owner', bank, date, now);
  await settlePendingPayment('owner', bank, date, date, now);
  const saved = read();
  await expect(voidPendingPayment('owner', bank, date, now)).rejects.toThrow('already settled');
  expect(read()).toEqual(saved);
});

it('refuses to void a pending record that now belongs to a linked transfer', async () => {
  const read = transactionFor(fixture());
  const { id } = await createPendingPayment('owner', cash, date, now);
  const cloud = {
    ...read() as ReturnType<typeof fixture>,
    interEntityTransfers: { entries: [{ from: { module: 'cash' }, fromRecordId: id, to: { module: 'bank' }, toRecordId: 'other' }] },
  };
  const linked = transactionFor(cloud);
  await expect(voidPendingPayment('owner', cash, date, now)).rejects.toThrow('linked transfer');
  expect(linked()).toEqual(cloud);
});

it.each(['from', 'to'] as const)('aborts settlement if a transfer links its %s side during a transaction retry', async side => {
  const read = transactionFor(fixture());
  const { id } = await createPendingPayment('owner', cash, date, now);
  const original = read();
  const link = {
    from: { module: side === 'from' ? 'cash' : 'bank' },
    fromRecordId: side === 'from' ? id : 'peer',
    to: { module: side === 'to' ? 'cash' : 'bank' },
    toRecordId: side === 'to' ? id : 'peer',
  };
  const changed = { ...original as object, interEntityTransfers: { entries: [link] } };
  mocks.transaction.mockImplementation(async (_path, update) => {
    expect(update(original)).toHaveProperty('cash');
    expect(update(changed)).toBeUndefined();
    return { committed: false, snapshot: { val: () => changed } };
  });
  await expect(settlePendingPayment('owner', cash, date, date, now)).rejects.toThrow('linked transfer');
  expect(read()).toEqual(original);
});

it('rejects duplicate native records or execution identities instead of accepting a replay', async () => {
  const read = transactionFor(fixture());
  await createPendingPayment('owner', cash, date, now);
  const saved = read() as { cash: { entries: unknown[] }; paymentExecutions: unknown[] };
  const duplicateLedger = { ...saved, cash: { ...saved.cash, entries: [...saved.cash.entries, saved.cash.entries[0]] } };
  const reread = transactionFor(duplicateLedger);
  await expect(createPendingPayment('owner', cash, date, now)).rejects.toThrow('duplicate records');
  expect(reread()).toEqual(duplicateLedger);

  const duplicateHistory = { ...saved, paymentExecutions: [...saved.paymentExecutions, saved.paymentExecutions[0]] };
  const thirdRead = transactionFor(duplicateHistory);
  await expect(createPendingPayment('owner', cash, date, now)).rejects.toThrow('duplicate records');
  expect(thirdRead()).toEqual(duplicateHistory);
});

it.each([cash, bank])('aborts $module settlement and void retries after an account switch', async reviewed => {
  const read = transactionFor(fixture());
  await createPendingPayment('owner', reviewed, date, now);
  const pending = read();

  const commands = [
    () => settlePendingPayment('owner', reviewed, date, date, now),
    () => voidPendingPayment('owner', reviewed, date, now),
  ];
  for (const command of commands) {
    mocks.auth.currentUser = { uid: 'owner' };
    mocks.transaction.mockImplementationOnce(async (path, update, options) => {
      expect(path).toBe('users/owner');
      expect(options).toEqual({ applyLocally: false });
      expect(update(structuredClone(pending))).not.toEqual(pending);
      mocks.auth.currentUser = { uid: 'another-owner' };
      expect(update(structuredClone(pending))).toBeUndefined();
      return { committed: false, snapshot: { val: () => pending } };
    });

    await expect(command()).rejects.toThrow('The active account or workbook changed');
    expect(read()).toBe(pending);
  }
});

it('does not settle a reviewed payment after a scoped workbook restore finishes during retry', async () => {
  const read = transactionFor(fixture());
  await createPendingPayment('owner', cash, date, now);
  const pending = read();
  const restored = { ...pending as object, preferences: { theme: 'light' } };

  mocks.transaction.mockImplementationOnce(async (_path, update) => {
    expect(update(structuredClone(pending))).toMatchObject({
      paymentExecutions: [{ settledOn: date }],
    });
    const finishRestore = beginWorkbookMaintenance(['cash']);
    finishRestore({ cash: {} }, true);
    expect(update(structuredClone(restored))).toBeUndefined();
    return { committed: false, snapshot: { val: () => restored } };
  });

  await expect(settlePendingPayment('owner', cash, date, date, now))
    .rejects.toThrow('The active account or workbook changed');
  expect(mocks.auth.currentUser?.uid).toBe('owner');
  expect(read()).toBe(pending);
});

it('rejects settlement and void when the pending Cash record loses its explicit outgoing direction', async () => {
  const read = transactionFor(fixture());
  await createPendingPayment('owner', cash, date, now);
  const pending = read() as ReturnType<typeof fixture> & {
    cash: { entries: { isDeposit?: boolean; type?: string }[] };
  };
  const changed = structuredClone(pending);
  delete changed.cash.entries[0].isDeposit;
  changed.cash.entries[0].type = 'IN';
  const reread = transactionFor(changed);

  await expect(settlePendingPayment('owner', cash, date, date, now)).rejects.toThrow('funded record changed');
  await expect(voidPendingPayment('owner', cash, date, now)).rejects.toThrow('funded record changed');
  expect(reread()).toEqual(changed);
});

it.each([
  { amount: 26 },
  { currencyCode: 'EUR' },
  { isDeposit: true },
])('rejects a creation retry after the pending Cash record changes to %j', async change => {
  const read = transactionFor(fixture());
  await createPendingPayment('owner', cash, date, now);
  const cloud = read() as { cash: { entries: object[] } };
  const changed = { ...cloud, cash: { ...cloud.cash, entries: [{ ...cloud.cash.entries[0], ...change }] } };
  const reread = transactionFor(changed);
  await expect(createPendingPayment('owner', cash, date, now)).rejects.toThrow('funded record changed');
  expect(reread()).toEqual(changed);
});

it('rejects creation replay when a voided Cash occurrence has a reappearing ledger record', async () => {
  const read = transactionFor(fixture());
  await createPendingPayment('owner', cash, date, now);
  const pending = read() as { cash: object };
  await voidPendingPayment('owner', cash, date, now);
  const changed = { ...read() as object, cash: pending.cash };
  const reread = transactionFor(changed);
  await expect(createPendingPayment('owner', cash, date, now)).rejects.toThrow('execution history');
  expect(reread()).toEqual(changed);
});

it.each([{ date: '2028-02-28' }, { isPending: false }])(
  'rejects creation replay when the pending record has conflicting fields %j',
  async change => {
    const read = transactionFor(fixture());
    await createPendingPayment('owner', cash, date, now);
    const cloud = read() as { cash: { entries: object[] } };
    const changed = { ...cloud, cash: { ...cloud.cash, entries: [{ ...cloud.cash.entries[0], ...change }] } };
    const reread = transactionFor(changed);
    await expect(createPendingPayment('owner', cash, date, now)).rejects.toThrow('disagrees with payment execution history');
    expect(reread()).toEqual(changed);
  },
);

it('acknowledges creation replay for a settled occurrence without recreating the pending record', async () => {
  const read = transactionFor(fixture());
  const created = await createPendingPayment('owner', cash, date, now);
  await settlePendingPayment('owner', cash, date, '2028-02-28', now);
  const settled = read();

  await expect(createPendingPayment('owner', cash, date, now)).resolves.toEqual(created);
  expect(read()).toEqual(settled);
});
