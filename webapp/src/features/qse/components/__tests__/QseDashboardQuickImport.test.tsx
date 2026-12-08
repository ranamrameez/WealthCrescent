import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

const cloud = vi.hoisted(() => ({ commit: vi.fn() }));
vi.mock('../../../../lib/firebase/useWorkbookCloudSync', () => ({
  commitReviewedCloudWorkbook: (...args: unknown[]) => cloud.commit(...args),
}));
import { useWorkbookStore } from '../../../../store/workbookStore';
import { createEmptyWorkbook } from '../../../../store/defaultWorkbook';
import { QseDashboardQuickImport } from '../QseDashboardQuickImport';

vi.mock('../../../../lib/firebase/useAuthState', () => ({ getCurrentUser: () => ({ uid: 'fixture' }) }));
vi.mock('../../../../lib/firebase/useEnsureSignedIn', () => ({ useEnsureSignedIn: () => async () => true }));
vi.mock('../../hooks/useQSEStockData', () => ({ useQSEStockData: () => ({ tickerNames: {} }) }));

const original = useWorkbookStore.getState().workbook;
afterEach(() => {
  cleanup();
  cloud.commit.mockReset();
  useWorkbookStore.getState().setWorkbook(original);
});

it('reviews from the dashboard, saves selected trades, and restores focus', async () => {
  useWorkbookStore.getState().setWorkbook(createEmptyWorkbook());
  cloud.commit.mockImplementation(async (_uid: string, _path: string, _expected: unknown, next: unknown, applyLocal?: (workbook: unknown) => void) => { applyLocal?.(next); });
  render(<QseDashboardQuickImport />);
  const shortcut = screen.getByRole('button', { name: 'Import QSE statement' });
  shortcut.focus();
  fireEvent.click(shortcut);
  const dialog = screen.getByRole('dialog', { name: 'Import QSE statement' });
  const file = new File([], 'fixture.csv');
  Object.defineProperty(file, 'text', { value: async () => 'Date,Type,Count,Unit,Price,Amount\n17/11/2026,Buy,4,GWC,8,-32' });
  fireEvent.change(within(dialog).getByLabelText('The Group statement'), { target: { files: [file] } });
  const mapping = await within(dialog).findByRole('combobox', { name: 'Date column' }) as HTMLSelectElement;
  expect(mapping.value).toBe('0');
  expect(within(dialog).queryByText('GWCS')).toBeNull();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Review mapped statement' }));
  const review = await screen.findByRole('dialog', { name: 'Review The Group statement' });
  expect(review).toBe(dialog);
  expect(within(review).getByText('GWCS')).toBeTruthy();
  expect(useWorkbookStore.getState().workbook.transactions).toEqual([]);
  fireEvent.click(within(review).getByRole('button', { name: 'Select all new records' }));
  fireEvent.click(within(review).getByRole('button', { name: 'Import selected records (1)' }));
  expect(useWorkbookStore.getState().workbook.transactions).toMatchObject([{ ticker: 'GWCS', shares: 4 }]);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(document.activeElement).toBe(shortcut);
});

it('maps a reordered broker export with no known headings before selective review', async () => {
  useWorkbookStore.getState().setWorkbook(createEmptyWorkbook());
  cloud.commit.mockImplementation(async (_uid: string, _path: string, _expected: unknown, next: unknown, applyLocal?: (workbook: unknown) => void) => { applyLocal?.(next); });
  render(<QseDashboardQuickImport />);
  fireEvent.click(screen.getByRole('button', { name: 'Import QSE statement' }));
  const file = new File(['Report for QSE\nCash movement,Security,Event,Booked,Rate,Quantity\n-32,GWC,Buy,2026-11-17,8,4'], 'changed.csv');
  fireEvent.drop(screen.getByRole('group', { name: 'Statement file drop area' }), { dataTransfer: { files: [file] } });
  const heading = await screen.findByRole('combobox', { name: 'Header row' });
  fireEvent.change(heading, { target: { value: '1' } });
  for (const [field, index] of Object.entries({ Date: 3, Type: 2, Count: 5, Unit: 1, Price: 4, Amount: 0 })) {
    fireEvent.change(screen.getByRole('combobox', { name: field + ' column' }), { target: { value: String(index) } });
  }
  fireEvent.click(screen.getByRole('button', { name: 'Review mapped statement' }));
  const review = await screen.findByRole('dialog', { name: 'Review The Group statement' });
  expect(within(review).getByText('GWCS')).toBeTruthy();
  expect(within(review).queryByRole('button', { name: 'Review complete range' })).toBeNull();
  expect(useWorkbookStore.getState().workbook.transactions).toEqual([]);
  fireEvent.click(within(review).getByRole('button', { name: 'Select all new records' }));
  fireEvent.click(within(review).getByRole('button', { name: 'Import selected records (1)' }));
  expect(useWorkbookStore.getState().workbook.transactions).toMatchObject([{ ticker: 'GWCS', shares: 4, price: 8 }]);
});
