import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { TopBarControls, TopBarSelect, QuickEntitySwitch } from '../TopBarControls';
import { DateValue } from '../DateValue';
import { DateInput } from '../ui/Field';
import { useAppearanceStore } from '../../store/appearanceStore';
import { StandardCard } from '../StandardCard';
import { SummaryGroupCard } from '../SummaryGroupCard';
import { MemoryRouter } from 'react-router-dom';
import { TopBar } from '../TopBar';
import { usePageTopBarStore } from '../../store/pageTopBarStore';
import { CategoryNav, categoryForPath } from '../CategoryNav';

afterEach(cleanup);
describe('Consistent navigation and presentation',()=>{
  it('recognizes the canonical main dashboard without stock-only controls', () => {
    expect(categoryForPath('/dashboard')).toBe('netWorth');
    render(<MemoryRouter initialEntries={['/dashboard']}><CategoryNav/><TopBar/></MemoryRouter>);
    expect(screen.getByRole('link', {name:'Dashboard'})).toHaveClass('active');
    expect(screen.getByRole('link', {name:'Dashboard'})).toHaveAttribute('href', '/dashboard');
    expect(screen.queryByRole('combobox', {name:'Broker'})).toBeNull();
    expect(screen.queryByRole('combobox', {name:'Stock'})).toBeNull();
  });
  it('omits the main-module switcher while preserving banking child dropdowns and accessible names',()=>{
    usePageTopBarStore.getState().setRightSlot(<TopBarControls><TopBarSelect label="Bank" className="account-switch-select" value="" options={[{value:'',label:'All banks'}]} /><QuickEntitySwitch label="Account" value="" options={[{value:'',label:'All accounts'}]} onChange={()=>{}} /></TopBarControls>);
    try {
      render(<MemoryRouter initialEntries={['/bank']}><TopBar /></MemoryRouter>);
      expect(screen.queryByRole('combobox',{name:'Module'})).toBeNull();
      expect(screen.getByRole('combobox',{name:'Bank'})).toBeVisible();
      expect(screen.getByRole('combobox',{name:'Account'})).toBeVisible();
      expect(screen.getByRole('combobox', {name:'Find an item'})).toBeVisible();
      expect(screen.getAllByRole('combobox')).toHaveLength(3);
    } finally {
      act(()=>usePageTopBarStore.getState().setRightSlot(null));
    }
  });
  it('keeps parent and sibling navigation visible while filters open separately',()=>{
    const change=vi.fn();
    render(<TopBarControls><QuickEntitySwitch label="Fund" value="a" options={[{value:'',label:'All funds'},{value:'a',label:'Fund A'},{value:'b',label:'Fund B'}]} onChange={change} /><TopBarSelect label="Category" value="all" onChange={()=>{}} options={[{value:'all',label:'All categories'}]} /></TopBarControls>);
    expect(screen.getByRole('combobox',{name:'Fund'})).toBeVisible();
    expect(screen.queryByRole('combobox',{name:'Category'})).toBeNull();
    fireEvent.change(screen.getByRole('combobox',{name:'Fund'}),{target:{value:'b'}});
    expect(change).toHaveBeenCalledWith('b');
    fireEvent.click(screen.getByRole('button',{name:'Filters'}));
    expect(screen.getByRole('combobox',{name:'Category'})).toBeVisible();
    expect(screen.getByRole('combobox',{name:'Fund'}).closest('.modal-overlay')).toBeNull();
  });
  it('honors display preferences and uses a native date input saving ISO dates',()=>{
    const prior=useAppearanceStore.getState().appearance.dateFormat;
    useAppearanceStore.getState().update({dateFormat:'MM/DD/YYYY'});
    const change=vi.fn();
    render(<><DateValue value="2026-11-01" /><DateInput aria-label="Date" value="2026-11-01" onChange={change} /></>);
    expect(screen.getByText('11/01/2026')).toBeTruthy();
    expect(screen.getByLabelText('Date')).toHaveValue('2026-11-01');
    fireEvent.change(screen.getByLabelText('Date'),{target:{value:'2026-11-03'}});
    expect(screen.getByLabelText('Date')).toHaveAttribute('type', 'date');
    expect(screen.queryByRole('button', { name: 'Choose date from calendar' })).toBeNull();
    expect(change).toHaveBeenCalled();
    act(()=>useAppearanceStore.getState().update({dateFormat:'DD/MM/YYYY'}));
    expect(screen.getByText('01/11/2026')).toBeTruthy();
    act(()=>useAppearanceStore.getState().update({dateFormat:prior}));
  });
  it('preserves summary metric cards and flattens a redundant single-card wrapper',()=>{
    const {container}=render(<><StandardCard title="Account summary"><SummaryGroupCard title="Actual balance">100</SummaryGroupCard></StandardCard><StandardCard title="Wrapper"><StandardCard title="Advanced options">Existing controls</StandardCard></StandardCard></>);
    expect(container.querySelectorAll('.card')).toHaveLength(3);
    expect(screen.getByText('Existing controls')).toBeVisible();
    fireEvent.click(screen.getByRole('button',{name:/Advanced options/}));
    expect(screen.queryByText('Existing controls')).toBeNull();
  });
  it('shows Data Management import, export and clear under Organize', () => {
    render(<MemoryRouter initialEntries={['/organize/data-management/import']}><CategoryNav /></MemoryRouter>);
    expect(categoryForPath('/organize/data-management/import')).toBe('organize');
    expect(screen.getByRole('link', { name: 'Data Management' })).toHaveAttribute('href', '/organize/data-management/import');
    expect(screen.getByRole('link', { name: 'Import' })).toHaveAttribute('href', '/organize/data-management/import');
    expect(screen.getByRole('link', { name: 'Export' })).toHaveAttribute('href', '/organize/data-management/export');
    expect(screen.getByRole('link', { name: 'Clear' })).toHaveAttribute('href', '/organize/data-management/clear');
  });

});
