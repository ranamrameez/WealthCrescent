import '@testing-library/jest-dom/vitest';
import { CreditCardDetailPage } from '../CreditCardsSection';
import { useCreditCardWorkbookStore } from '../../../../store/creditCardWorkbookStore';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AccountDetailPage, BankDetailPage } from '../BankPage';
import { TopBar } from '../../../../components/TopBar';
import { useBankWorkbookStore } from '../../../../store/bankWorkbookStore';
import { createEmptyBankWorkbook } from '../../../../store/defaultBankWorkbook';

vi.mock('../../../../components/ConfirmDialog', async importOriginal => ({
  ...await importOriginal<typeof import('../../../../components/ConfirmDialog')>(),
  confirmDialog: async () => true,
}));
vi.mock('../../../../lib/statementImportFile', async importOriginal => ({
  ...await importOriginal<typeof import('../../../../lib/statementImportFile')>(),
  readStatementImportFile: async (file: File) => file.name === 'signed.csv'
    ? [['Date', 'Description', 'Amount'], ['2026-09-12', 'Market purchase', '-25.50']]
    : file.name === 'spaced-date.csv'
      ? [['Date', 'Description', 'Amount'], ['01 Nov 2026', 'Monthly salary', '100.00']]
      : [['Date', 'Description', 'Debit', 'Credit'], ['2026-09-12', 'Cash withdrawal', '25.50', ''], ['2026-09-13', 'Salary', '', '120.00']],
}));
vi.mock('react-chartjs-2', () => ({ Bar: () => <div>Bar chart</div>, Line: () => <div>Line chart</div>, Doughnut: () => <div>Doughnut chart</div> }));
const session = vi.hoisted(() => ({ owner: undefined as string | undefined }));
vi.mock('../../../../lib/firebase/useEnsureSignedIn', () => ({ useEnsureSignedIn: () => async () => !!session.owner }));
vi.mock('../../../../lib/firebase/useAuthState', async importOriginal => ({
  ...await importOriginal<typeof import('../../../../lib/firebase/useAuthState')>(),
  getCurrentUser: () => session.owner ? { uid: session.owner } : null,
}));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 8, 25, 12));
  const workbook = createEmptyBankWorkbook();
  workbook.settings.banks = [{ id: 'b1', name: 'First Bank' }, { id: 'b2', name: 'Second Bank' }];
  workbook.settings.accounts = [
    { id: 'a1', name: 'Checking', bankId: 'b1', currencyCode: 'USD', openingBalance: 1000 },
    { id: 'a2', name: 'Savings', bankId: 'b2', currencyCode: 'USD', openingBalance: 500 },
  ];
  workbook.transactions = [
    { id: 'old', accountId: 'a1', date: '2026-08-31', amount: 50, description: 'Prior month', isDeposit: true, source: 'manual' },
    { id: 'future', accountId: 'a1', date: '2026-09-29', amount: -50, description: 'Future cleared payment', isDeposit: false, source: 'manual' },
    { id: 'pending', accountId: 'a1', date: '2026-10-10', amount: -100, description: 'Future pending payment', isDeposit: false, isPending: true, source: 'manual' },
    { id: 'other', accountId: 'a2', date: '2026-10-11', amount: 20, description: 'Savings deposit', isDeposit: true, source: 'manual' },
  ];
  useBankWorkbookStore.setState({ workbook });
});
afterEach(() => { cleanup(); session.owner = undefined; vi.useRealTimers(); });

function show(url: string) {
  return render(<MemoryRouter initialEntries={[url]}><TopBar /><Routes>
    <Route path="/bank/account/:id" element={<AccountDetailPage />} />
    <Route path="/bank/bank/:id" element={<BankDetailPage />} />
    <Route path="/bank/card/:id" element={<CreditCardDetailPage />} />
  </Routes></MemoryRouter>);
}

it('shows future and pending rows from month start, and switches accounts', () => {
  show('/bank/account/a1?section=transactions');
  expect(screen.queryByText('Future cleared payment')).not.toBeNull();
  expect(screen.queryByText('Future pending payment')).not.toBeNull();
  expect(screen.queryByText('Prior month')).toBeNull();
  expect(screen.queryByLabelText('Switch bank')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /Filters/ }));
  fireEvent.change(screen.getByLabelText('To (blank = no end date)'), { target: { value: '' } });
  fireEvent.change(screen.getByLabelText('Account'), { target: { value: 'a2' } });
  expect(screen.queryByText('Savings deposit')).not.toBeNull();
  expect(screen.queryByText('Future cleared payment')).toBeNull();
});

it('provides a bank switcher and bank-scoped analytics on bank details', () => {
  show('/bank/bank/b1?section=analytics');
  expect(screen.queryByLabelText('Switch bank')).not.toBeNull();
  expect(screen.getByLabelText('Switch bank').closest('.modal-overlay')).toBeNull();
  expect(screen.queryAllByText('Analytics').length).toBeGreaterThan(0);
  expect(screen.queryByText('Line chart')).not.toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /Filters/ }));
  const options = screen.getAllByRole('option').map(option => option.textContent);
  expect(options).toContain('Checking (USD)');
  expect(options).not.toContain('Savings (USD)');
  fireEvent.change(screen.getByLabelText('Switch bank'), { target: { value: 'b2' } });
  expect(screen.queryByText('Savings')).not.toBeNull();
});

it('honors a chosen end date and restores future rows when filters are reset', () => {
  show('/bank/account/a1?section=transactions&period=custom&from=2026-09-01&to=2026-09-25');
  expect(screen.queryByText('Future cleared payment')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /Filters/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
  expect(screen.queryByText('Future cleared payment')).not.toBeNull();
  expect(screen.queryByText('Future pending payment')).not.toBeNull();
  expect(screen.queryByText('Prior month')).toBeNull();
});

it('offers plan creation on an account even when it has no upcoming plans', () => {
  show('/bank/account/a1?section=plans');
  const plansSection = [...document.querySelectorAll('section')].find(section => section.querySelector('.standard-card-title')?.textContent === 'Plans')!;
  const plans = plansSection.querySelector('button[aria-label="Card options"]')!;
  fireEvent.click(plans);
  fireEvent.click(screen.getByRole('button', { name: 'Add a plan' }));
  expect(screen.queryByText('Add plan')).not.toBeNull();
  expect(screen.getByLabelText('Finance')).toHaveProperty('value', 'a1');
});

it.each(['/bank/account/a1', '/bank/bank/b1'])('keeps plan creation in the FAB while sections are collapsed on %s', url => {
  show(url);
  fireEvent.click(screen.getByRole('button', { name: 'Open actions' }));
  fireEvent.click(screen.getByRole('button', { name: 'Add a plan' }));
  expect(screen.getByLabelText('Finance')).toHaveProperty('value', 'a1');
  expect(screen.getByRole('button', { name: 'Save plan' })).toBeTruthy();
});

// Three lazy-editor cycles need a total budget that covers the bounded
// five-second finder for each cycle on a cold Windows/CI worker.
it('keeps one live section stack after repeatedly closing batch edit', async () => {
  const { container } = show('/bank/account/a1?section=transactions');
  for (let i = 0; i < 3; i++) {
    const transactionSection = [...container.querySelectorAll('section')].find(section => section.querySelector('.standard-card-title')?.textContent === 'Transactions')!;
    fireEvent.click(transactionSection.querySelector('button[aria-label="Card options"]')!);
    fireEvent.click(screen.getByRole('button', { name: 'Batch edit' }));
    // The editor is lazy-loaded; cold Windows/CI transforms may exceed the
    // default one-second DOM query timeout without changing its behavior.
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel / Discard' }, { timeout: 5000 }));
    expect(container.querySelectorAll('.standard-section-stack')).toHaveLength(1);
    expect(container.querySelectorAll('.standard-section-anchor')).toHaveLength(5);
    expect(screen.getAllByText('Future cleared payment')).toHaveLength(1);
  }
}, 15000);

it('routes all card entry kinds through one shared transfer form', () => {
  const previous = useCreditCardWorkbookStore.getState().workbook;
  useCreditCardWorkbookStore.setState({ workbook: { ...previous, cards: [{ id: 'card', name: 'Test card', currencyCode: 'USD' }], transactions: [] } });
  try {
    show('/bank/card/card');
    fireEvent.click(screen.getByRole('button', { name: 'Open actions' }));
    expect(screen.queryByRole('button', { name: 'Fees, markup and cash advances' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Transactions and transfers' }));
    expect(screen.getByRole('heading', { name: 'Transfers' })).toBeTruthy();
    const kinds = screen.getByLabelText('Card transaction type') as HTMLSelectElement;
    expect(Array.from(kinds.options).map(option => option.value)).toEqual(['charge', 'payment', 'fee', 'markup', 'cashAdvance']);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    const ledger = within(document.getElementById('card-transactions')!);
    fireEvent.click(ledger.getByRole('button', { name: 'Card options' }));
    fireEvent.click(ledger.getByText('Transactions and transfers'));
    expect(screen.getByRole('heading', { name: 'Transfers' })).toBeTruthy();
  } finally {
    cleanup();
    useCreditCardWorkbookStore.setState({ workbook: previous });
  }
});

it('saves a reviewed bank bill override without editing the underlying ledger', async () => {
  const store = useCreditCardWorkbookStore;
  const previous = store.getState().workbook;
  const transactions = [{ id: 'purchase', cardId: 'bill', kind: 'charge' as const, date: '2026-09-10', amount: 100, description: 'Purchase' }];
  session.owner = 'fixture';
  store.setState({ workbook: { ...previous, cards: [
    { id: 'bill', name: 'Bill fixture', currencyCode: 'USD', statementDate: 17, paymentDueDate: 27 },
  ], transactions } });
  try {
    show('/bank/card/bill?section=statement');
    const section = document.getElementById('card-statement')!;
    fireEvent.click(within(section).getByRole('button', { name: 'Card options' }));
    fireEvent.click(screen.getByText('Edit closed statement'));
    const dialog = within(screen.getByRole('dialog', { name: /Edit closed statement/ }));
    fireEvent.change(dialog.getByLabelText('Bank bill amount'), { target: { value: '102.50' } });
    fireEvent.change(dialog.getByLabelText('Bank minimum due'), { target: { value: '20' } });
    fireEvent.change(dialog.getByLabelText('Final payment date'), { target: { value: '2026-09-28' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Save statement' }));
    await waitFor(() => expect(store.getState().workbook.cards[0].statementOverrides?.['2026-09-17'])
      .toMatchObject({ statementBalance: 102.5, minimumDue: 20, dueDate: '2026-09-28' }));
    expect(store.getState().workbook.transactions).toBe(transactions);
  } finally {
    cleanup();
    session.owner = undefined;
    store.setState({ workbook: previous });
  }
});


it('keeps the import action in a stable footer and imports a signed Amount CSV', async () => {
  session.owner = 'fixture';
  show('/bank/account/a1?section=transactions');
  const file = new File([
    'Date,Description,Amount\\n2026-09-12,Market purchase,-25.50',
  ], 'signed.csv', { type: 'text/csv' });
  fireEvent.change(screen.getByLabelText(/Statement file/), { target: { files: [file] } });
  expect(await screen.findByRole('heading', { name: /Import statement/ })).toBeTruthy();
  const footer = document.querySelector('.bank-import-actions');
  expect(footer).toBeTruthy();
  expect(within(footer as HTMLElement).getByRole('button', { name: /Import Unique Only/ })).toBeVisible();
  fireEvent.click(within(footer as HTMLElement).getByRole('button', { name: /Import Unique Only/ }));
  await waitFor(() => expect(useBankWorkbookStore.getState().workbook.transactions.some(row =>
    row.accountId === 'a1' && row.description === 'Market purchase' && row.amount === -25.5,
  )).toBe(true));
  session.owner = undefined;
});

it('imports separate Debit and Credit columns with the correct signs', async () => {
  session.owner = 'fixture';
  show('/bank/account/a1?section=transactions');
  const file = new File([
    'Date,Description,Debit,Credit\\n2026-09-12,Cash withdrawal,25.50,\\n2026-09-13,Salary,,120.00',
  ], 'split.csv', { type: 'text/csv' });
  fireEvent.change(screen.getByLabelText(/Statement file/), { target: { files: [file] } });
  expect(await screen.findByRole('heading', { name: /Import statement/ })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /Import Unique Only/ }));
  await waitFor(() => {
    const rows = useBankWorkbookStore.getState().workbook.transactions.filter(row => row.source === 'statement-import');
    expect(rows).toEqual(expect.arrayContaining([
      expect.objectContaining({ accountId: 'a1', description: 'Cash withdrawal', amount: -25.5, isDeposit: false }),
      expect.objectContaining({ accountId: 'a1', description: 'Salary', amount: 120, isDeposit: true }),
    ]));
  });
  session.owner = undefined;
});


it('accepts common day-month-name bank statement dates', async () => {
  session.owner = 'fixture';
  show('/bank/account/a1?section=transactions');
  const file = new File(['fixture'], 'spaced-date.csv', { type: 'text/csv' });
  fireEvent.change(screen.getByLabelText(/Statement file/), { target: { files: [file] } });
  await waitFor(() => expect(document.querySelector('.bank-import-actions')).toBeTruthy());
  const footer = document.querySelector('.bank-import-actions') as HTMLElement;
  fireEvent.click(within(footer).getByRole('button', { name: /Import Unique Only/ }));
  await waitFor(() => expect(useBankWorkbookStore.getState().workbook.transactions.some(row =>
    row.accountId === 'a1' && row.description === 'Monthly salary' && row.date === '2026-11-01',
  )).toBe(true));
  session.owner = undefined;
});
