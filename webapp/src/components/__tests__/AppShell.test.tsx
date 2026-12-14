import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import type { User } from 'firebase/auth';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../Sidebar', () => ({ Sidebar: () => <aside data-testid="sidebar" /> }));
vi.mock('../TopBar', () => ({ TopBar: () => <header data-testid="topbar" /> }));
vi.mock('../PageFabGroup', () => ({ PageFabGroup: () => <button type="button">Quick add</button> }));

import { AppShell } from '../AppShell';

const user = { uid: 'account-a' } as User;

describe('AppShell startup actions', () => {
  it('keeps navigation visible but hides quick-add actions while account data is gated', () => {
    render(<MemoryRouter><AppShell user={user} showPageFab={false}><main>Loading</main></AppShell></MemoryRouter>);
    expect(screen.getByTestId('sidebar')).toBeInTheDocument();
    expect(screen.getByTestId('topbar')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Quick add' })).not.toBeInTheDocument();
  });

  it('shows quick-add actions by default after account data is ready', () => {
    render(<MemoryRouter><AppShell user={user}><main>Ready</main></AppShell></MemoryRouter>);
    expect(screen.getByRole('button', { name: 'Quick add' })).toBeInTheDocument();
  });
});
