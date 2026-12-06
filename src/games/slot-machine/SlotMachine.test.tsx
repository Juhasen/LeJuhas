import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { formatBalance } from '../../lib/formatBalance.ts';
import { useWallet } from '../../wallet/walletStore.ts';
import { SlotMachine } from './SlotMachine.tsx';

function renderSlotMachine(createSpinRng?: () => () => number) {
  return render(
    <MemoryRouter>
      <SlotMachine createSpinRng={createSpinRng} />
    </MemoryRouter>,
  );
}

/**
 * Deterministic sequence of RNG values producing a 3x3 grid with zero winning paylines:
 * cherry, lemon, grape / bell, bar, diamond / seven, cherry, lemon
 */
function createLosingRng(): () => number {
  const values = [
    0 / 40,
    10 / 40,
    19 / 40,
    26 / 40,
    31 / 40,
    35 / 40,
    38 / 40,
    0 / 40,
    10 / 40,
  ];
  let index = 0;
  return () => values[index++ % values.length];
}

/**
 * Deterministic RNG where every cell is cherry (weight 10/40, multiplier 3):
 * hits all 5 paylines -> 5 * 3 * bet = 15 * bet.
 */
function createAllCherryWinRng(): () => number {
  return () => 0;
}

describe('SlotMachine', () => {
  it('renders 3x3 reel grid, bet presets, initial status, and Spin button', () => {
    renderSlotMachine();

    const reels = screen.getByRole('group', { name: 'Slot machine reels' });
    expect(reels.querySelectorAll('[data-symbol]')).toHaveLength(9);

    const betGroup = screen.getByRole('group', { name: 'Bet' });
    for (const preset of ['1', '5', '10', '25', '50']) {
      expect(
        within(betGroup).getByRole('radio', { name: preset }),
      ).toBeInTheDocument();
    }
    expect(within(betGroup).getByRole('radio', { name: '10' })).toBeChecked();

    expect(screen.getByRole('button', { name: 'Spin' })).toBeEnabled();
    expect(
      screen.getByText('Select a bet and press Spin.'),
    ).toBeInTheDocument();
  });

  it('deducts selected bet on a losing spin and announces No win', async () => {
    const user = userEvent.setup();
    renderSlotMachine(createLosingRng);

    await user.click(screen.getByRole('radio', { name: '25' }));
    await user.click(screen.getByRole('button', { name: 'Spin' }));

    expect(useWallet.getState().balance).toBe(975);
    const statuses = screen.getAllByRole('status');
    expect(statuses[0]).toHaveTextContent('Spin 1: No win. Try again.');
  });

  it('mutates the live status text on consecutive identical losing spins', async () => {
    const user = userEvent.setup();
    renderSlotMachine(createLosingRng);

    await user.click(screen.getByRole('button', { name: 'Spin' }));
    const status = screen.getAllByRole('status')[0];
    expect(status).toHaveTextContent('Spin 1: No win. Try again.');

    await user.click(screen.getByRole('button', { name: 'Spin' }));
    expect(status).toHaveTextContent('Spin 2: No win. Try again.');
    expect(useWallet.getState().balance).toBe(980);
  });

  it('deducts bet and credits exact payout on a winning spin', async () => {
    const user = userEvent.setup();
    renderSlotMachine(createAllCherryWinRng);

    await user.click(screen.getByRole('radio', { name: '10' }));
    await user.click(screen.getByRole('button', { name: 'Spin' }));

    // 1000 - 10 + (5 paylines * 10 * 3) = 1140
    expect(useWallet.getState().balance).toBe(1140);
    const status = screen.getAllByRole('status')[0];
    expect(status.textContent).toBe(
      `Spin 1: Won ${formatBalance(150, 'PLN')} on 5 paylines!`,
    );
  });

  it('uses singular payline wording for a single-line win', async () => {
    const user = userEvent.setup();
    const singleLineValues = [
      0 / 40,
      0 / 40,
      0 / 40,
      10 / 40,
      19 / 40,
      26 / 40,
      31 / 40,
      35 / 40,
      38 / 40,
    ];
    renderSlotMachine(() => {
      let i = 0;
      return () => singleLineValues[i++ % singleLineValues.length];
    });

    await user.click(screen.getByRole('button', { name: 'Spin' }));
    // 1000 - 10 + (1 payline * 10 * 3) = 1020
    expect(useWallet.getState().balance).toBe(1020);
    const status = screen.getAllByRole('status')[0];
    expect(status.textContent).toBe(
      `Spin 1: Won ${formatBalance(30, 'PLN')} on 1 payline!`,
    );
  });

  it('disables Spin and shows insufficient-balance hint when balance < bet', async () => {
    useWallet.setState({ balance: 5 });
    const user = userEvent.setup();
    renderSlotMachine(createLosingRng);

    // Default bet is 10 > 5
    const spinButton = screen.getByRole('button', { name: 'Spin' });
    expect(spinButton).toBeDisabled();
    expect(
      screen.getByText('Not enough balance for this bet.'),
    ).toBeInTheDocument();

    await user.click(spinButton);
    expect(useWallet.getState().balance).toBe(5);

    // Switching to affordable bet 5 re-enables Spin and clears hint
    await user.click(screen.getByRole('radio', { name: '5' }));
    expect(spinButton).toBeEnabled();
    expect(
      screen.queryByText('Not enough balance for this bet.'),
    ).not.toBeInTheDocument();
  });

  it('opens the Paytable dialog with symbol multipliers, current-bet payouts, and paylines, then closes', async () => {
    const user = userEvent.setup();
    renderSlotMachine();

    await user.click(screen.getByRole('radio', { name: '25' }));
    await user.click(screen.getByRole('button', { name: 'Paytable' }));

    const dialog = screen.getByRole('dialog', { name: 'Paytable' });
    expect(dialog).toHaveAttribute('open');

    const rows = within(dialog).getAllByRole('row');
    // 1 header row + 7 symbol rows
    expect(rows).toHaveLength(8);
    expect(rows[1]).toHaveTextContent('Seven');
    expect(rows[1]).toHaveTextContent('100×');
    expect(rows[1]).toHaveTextContent(
      formatBalance(2500, 'PLN').replace(/\s/g, ' '),
    );
    expect(rows[7]).toHaveTextContent('Cherry');
    expect(rows[7]).toHaveTextContent('3×');
    expect(rows[7]).toHaveTextContent(
      formatBalance(75, 'PLN').replace(/\s/g, ' '),
    );

    for (const label of [
      'Top row',
      'Middle row',
      'Bottom row',
      'Diagonal ↘',
      'Diagonal ↗',
    ]) {
      expect(within(dialog).getByText(label)).toBeInTheDocument();
    }

    await user.click(
      within(dialog).getByRole('button', { name: 'Close paytable' }),
    );
    expect(dialog).not.toHaveAttribute('open');
  });
});
