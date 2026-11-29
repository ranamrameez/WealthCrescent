import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ToggleChip } from './ToggleChip';

it('exposes a checkbox and keeps the selection indicator visible in both states', () => {
  const onChange = vi.fn();
  const { rerender } = render(<ToggleChip checked={false} onChange={onChange} label="Pending" />);
  const checkbox = screen.getByRole('checkbox', { name: 'Pending', checked: false });
  const indicator = checkbox.querySelector('.checkbox-chip-indicator')!;
  expect(indicator.getAttribute('aria-hidden')).toBe('true');
  expect(indicator.querySelector('svg')).toBeNull();
  fireEvent.click(checkbox);
  expect(onChange).toHaveBeenLastCalledWith(true);

  rerender(<ToggleChip checked onChange={onChange} label="Pending" />);
  expect(screen.getByRole('checkbox', { name: 'Pending', checked: true })).toBe(checkbox);
  expect(indicator.querySelector('svg')).not.toBeNull();
  fireEvent.click(checkbox);
  expect(onChange).toHaveBeenLastCalledWith(false);

  rerender(<ToggleChip checked disabled onChange={onChange} label="Pending" />);
  fireEvent.click(checkbox);
  expect(onChange).toHaveBeenCalledTimes(2);
});
