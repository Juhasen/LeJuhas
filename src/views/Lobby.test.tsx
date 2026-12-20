import { render, screen } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { describe, expect, it } from 'vitest';
import { formatNet } from '../lib/formatBalance.ts';
import { routes } from '../router.tsx';
import { recordRound } from '../wallet/historyStore.ts';

function renderLobby() {
  render(
    <RouterProvider
      router={createMemoryRouter(routes, { initialEntries: ['/'] })}
    />,
  );
}

describe('Lobby stats', () => {
  it('shows No rounds yet for a Game without history', () => {
    renderLobby();
    expect(
      screen.getByRole('link', { name: 'Slot Machine' }),
    ).toHaveAccessibleDescription(/No rounds yet/);
  });

  it('shows rounds and net, singular for one round', () => {
    recordRound({ gameSlug: 'slot-machine', bet: 10, payout: 0, summary: 'x' });
    renderLobby();
    const card = screen.getByRole('link', { name: 'Slot Machine' });
    expect(card).toHaveAccessibleDescription(
      new RegExp(`1 round · net ${formatNet(-10, 'PLN')}`),
    );
  });

  it('pluralises and signs a positive net', () => {
    recordRound({
      gameSlug: 'slot-machine',
      bet: 10,
      payout: 50,
      summary: 'x',
    });
    recordRound({ gameSlug: 'slot-machine', bet: 10, payout: 0, summary: 'x' });
    renderLobby();
    expect(
      screen.getByRole('link', { name: 'Slot Machine' }),
    ).toHaveAccessibleDescription(
      new RegExp(`2 rounds · net ${formatNet(30, 'PLN').replace('+', '\\+')}`),
    );
  });
});
