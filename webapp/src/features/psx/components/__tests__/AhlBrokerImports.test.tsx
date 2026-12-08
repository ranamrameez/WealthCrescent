import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const cloud = vi.hoisted(() => ({ commit: vi.fn() }));
vi.mock('../../../../lib/firebase/useWorkbookCloudSync', () => ({
  commitReviewedCloudWorkbook: (...args: unknown[]) => cloud.commit(...args),
}));
import { createEmptyPSXWorkbook } from '../../../../store/defaultPsxWorkbook';
import { usePSXWorkbookStore } from '../../../../store/psxWorkbookStore';
import { AhlBrokerImports } from '../AhlBrokerImports';

vi.mock('../../../../lib/firebase/useAuthState', () => ({ getCurrentUser: () => ({ uid: 'ahl-mapping-fixture' }) }));
vi.mock('../../../../lib/firebase/useEnsureSignedIn', () => ({ useEnsureSignedIn: () => async () => true }));

beforeEach(() => {
  cloud.commit.mockReset().mockImplementation(async (_uid: string, _path: string, _expected: unknown, next: unknown, applyLocal?: (workbook: unknown) => void) => { applyLocal?.(next); });
});
afterEach(cleanup);

it('maps renamed execution columns after a title row and imports the selected fill', async () => {
  const store = usePSXWorkbookStore.getState;
  store().setWorkbook(createEmptyPSXWorkbook());
  store().setActiveBroker('psx-al-habib-capital-markets');

  render(<MemoryRouter><AhlBrokerImports /></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: 'Import AHL order history' }));
  const file = new File([], 'orders.csv');
  Object.defineProperty(file, 'text', {
    value: async () => 'Executed orders\nTrading day,Movement,Code,Units,Quoted price,Unit price\n11/03/2026,BUY,OGDC,2,313.00,312.73',
  });
  fireEvent.change(screen.getByLabelText(/AHL order history \(/), { target: { files: [file] } });

  const button = await screen.findByRole('button', { name: 'Review mapped executions' }) as HTMLButtonElement;
  expect(button.disabled).toBe(true);
  const choose = (label: string, index: number) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value: String(index) } });
  choose('Header row', 1);
  choose('Scrip', 2);
  choose('Quantity', 3);
  choose('Gross Rate', 4);
  choose('Type', 1);
  choose('Execution Date', 2);
  expect(button.disabled).toBe(true);
  choose('Execution Date', 0);
  fireEvent.change(screen.getByLabelText('Numeric date order'), { target: { value: 'month-first' } });
  fireEvent.click(button);

  const firstReview = within(await screen.findByRole('dialog', { name: 'Review AHL order history' }));
  fireEvent.click(firstReview.getByRole('button', { name: 'Edit column mapping' }));
  expect((screen.getByLabelText('Header row') as HTMLSelectElement).value).toBe('1');
  expect((screen.getByLabelText('Scrip') as HTMLSelectElement).value).toBe('2');
  expect((screen.getByLabelText('Gross Rate') as HTMLSelectElement).value).toBe('4');
  expect((screen.getByLabelText('Numeric date order') as HTMLSelectElement).value).toBe('month-first');
  choose('Gross Rate', 5);
  fireEvent.click(button);

  const review = within(await screen.findByRole('dialog', { name: 'Review AHL order history' }));
  expect(review.getByText('2026-11-03')).toBeTruthy();
  expect(review.queryByText(/complete range/i)).toBeNull();
  expect(store().workbook.transactions).toEqual([]);
  fireEvent.click(review.getByRole('button', { name: 'Select all new fills' }));
  fireEvent.click(review.getByRole('button', { name: 'Import selected (1)' }));
  expect(store().workbook.transactions).toMatchObject([
    { date: '2026-11-03', ticker: 'OGDC', action: 'BUY', shares: 2, price: 312.73 },
  ]);
});
