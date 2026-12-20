import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { describe, expect, it } from 'vitest';
import { formatBalance } from './lib/formatBalance.ts';
import { routes } from './router.tsx';

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
}

function expectTopBar() {
  expect(screen.getByRole('link', { name: 'LeJuhas' })).toHaveAttribute(
    'href',
    '/',
  );
  expect(screen.getByLabelText('Balance').textContent).toBe(
    formatBalance(1000, 'PLN'),
  );
  expect(screen.getByRole('button', { name: 'Settings' })).toBeInTheDocument();
}

describe('routes', () => {
  it('renders the Lobby with registered game cards and no Coming soon text at /', () => {
    renderAt('/');
    expect(screen.getByRole('heading', { name: 'Lobby' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Slot Machine' })).toHaveAttribute(
      'href',
      '/games/slot-machine',
    );
    expect(screen.getByRole('link', { name: 'Timber Rush' })).toHaveAttribute(
      'href',
      '/games/timber-rush',
    );
    expect(screen.queryByText(/coming soon/i)).not.toBeInTheDocument();
    expectTopBar();
  });

  it('lazy-loads Timber Rush inside AppShell when clicking its Lobby card', async () => {
    renderAt('/');
    await userEvent.click(screen.getByRole('link', { name: 'Timber Rush' }));
    expect(
      await screen.findByRole(
        'heading',
        { name: 'Timber Rush', level: 1 },
        { timeout: 10_000 },
      ),
    ).toBeInTheDocument();
    expectTopBar();
  }, 15_000);

  it('lazy-loads Timber Rush on direct navigation to /games/timber-rush', async () => {
    renderAt('/games/timber-rush');
    expect(
      await screen.findByRole(
        'heading',
        { name: 'Timber Rush', level: 1 },
        { timeout: 10_000 },
      ),
    ).toBeInTheDocument();
    expectTopBar();
  }, 15_000);

  it('lazy-loads Slot Machine inside AppShell when clicking its Lobby card', async () => {
    renderAt('/');
    await userEvent.click(screen.getByRole('link', { name: 'Slot Machine' }));
    expect(
      await screen.findByRole(
        'heading',
        { name: 'Slot Machine', level: 1 },
        { timeout: 10_000 },
      ),
    ).toBeInTheDocument();
    expectTopBar();
  }, 15_000);

  it('lazy-loads Slot Machine on direct navigation to /games/slot-machine', async () => {
    renderAt('/games/slot-machine');
    expect(
      await screen.findByRole(
        'heading',
        { name: 'Slot Machine', level: 1 },
        { timeout: 10_000 },
      ),
    ).toBeInTheDocument();
    expectTopBar();
  }, 15_000);

  it('renders Not found for an unknown game slug, keeping the top bar', () => {
    renderAt('/games/unknown');
    expect(
      screen.getByRole('heading', { name: 'Not found' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to Lobby' })).toHaveAttribute(
      'href',
      '/',
    );
    expectTopBar();
  });

  it('renders Not found for an unknown path', () => {
    renderAt('/does-not-exist');
    expect(
      screen.getByRole('heading', { name: 'Not found' }),
    ).toBeInTheDocument();
  });

  it('navigates back to the Lobby from Not found', async () => {
    renderAt('/games/unknown');
    await userEvent.click(screen.getByRole('link', { name: 'Back to Lobby' }));
    expect(screen.getByRole('heading', { name: 'Lobby' })).toBeInTheDocument();
  });
});
