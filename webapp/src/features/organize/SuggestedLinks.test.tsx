import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { useBankWorkbookStore } from '../../store/bankWorkbookStore';
import { useCashWorkbookStore } from '../../store/cashWorkbookStore';
import { useInterEntityTransfersStore } from '../../store/interEntityTransfersStore';
import { useCreditCardWorkbookStore } from '../../store/creditCardWorkbookStore';
import { useSubscriptionsWorkbookStore } from '../../store/subscriptionsWorkbookStore';
import { scanSuggestedLinks } from '../../services/finance/suggestedLinksService';
import { SuggestedLinksActions, SuggestedLinksPage, SuggestedLinksProvider } from './SuggestedLinks';

vi.mock('../../lib/firebase/useAuthState', () => ({ getCurrentUser: () => ({ uid: 'fixture' }) }));
const preferenceState = vi.hoisted(() => ({
  value: { popup: false, rejected: [] as string[] },
  fail: false,
  pending: false,
  resolveLoad: null as ((value: { popup: boolean; rejected: string[] }) => void) | null,
}));
vi.mock('../../services/finance/suggestedLinkPreferencesService', () => ({
  readSuggestedLinkPreferences: () => preferenceState.value,
  loadSuggestedLinkPreferences: async () => {
    if (preferenceState.pending) {
      return await new Promise<{ popup: boolean; rejected: string[] }>(resolve => { preferenceState.resolveLoad = resolve; });
    }
    return preferenceState.value;
  },
  saveSuggestedLinkPreferences: async (_owner: string, value: { popup: boolean; rejected: string[] }) => {
    if (preferenceState.fail) throw new Error('Cloud preference write denied.');
    preferenceState.value = value;
  },
}));
const cards = useCreditCardWorkbookStore.getState().workbook;
const subscriptions = useSubscriptionsWorkbookStore.getState().workbook;
const bank = useBankWorkbookStore.getState().workbook;
const cash = useCashWorkbookStore.getState().workbook;
const links = useInterEntityTransfersStore.getState().workbook;
const owners = { cards: 'fixture', subscriptions: 'fixture' };
const payment = { id: 'charge', timestamp: '2026-11-19T00:00:00Z', cardId: 'card', date: '2026-11-19', amount: 50, kind: 'charge' as const, description: 'Recharge [5678]' };
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  useBankWorkbookStore.setState({ workbook: bank });
  useCashWorkbookStore.setState({ workbook: cash });
  useInterEntityTransfersStore.setState({ workbook: links });
  useCreditCardWorkbookStore.setState({ workbook: cards });
  useSubscriptionsWorkbookStore.setState({ workbook: subscriptions });
  preferenceState.value = { popup: false, rejected: [] }; preferenceState.fail = false;
  preferenceState.pending = false; preferenceState.resolveLoad = null;
});
async function show() {
  const view = render(<MemoryRouter><SuggestedLinksProvider owner="fixture" owners={owners}>
    <SuggestedLinksActions /><SuggestedLinksPage />
  </SuggestedLinksProvider></MemoryRouter>);
  await waitFor(() => expect(screen.getByRole('checkbox')).toBeEnabled());
  return view;
}
function fixture() {
  useCreditCardWorkbookStore.setState({ workbook: { ...cards, cards: [{ id: 'card', name: 'Card', currencyCode: 'QAR' }], transactions: [payment] } });
  useSubscriptionsWorkbookStore.setState({ workbook: { ...subscriptions, entries: [{
    id: 'sim', name: 'Sim xxx5678', amount: 50, currencyCode: 'QAR', billingCycle: 'custom', customDays: 28,
    active: true, startDate: '2026-10-22',
  }] } });
}

it('links the existing native payment without adding a duplicate', async () => {
  fixture();
  await show();
  expect(screen.getByText(/Matching identifier/)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Accept' }));
  expect(useCreditCardWorkbookStore.getState().workbook.transactions).toEqual([
    { ...payment, subscriptionMatch: { subscriptionId: 'sim', occurrenceDate: '2026-11-19' } },
  ]);
  expect(scanSuggestedLinks('fixture', owners)).toEqual([]);
});

it('ignores workbooks of another owner and remembers rejection across reopening', async () => {
  fixture();
  expect(scanSuggestedLinks('fixture', { ...owners, cards: 'another' })).toEqual([]);
  const page = await show();
  fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
  page.unmount();
  await show();
  expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull();
  expect(useCreditCardWorkbookStore.getState().workbook.transactions).toEqual([payment]);
});

it('automatically scans new transfer records and accepts them through the shared review page', async () => {
  useInterEntityTransfersStore.setState({ workbook: { ...links, entries: [] } });
  useBankWorkbookStore.setState({ workbook: { ...bank, settings: { ...bank.settings, accounts: [{ id: 'a', name: 'Savings', currencyCode: 'QAR', openingBalance: 0 }] }, transactions: [] } });
  useCashWorkbookStore.setState({ workbook: { ...cash, entries: [{ id: 'in', timestamp: '2026-11-19T00:00:00Z', date: '2026-11-19', amount: 100, currencyCode: 'QAR', isDeposit: true, source: 'manual', note: 'ATM [5678]' }] } });
  render(<MemoryRouter><SuggestedLinksProvider owner="fixture" owners={{ bank: 'fixture', cash: 'fixture', transfers: 'fixture' }}><SuggestedLinksPage /></SuggestedLinksProvider></MemoryRouter>);
  await waitFor(() => expect(screen.getByText('No suggestions to review.')).toBeVisible());
  useBankWorkbookStore.getState().addTransaction({ id: 'out', timestamp: '2026-11-19T00:00:00Z', accountId: 'a', date: '2026-11-19', amount: -100, isDeposit: false, source: 'manual', description: 'ATM [5678]' });
  await waitFor(() => expect(screen.getByRole('button', { name: 'Accept' })).toBeVisible());
  expect(screen.getByRole('heading', { name: 'Savings → QAR Cash' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Accept' }));
  expect(useInterEntityTransfersStore.getState().workbook.entries).toHaveLength(1);
  expect(screen.getByText('Linked the existing transfer records.')).toBeVisible();
});

it('auto-opens only after cloud confirms the account popup preference is enabled', async () => {
  preferenceState.value = { popup: true, rejected: [] };
  useInterEntityTransfersStore.setState({ workbook: { ...links, entries: [] } });
  useBankWorkbookStore.setState({ workbook: { ...bank, settings: { ...bank.settings, accounts: [{ id: 'a', name: 'Savings', currencyCode: 'QAR', openingBalance: 0 }] }, transactions: [] } });
  useCashWorkbookStore.setState({ workbook: { ...cash, entries: [{ id: 'in', timestamp: '2026-11-19T00:00:00Z', date: '2026-11-19', amount: 100, currencyCode: 'QAR', isDeposit: true, source: 'manual', note: 'ATM [5678]' }] } });

  render(<MemoryRouter><SuggestedLinksProvider owner="fixture" owners={{ bank: 'fixture', cash: 'fixture', transfers: 'fixture' }}><SuggestedLinksPage /></SuggestedLinksProvider></MemoryRouter>);
  await waitFor(() => expect(screen.getByRole('checkbox')).toBeChecked());
  act(() => {
    useBankWorkbookStore.getState().addTransaction({ id: 'out', timestamp: '2026-11-19T00:00:00Z', accountId: 'a', date: '2026-11-19', amount: -100, isDeposit: false, source: 'manual', description: 'ATM [5678]' });
  });
  await waitFor(() => expect(screen.getByRole('dialog')).toBeVisible());
});

it('does not auto-open from a stale cached popup preference before cloud settings load', async () => {
  preferenceState.value = { popup: true, rejected: [] };
  preferenceState.pending = true;
  useInterEntityTransfersStore.setState({ workbook: { ...links, entries: [] } });
  useBankWorkbookStore.setState({ workbook: { ...bank, settings: { ...bank.settings, accounts: [{ id: 'a', name: 'Savings', currencyCode: 'QAR', openingBalance: 0 }] }, transactions: [] } });
  useCashWorkbookStore.setState({ workbook: { ...cash, entries: [{ id: 'in', timestamp: '2026-11-19T00:00:00Z', date: '2026-11-19', amount: 100, currencyCode: 'QAR', isDeposit: true, source: 'manual', note: 'ATM [5678]' }] } });

  render(<MemoryRouter><SuggestedLinksProvider owner="fixture" owners={{ bank: 'fixture', cash: 'fixture', transfers: 'fixture' }}><SuggestedLinksActions /><SuggestedLinksPage /></SuggestedLinksProvider></MemoryRouter>);
  expect(screen.getByRole('checkbox')).toBeDisabled();
  expect(screen.getAllByRole('button', { name: 'Scan now' }).every(button => (button as HTMLButtonElement).disabled)).toBe(true);
  act(() => {
    useBankWorkbookStore.getState().addTransaction({ id: 'out', timestamp: '2026-11-19T00:00:00Z', accountId: 'a', date: '2026-11-19', amount: -100, isDeposit: false, source: 'manual', description: 'ATM [5678]' });
  });
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 420)); });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

  await act(async () => {
    preferenceState.resolveLoad?.({ popup: false, rejected: [] });
  });
  await waitFor(() => expect(screen.getByRole('checkbox')).toBeEnabled());
  expect(screen.getByRole('checkbox')).not.toBeChecked();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('keeps a rejection pending when the cloud preference write fails', async () => {
  fixture();
  await show();
  preferenceState.fail = true;
  fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Accept' })).toBeVisible());
  expect(screen.getByRole('status')).toHaveTextContent('Cloud preference write denied.');
});
