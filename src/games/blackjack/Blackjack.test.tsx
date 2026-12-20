import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { formatBalance } from '../../lib/formatBalance.ts';
import { useWallet } from '../../wallet/walletStore.ts';
import { Blackjack } from './Blackjack.tsx';
import { initialState } from './game.ts';
import type { Rank } from './shoe.ts';

const money = (n: number) => formatBalance(n, 'PLN');

function renderTable(ranks: Rank[], strict = false) {
  const tree = (
    <MemoryRouter>
      <Blackjack
        createSeed={() => 7}
        createInitialState={() =>
          initialState(1, {
            shoe: ranks.map((rank) => ({ rank, suit: 'S' as const })),
          })
        }
      />
      <button type="button">outside</button>
    </MemoryRouter>
  );
  return render(strict ? <StrictMode>{tree}</StrictMode> : tree);
}

const click = (name: string) =>
  userEvent.click(screen.getByRole('button', { name }));

async function dealBet(...chips: string[]) {
  for (const chip of chips) await click(chip);
  await click('Deal');
}

const balance = () => useWallet.getState().balance;
const total = () => screen.getByRole('region', { name: 'Blackjack table' });

describe('Blackjack view', () => {
  it('withdraws the Bet on Deal and credits a win exactly once (StrictMode)', async () => {
    renderTable(['10', '9', '8', '7', '10'], true);
    await dealBet('10');
    expect(balance()).toBe(990);
    await click('Stand (S)');
    expect(balance()).toBe(1010);
    expect(screen.getByText(/Hand 1 wins/)).toBeInTheDocument();
    expect(total().textContent).toContain(`Round net +${money(10)}`);
  });

  it('continues after No insurance without withdrawing', async () => {
    renderTable(['10', 'A', '9', '6']);
    await dealBet('10');
    await click('No insurance');
    expect(balance()).toBe(990);
    expect(screen.getByRole('button', { name: 'Hit (H)' })).toBeEnabled();
  });

  it('disables Double and Split from the live Wallet Balance', async () => {
    renderTable(['8', '10', '8', '7', '2', '2']);
    await dealBet(...Array(6).fill('100'));
    expect(balance()).toBe(400);
    const dbl = screen.getByRole('button', { name: 'Double (D)' });
    const spl = screen.getByRole('button', { name: 'Split (P)' });
    expect(dbl).toBeDisabled();
    expect(spl).toBeDisabled();
    act(() => void useWallet.getState().deposit(300));
    expect(dbl).toBeEnabled();
    expect(spl).toBeEnabled();
    act(() => void useWallet.getState().withdraw(600));
    expect(dbl).toBeDisabled();
    expect(spl).toBeDisabled();
  });

  it('shortcuts work only while focus is inside the table', async () => {
    renderTable(['10', '10', '6', '7', '2', '2']);
    await dealBet('10');
    const table = total();
    expect(table.textContent).toContain('Total 16');

    fireEvent.keyDown(table, { key: 'h', repeat: true });
    await userEvent.keyboard('{Control>}h{/Control}');
    expect(table.textContent).toContain('Total 16');

    screen.getByRole('button', { name: 'outside' }).focus();
    await userEvent.keyboard('h');
    expect(table.textContent).toContain('Total 16');

    table.focus();
    await userEvent.keyboard('h');
    expect(table.textContent).toContain('Total 18');
    await userEvent.keyboard('s');
    expect(screen.getByText(/Hand 1 wins/)).toBeInTheDocument();
  });

  it('Rebet and Rebet x2 set the pending Bet from the last initial Bet', async () => {
    renderTable(['10', '9', '8', '7', '10']);
    await dealBet('10');
    await click('Stand (S)');
    await click('Rebet');
    expect(total().textContent).toContain(`Bet ${money(10)}`);
    await click('Rebet x2');
    expect(total().textContent).toContain(`Bet ${money(20)}`);
    expect(screen.getByRole('button', { name: 'Deal' })).toBeEnabled();
  });

  it('remounts cards each round so the deal animation replays', async () => {
    renderTable(['10', '9', '8', '7', '10', '10', '9', '8', '7', '10']);
    await dealBet('10');
    await click('Stand (S)');
    const first = document.querySelector('.bj__card');
    await click('Rebet');
    await click('Deal');
    expect(document.querySelector('.bj__card')).not.toBe(first);
  });

  it('shows the empty state and disables chips at Balance 0', () => {
    useWallet.setState({ balance: 0 });
    renderTable([]);
    expect(
      screen.getByText('Not enough balance to play. Add funds in Settings.'),
    ).toBeInTheDocument();
    for (const chip of ['1', '5', '10', '25', '50', '100']) {
      expect(screen.getByRole('button', { name: chip })).toBeDisabled();
    }
    expect(screen.getByRole('button', { name: 'Deal' })).toBeDisabled();
  });

  it('renders the odd-Bet note', () => {
    renderTable([]);
    expect(
      screen.getByText('Blackjack pays 3:2 (rounded down on odd Bets).'),
    ).toBeInTheDocument();
  });
});
