import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QseRecordActions, QseReorder } from '../QseTableActions';
import { useWorkbookStore } from '../../../../store/workbookStore';
import { createEmptyWorkbook } from '../../../../store/defaultWorkbook';
import { useInterEntityTransfersStore } from '../../../../store/interEntityTransfersStore';
import { toCSV } from '../../../../lib/csv';
import { confirmDialog } from '../../../../components/ConfirmDialog';
import { zipSync, strToU8 } from 'fflate';
vi.mock('../../../../lib/firebase/useEnsureSignedIn', () => ({ useEnsureSignedIn: () => async () => true }));
vi.mock('../../../../lib/firebase/useAuthState', () => ({ getCurrentUser: () => ({ uid: 'test' }) }));
vi.mock('../../../../components/ConfirmDialog', () => ({ confirmDialog: vi.fn(async () => true) }));
vi.mock('../../../../components/Toast', () => ({ toast: vi.fn() }));
const cloud = vi.hoisted(() => ({ commit: vi.fn(), backup: vi.fn() }));
vi.mock('../../../../lib/firebase/useWorkbookCloudSync', () => ({
  commitReviewedCloudWorkbook: (...args: unknown[]) => cloud.commit(...args),
}));
vi.mock('../../../../services/finance/brokerStatementCoverage', async importOriginal => {
  const actual = await importOriginal<typeof import('../../../../services/finance/brokerStatementCoverage')>();
  return { ...actual, saveBrokerReconciliationBackup: (...args: unknown[]) => cloud.backup(...args) };
});
beforeEach(() => {
  cloud.commit.mockReset().mockImplementation(async (_uid: string, _path: string, _expected: unknown, next: unknown, applyLocal?: (workbook: unknown) => void) => { applyLocal?.(next); });
  cloud.backup.mockReset().mockResolvedValue(undefined);
  vi.mocked(confirmDialog).mockReset().mockResolvedValue(true);
  const workbook = createEmptyWorkbook();
  workbook.transactions = [{ id: 'buy', seq: 1, perTickerIndex: 1, globalTransactionIndex: 1, transactionIndex: 1, date: '2026-10-01', ticker: 'QNBK', action: 'BUY', shares: 10, price: 12, feeOverride: 3 }, { id: 'sell', seq: 2, perTickerIndex: 2, globalTransactionIndex: 2, transactionIndex: 2, date: '2026-10-02', ticker: 'QNBK', action: 'SELL', shares: 2, price: 13 }];
  useWorkbookStore.setState({ workbook });
  useInterEntityTransfersStore.setState(state => ({ workbook: { ...state.workbook, entries: [] } }));
});
afterEach(cleanup);
function show() {
  return render(<QseRecordActions kind="transactions" rows={[useWorkbookStore.getState().workbook.transactions[0]]} modifying={false} onModify={() => {}} />);
}
async function confirmColumnsAndReview() {
  // File parsing is asynchronous. Wait for either the mapping action or a
  // review dialog if a recognized layout was reviewed automatically.
  await waitFor(() => {
    if (screen.queryByRole('button', { name: 'Review mapped statement' }) ||
        screen.queryByRole('dialog', { name: 'Review The Group statement' })) return;
    throw new Error('Statement mapping has not finished.');
  });
  const mapped = screen.queryByRole('button', { name: 'Review mapped statement' });
  if (mapped) fireEvent.click(mapped);
  return screen.findByRole('dialog', { name: 'Review The Group statement' });
}
function batch() { fireEvent.click(screen.getByRole('button', { name: 'Card options' })); fireEvent.click(screen.getByText('Batch edit')); }
it('edits only the filtered records and retains trade metadata', async () => {
  show(); batch();
  expect(screen.queryByLabelText('Row 2, Price')).toBeNull();
  fireEvent.change(screen.getByLabelText('Row 1, Price'), { target: { value: '15' } });
  fireEvent.click(screen.getByText('Save all changes'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(useWorkbookStore.getState().workbook.transactions.map(row => row.price)).toEqual([15, 13]);
  expect(useWorkbookStore.getState().workbook.transactions[0].feeOverride).toBe(3);
});
it('keeps drafts open when a stored trade changes during batch editing', async () => {
  show(); batch();
  fireEvent.change(screen.getByLabelText('Row 1, Price'), { target: { value: '15' } });
  useWorkbookStore.getState().updateTransaction(0, { price: 20 });
  fireEvent.click(screen.getByText('Save all changes'));
  expect(await screen.findByText(/changed or was removed/)).toBeVisible();
  expect(useWorkbookStore.getState().workbook.transactions[0].price).toBe(20);
});
it('imports validated CSV and skips duplicates despite different sequence numbers', async () => {
  const { container } = show();
  const file = new File([], 'trades.csv', { type: 'text/csv' });
  Object.defineProperty(file, 'text', { value: async () => toCSV([
    ['date', 'ticker', 'action', 'shares', 'price'],
    ['2026-10-01', 'QNBK', 'BUY', 10, 12],
    ['2026-10-03', 'QIBK', 'BUY', 5, 9],
  ]) });
  fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [file] } });
  await waitFor(() => expect(useWorkbookStore.getState().workbook.transactions).toHaveLength(3));
  expect(useWorkbookStore.getState().workbook.transactions[2]).toMatchObject({ ticker: 'QIBK', shares: 5, globalTransactionIndex: 3, perTickerIndex: 1, seq: 1 });
});
it('does not partially import a CSV containing an invalid row', async () => {
  const { container } = show();
  const file = new File([], 'invalid.csv');
  Object.defineProperty(file, 'text', { value: async () => 'date,ticker,action,shares,price\n2026-10-03,QIBK,BUY,5,9\n2026-02-30,QIBK,BUY,5,9' });
  fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [file] } });
  await waitFor(async () => { const { toast } = await import('../../../../components/Toast'); expect(toast).toHaveBeenCalledWith(expect.stringContaining('Row 3:')); });
  expect(useWorkbookStore.getState().workbook.transactions).toHaveLength(2);
});
it('exports the filtered records separately from all table records', async () => {
  const blobs: Blob[] = [];
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: (blob: Blob) => { blobs.push(blob); return 'blob:test'; } });
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Card options' }));
  fireEvent.click(screen.getByText('Export filtered'));
  fireEvent.click(screen.getByRole('button', { name: 'Card options' }));
  fireEvent.click(screen.getByText('Export all'));
  const contents = await Promise.all(blobs.map(blob => new Promise<string>(resolve => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.readAsText(blob); })));
  expect(contents[0]).toContain('BUY');
  expect(contents[0]).not.toContain('SELL');
  expect(contents[1]).toContain('SELL');
  click.mockRestore();
});
it('keeps the batch editor sequence read-only instead of offering an isolated reorder control', () => {
  show(); batch();
  // Reordering is provided by the existing table-row arrows, not the batch editor.
  expect(screen.queryByRole('button', { name: /Move row/ })).toBeNull();
});
it('uses the existing row arrows to reorder a trade with a same-day transfer', async () => {
  const workbook = createEmptyWorkbook();
  workbook.transactions = [{
    id: 'trade', date: '2026-10-01', ticker: 'QNBK', action: 'BUY', shares: 10, price: 12,
    accountingOrder: 2, globalTransactionIndex: 1, transactionIndex: 1, perTickerIndex: 1, seq: 1,
  }];
  workbook.transfers = [{
    id: 'transfer', date: '2026-10-01', type: 'DEPOSIT', gross: 100, fee: 0, accountingOrder: 1, seq: 1,
  }];
  useWorkbookStore.setState({ workbook });
  render(
    <>
      <QseReorder kind="transactions" row={workbook.transactions[0]} />
      <QseReorder kind="transfers" row={workbook.transfers[0]} />
    </>,
  );
  const enabledMoveUp = screen
    .getAllByRole('button', { name: /Move up — shares the same date/ })
    .find(button => !button.hasAttribute('disabled'));
  expect(enabledMoveUp).toBeDefined();
  fireEvent.click(enabledMoveUp!);
  await waitFor(() => expect(useWorkbookStore.getState().workbook.transactions[0].accountingOrder).toBe(1));
  expect(useWorkbookStore.getState().workbook.transfers[0].accountingOrder).toBe(2);
  expect(useWorkbookStore.getState().workbook.transactions[0].date).toBe('2026-10-01');
});
it('locks linked transfers in the batch editor', () => {
  const transfer = { id: 'transfer', date: '2026-10-01', type: 'DEPOSIT' as const, gross: 100, fee: 0, seq: 1 };
  useWorkbookStore.setState(state => ({ workbook: { ...state.workbook, transfers: [transfer] } }));
  useInterEntityTransfersStore.setState(state => ({ workbook: { ...state.workbook, entries: [{ id: 'link', date: transfer.date, from: { module: 'bank', ref: 'bank-account' }, to: { module: 'qse' }, fromAmount: 100, toAmount: 100, fromRecordId: 'bank-record', toRecordId: 'transfer' }] } }));
  render(<QseRecordActions kind="transfers" rows={[transfer]} modifying={false} onModify={() => {}} />);
  batch();
  expect(screen.getByText('Read-only')).toBeVisible();
  expect(screen.queryByLabelText('Row 1, Gross')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Delete row 1' })).toBeNull();
});
it('assigns added rows the next shared sequence after same-day records hidden by the filter', async () => {
  show(); batch();
  fireEvent.click(screen.getByRole('button', { name: 'Add row' }));
  fireEvent.change(screen.getByLabelText('Row 2, Date'), { target: { value: '2026-10-02' } });
  fireEvent.change(screen.getByLabelText('Row 2, Ticker'), { target: { value: 'qibk' } });
  fireEvent.change(screen.getByLabelText('Row 2, Shares'), { target: { value: '3' } });
  fireEvent.change(screen.getByLabelText('Row 2, Price'), { target: { value: '8' } });
  fireEvent.click(screen.getByText('Save all changes'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(useWorkbookStore.getState().workbook.transactions.find(row => row.ticker === 'QIBK')).toMatchObject({ accountingOrder: 2, globalTransactionIndex: 3, perTickerIndex: 1, seq: 1, shares: 3, date: '2026-10-02' });
});
it('imports mixed ledger records into their owning collections and skips duplicate trades', async () => {
  const rows = useWorkbookStore.getState().workbook.transactions.map(row => ({ ...row, id: row.id!, kind: 'trade' as const }));
  const { container } = render(<QseRecordActions kind="ledger" rows={rows} modifying={false} onModify={() => {}} />);
  const file = new File([], 'ledger.csv');
  Object.defineProperty(file, 'text', { value: async () => toCSV([
    ['date', 'kind', 'ticker', 'action', 'shares', 'price', 'type', 'gross', 'fee', 'amount', 'note'],
    ['2026-10-01', 'trade', 'QNBK', 'BUY', 10, 12, '', '', '', -120, ''],
    ['2026-10-03', 'transfer', '', '', '', '', 'DEPOSIT', 100, 1, 99, ''],
    ['2026-10-04', 'adjustment', '', '', '', '', '', '', '', -5, 'Correction'],
  ]) });
  fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [file] } });
  await waitFor(() => expect(useWorkbookStore.getState().workbook.transfers).toHaveLength(1));
  const wb = useWorkbookStore.getState().workbook;
  expect(wb.transactions).toHaveLength(2);
  expect(wb.transfers[0]).toMatchObject({ gross: 100, fee: 1, type: 'DEPOSIT' });
  expect(wb.adjustments[0]).toMatchObject({ amount: -5, note: 'Correction' });
  expect(wb.transfers[0]).not.toHaveProperty('kind');
  expect(wb.transfers[0]).not.toHaveProperty('shares');
});
it('updates correction CSV IDs in place, adds one sale, and remains idempotent', async () => {
  const { container } = show();
  const makeFile = () => {
    const file = new File([], 'corrections.csv', { type: 'text/csv' });
    Object.defineProperty(file, 'text', { value: async () => toCSV([
      ['id', 'date', 'ticker', 'action', 'shares', 'price'],
      ['buy', '2026-10-01', 'QNBK', 'BUY', '10', '12.24'],
      ['sale-new', '2026-10-15', 'QNBK', 'SELL', '1', '13'],
    ]) });
    return file;
  };
  const input = container.querySelector('input[type=file]')!;
  fireEvent.change(input, { target: { files: [makeFile()] } });
  await waitFor(() => expect(useWorkbookStore.getState().workbook.transactions).toHaveLength(3));
  expect(useWorkbookStore.getState().workbook.transactions.find(row => row.id === 'buy')).toMatchObject({ price: 12.24, feeOverride: 3 });
  fireEvent.change(input, { target: { files: [makeFile()] } });
  await waitFor(() => expect(useWorkbookStore.getState().workbook.transactions).toHaveLength(3));
});
it('reviews rounded Excel figures before importing selected trades and lets the user cancel', async () => {
  const { container } = show();
  const bytes = zipSync({ 'xl/worksheets/sheet1.xml': strToU8('<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row><c r="A1" t="inlineStr"><is><t>Date</t></is></c><c r="B1" t="inlineStr"><is><t>Type</t></is></c><c r="C1" t="inlineStr"><is><t>Count</t></is></c><c r="D1" t="inlineStr"><is><t>Unit</t></is></c><c r="E1" t="inlineStr"><is><t>Price</t></is></c><c r="F1" t="inlineStr"><is><t>Amount</t></is></c></row><row><c r="A2" t="inlineStr"><is><t>15/10/2026</t></is></c><c r="B2" t="inlineStr"><is><t>Buy</t></is></c><c r="C2"><v>1</v></c><c r="D2" t="inlineStr"><is><t>Qatar Fuel</t></is></c><c r="E2"><v>12.24</v></c></row></sheetData></worksheet>') });
  const file = new File([], 'statement.xlsx');
  Object.defineProperty(file, 'arrayBuffer', { value: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) });
  const input = container.querySelector('input[type=file]')!;
  fireEvent.change(input, { target: { files: [file] } });
  const review = await confirmColumnsAndReview();
  expect(within(review).getByText(/rounds cash amounts/)).toBeVisible();
  expect(within(review).getByRole('button', { name: 'Import selected records (0)' })).toBeDisabled();
  fireEvent.click(within(review).getByRole('button', { name: 'Cancel' }));
  expect(useWorkbookStore.getState().workbook.transactions).toHaveLength(2);
  fireEvent.change(input, { target: { files: [file] } });
  const reopened = await confirmColumnsAndReview();
  fireEvent.click(within(reopened).getByRole('button', { name: 'Select all new records' }));
  fireEvent.click(within(reopened).getByRole('button', { name: 'Import selected records (1)' }));
  expect(useWorkbookStore.getState().workbook.transactions).toHaveLength(3);
});
it('reviews ledger mismatches, imports new cash events, and keeps precise matches on repeat', async () => {
  const wb = createEmptyWorkbook();
  wb.transactions = [{ id: 'buy', date: '2026-11-01', ticker: 'MARK', action: 'BUY', shares: 10, price: 1.8, feeOverride: 0.02 }, { id: 'sale', date: '2026-11-01', ticker: 'MARK', action: 'SELL', shares: 10, price: 1.836 }];
  wb.adjustments = [{ id: 'reward', date: '2026-11-01', amount: 0.34, note: 'Trading Reward' }];
  useWorkbookStore.setState({workbook:wb});
  const {container} = render(<QseRecordActions kind="ledger" rows={[]} modifying={false} onModify={() => {}} />);
  const file = new File([], 'statement.csv');
  Object.defineProperty(file, 'text', {value:async()=>toCSV([
    ['Date','Type','Count','Unit','Price','Amount'],
    ['01/11/2026','Buy',10,'Rayyan B',1.8,-18],
    ['01/11/2026','Sell',10,'Rayyan B',1.835,18],
    ['01/11/2026','Trading Reward','','','',0],
    ['02/11/2026','Trading Reward','','','',0],
    ['02/11/2026','Acc. Transfer','','','',-5110],
    ['','Acc. Transfer','','','',-5100],
    ['','Electronic Transfer','','','',-10],
  ])});
  const input = container.querySelector('input[type=file]')!;
  fireEvent.change(input,{target:{files:[file]}});
  const review = within(await confirmColumnsAndReview());
  fireEvent.change(review.getByLabelText('Show records'), { target: { value: 'mismatches' } });
  const reward = within(review.getByRole('region', { name: /Trading reward 2026-11-01/ }));
  expect(reward.getByText('0.34')).toBeVisible();
  expect(reward.getByText('0')).toBeVisible();
  expect(reward.getByRole('checkbox')).toBeDisabled();
  expect(review.queryByRole('button', { name: 'Use statement for all matches' })).toBeNull();
  expect(reward.getByRole('checkbox')).not.toBeChecked();
  fireEvent.click(review.getByRole('button', { name: 'Clear selection' }));
  expect(reward.getByText(/Existing reward is protected/)).toBeVisible();
  fireEvent.click(within(review.getByRole('region', { name: /MARK 2026-11-01 SELL/ })).getByRole('checkbox'));
  fireEvent.click(review.getByRole('button', { name: 'Select all new records' }));
  fireEvent.click(review.getByRole('button', { name: 'Import selected records (3)' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  const after = useWorkbookStore.getState().workbook;
  expect(after.transactions.find(row => row.id === 'sale')?.price).toBe(1.835);
  expect(after.adjustments).toMatchObject([{ id: 'reward', amount: 0.34 }, { amount: 0 }]);
  expect(after.transfers).toMatchObject([{ type: 'WITHDRAWAL', gross: 5100, fee: 10 }]);
  fireEvent.change(input, { target: { files: [file] } });
  const repeated = within(await confirmColumnsAndReview());
  expect(repeated.getByRole('button', { name: 'Select all new records' })).toBeDisabled();
  expect(useWorkbookStore.getState().workbook).toBe(after);
});

it('lets the user compare and select matched and new trades, retaining existing IDs and fee overrides', async () => {
  const { container } = show();
  const file = new File([], 'review.csv');
  Object.defineProperty(file, 'text', { value: async () => toCSV([
    ['Date', 'Type', 'Count', 'Unit', 'Price', 'Amount'],
    ['01/10/2026', 'Buy', 10, 'Qatar National Bank', 12.24, -122],
    ['02/10/2026', 'Sell', 2, 'QNBK', 13.2, 26],
    ['03/10/2026', 'Buy', 4, 'GWC', 8, -32],
    ['03/10/2026', 'Buy', 4, 'Qatar German Med', 4, -16],
  ]) });
  fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [file] } });
  const review = within(await confirmColumnsAndReview());
  const buy = within(review.getByRole('region', { name: /QNBK 2026-10-01/ }));
  expect(buy.getByText('Existing')).toBeVisible();
  expect(buy.getByText('Statement')).toBeVisible();
  fireEvent.click(buy.getByRole('checkbox', { name: 'Use statement values for this match' }));
  fireEvent.click(review.getByRole('button', { name: 'Select all new records' }));
  const skip = within(review.getByRole('region', { name: /GWCS 2026-10-03/ }));
  fireEvent.click(skip.getByRole('checkbox'));
  expect(useWorkbookStore.getState().workbook.transactions).toHaveLength(2);
  fireEvent.click(review.getByRole('button', { name: 'Import selected records (2)' }));
  const rows = useWorkbookStore.getState().workbook.transactions;
  expect(rows).toHaveLength(3);
  expect(rows.find(row => row.id === 'buy')).toMatchObject({ price: 12.24, feeOverride: 3 });
  expect(rows.find(row => row.id === 'sell')).toMatchObject({ price: 13 });
  expect(rows[2]).toMatchObject({ ticker: 'QGMD' });
});

it('rejects an import if the broker ledger changes after review', async () => {
  const { container } = show();
  const file = new File([], 'review.csv');
  Object.defineProperty(file, 'text', { value: async () => toCSV([
    ['Date', 'Type', 'Count', 'Unit', 'Price', 'Amount'],
    ['03/10/2026', 'Buy', 4, 'GWC', 8, -32],
  ]) });
  fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [file] } });
  const review = within(await confirmColumnsAndReview());
  useWorkbookStore.getState().updateTransaction(0, { price: 11 });
  fireEvent.click(review.getByRole('button', { name: 'Select all new records' }));
  fireEvent.click(review.getByRole('button', { name: 'Import selected records (1)' }));
  expect(await review.findByRole('alert')).toHaveTextContent('broker or its ledger changed');
  expect(useWorkbookStore.getState().workbook.transactions).toHaveLength(2);
});

it('inserts a selected same-day addition before its existing statement anchor without duplicating that anchor', async () => {
  const workbook = createEmptyWorkbook();
  workbook.transactions = [{ id: 'sell', date: '2026-10-02', ticker: 'GWCS', action: 'SELL', shares: 2, price: 9, accountingOrder: 1 }];
  workbook.adjustments = [{ id: 'reward', date: '2026-10-02', amount: 0.34, note: 'Trading reward', accountingOrder: 2 }];
  useWorkbookStore.setState({ workbook });
  const { container } = show();
  const file = new File([], 'review.csv');
  Object.defineProperty(file, 'text', { value: async () => toCSV([
    ['Date', 'Type', 'Count', 'Unit', 'Price', 'Amount'],
    ['02/10/2026', 'Buy', 2, 'GWC', 8, -16],
    ['02/10/2026', 'Sell', 2, 'GWCS', 9, 18],
  ]) });
  const input = container.querySelector('input[type=file]')!;
  fireEvent.change(input, { target: { files: [file] } });
  const dialog = within(await confirmColumnsAndReview());
  fireEvent.click(dialog.getByRole('button', { name: 'Select all new records' }));
  fireEvent.click(dialog.getByRole('button', { name: 'Import selected records (1)' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  const result = useWorkbookStore.getState().workbook;
  expect(result.transactions).toHaveLength(2);
  expect(result.transactions.find(row => row.action === 'BUY')?.accountingOrder).toBe(1);
  expect(result.transactions.find(row => row.id === 'sell')?.accountingOrder).toBe(2);
  expect(result.adjustments[0]).toMatchObject({ id: 'reward', amount: 0.34, accountingOrder: 3 });
  fireEvent.change(input, { target: { files: [file] } });
  const repeated = within(await confirmColumnsAndReview());
  expect(repeated.getByRole('button', { name: 'Select all new records' })).toBeDisabled();
  expect(repeated.getByRole('button', { name: 'Import selected records (0)' })).toBeDisabled();
  expect(useWorkbookStore.getState().workbook).toBe(result);
});

it('keeps finer transfer gross when applying a conflicting statement fee', async () => {
  const workbook = createEmptyWorkbook();
  workbook.transfers = [{ id: 'transfer', date: '2026-11-02', type: 'WITHDRAWAL', gross: 5100.42, fee: 15.12, seq: 1 }];
  useWorkbookStore.setState({ workbook });
  const { container } = render(<QseRecordActions kind="ledger" rows={[]} modifying={false} onModify={() => {}} />);
  const file = new File([], 'statement.csv');
  Object.defineProperty(file, 'text', { value: async () => toCSV([
    ['Date','Type','Count','Unit','Price','Amount'],
    ['02/11/2026','Acc. Transfer','','','',-5110],
    ['','Acc. Transfer','','','',-5100],
    ['','Electronic Transfer','','','',-10],
  ]) });
  fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [file] } });
  const review = within(await confirmColumnsAndReview());
  fireEvent.click(review.getByRole('checkbox', { name: 'Use statement values for this match' }));
  fireEvent.click(review.getByRole('button', { name: 'Import selected records (1)' }));
  expect(useWorkbookStore.getState().workbook.transfers).toMatchObject([{ id: 'transfer', gross: 5100.42, fee: 10 }]);
});

it('reconciles only a confirmed complete range and preserves consecutive identical trades', async () => {
  const store = useWorkbookStore.getState();
  store.addTransaction({ id: 'first', date: '2026-11-11', ticker: 'QIBK', action: 'BUY', shares: 20, price: 21.75 });
  store.addTransaction({ id: 'wrong', date: '2026-11-12', ticker: 'QIBK', action: 'BUY', shares: 10, price: 22 });
  store.addTransaction({ id: 'extra', date: '2026-11-29', ticker: 'QNBK', action: 'BUY', shares: 1, price: 12 });
  store.addTransaction({ id: 'later', date: '2026-11-30', ticker: 'QIBK', action: 'BUY', shares: 20, price: 21.75 });
  const file = new File([], 'review.csv');
  Object.defineProperty(file, 'text', { value: async () => toCSV([
    ['Date', 'Type', 'Count', 'Unit', 'Price', 'Amount'],
    ['11/11/2026', 'Buy', 20, 'QIB', 21.75, -437],
    ['12/11/2026', 'Buy', 20, 'QIB', 21.75, -437],
  ]) });
  const { container } = show();
  fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [file] } });
  const review = within(await confirmColumnsAndReview());
  fireEvent.change(review.getByLabelText('Statement start'), { target: { value: '2026-11-01' } });
  fireEvent.change(review.getByLabelText('Statement end'), { target: { value: '2026-11-29' } });
  fireEvent.click(review.getByRole('button', { name: 'Review complete range' }));
  expect(review.getByText(/App-only trades to remove \(1\)/)).toBeVisible();
  expect(review.getByText('2026-11-29 · QNBK · BUY 1 @ 12')).toBeVisible();
  expect(review.getAllByText('Differs').length).toBeGreaterThan(0);
  fireEvent.click(review.getByRole('button', { name: 'Apply statement reconciliation' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  const trades = useWorkbookStore.getState().workbook.transactions;
  expect(trades.map(trade => trade.id)).toEqual(['buy', 'sell', 'first', 'wrong', 'later']);
  expect(trades.find(trade => trade.id === 'wrong')).toMatchObject({ date: '2026-11-12', shares: 20, price: 21.75 });
  expect(cloud.backup).toHaveBeenCalledWith('qse', 'test', expect.any(String), expect.any(String));
  const backup = JSON.parse(cloud.backup.mock.calls[0][3] as string);
  expect(backup.transactions.map((trade: { id: string }) => trade.id)).toContain('extra');
});

it('flags malformed statement dates before allowing any complete-range removals', async () => {
  const before = useWorkbookStore.getState().workbook.transactions;
  const file = new File([], 'partial.csv');
  Object.defineProperty(file, 'text', { value: async () => toCSV([
    ['Date', 'Type', 'Count', 'Unit', 'Price', 'Amount'],
    ['11/11/2026', 'Buy', 20, 'QIB', 21.75, -437],
    ['2026-11-31', 'Buy', 20, 'QIB', 21.75, -437],
    ['Total'],
  ]) });
  const { container } = show();
  fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [file] } });
  const review = within(await confirmColumnsAndReview());
  expect(review.getByText(/Check statement rows 3\./)).toBeVisible();
  expect(review.queryByRole('button', { name: 'Review complete range' })).toBeNull();
  expect(review.getByRole('button', { name: 'Import selected records (0)' })).toBeVisible();
  expect(useWorkbookStore.getState().workbook.transactions).toEqual(before);
});
