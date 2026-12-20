import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { formatBalance } from '../../lib/formatBalance.ts';
import { useWallet } from '../../wallet/walletStore.ts';
import { multiplier, payout, type Round } from './math.ts';
import { Mines, type MinesProps } from './Mines.tsx';
import { MINES_ROUND_KEY, useMinesRound } from './roundStore.ts';

const money = (n: number) => formatBalance(n, 'PLN').replace(/\s/g, ' ');

function renderMines(props: MinesProps = {}) {
  return render(
    <MemoryRouter>
      <Mines {...props} />
    </MemoryRouter>,
  );
}

const status = () => screen.getByRole('status');
const tile = (row: number, col: number, state = 'hidden') =>
  screen.getByRole('button', {
    name: `Row ${row}, column ${col}, ${state}`,
  });
const tileAt = (index: number) =>
  document.querySelector<HTMLButtonElement>(`[data-index="${index}"]`)!;

/** Mines at 0 and 1, bet 10. */
function seed(revealed: number[] = [], over: Partial<Round> = {}) {
  useMinesRound.setState({
    round: { bet: 10, mines: 2, minePositions: [0, 1], revealed, ...over },
  });
}

describe('Mines', () => {
  it('starts a Round: deducts the Bet, locks controls, shows the start status', async () => {
    renderMines();
    await userEvent.click(screen.getByRole('button', { name: 'Start round' }));

    expect(useWallet.getState().balance).toBe(990);
    expect(useMinesRound.getState().round).toMatchObject({
      bet: 10,
      mines: 3,
      revealed: [],
    });
    expect(status()).toHaveTextContent(
      `Round started. Bet ${money(10)}, 3 mines.`,
    );
    expect(screen.getByRole('spinbutton', { name: 'Mines' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: '25' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Start round' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cash out' })).toBeDisabled();
    expect(tileAt(0)).toHaveFocus();
    expect(screen.getAllByRole('gridcell')).toHaveLength(25);
    expect(screen.getAllByRole('row')).toHaveLength(5);
  });

  it('shows Multiplier, Cash out and next Multiplier after a Gem, and cash out pays', async () => {
    seed();
    renderMines();
    const dds = () =>
      screen
        .getAllByRole('definition')
        .map((d) => d.textContent?.replace(/\s/g, ' '));
    expect(dds()).toEqual(['–', '–', `${multiplier(2, 1).toFixed(2)}×`]);

    await userEvent.click(tileAt(2));
    const m1 = multiplier(2, 1).toFixed(2);
    const m2 = multiplier(2, 2).toFixed(2);
    expect(status()).toHaveTextContent(
      `Gem. Multiplier ${m1}×, cash out ${money(payout(10, 2, 1))}. Next gem: ${m2}×.`,
    );
    expect(dds()).toEqual([`${m1}×`, money(payout(10, 2, 1)), `${m2}×`]);

    await userEvent.click(tileAt(3));
    const before = useWallet.getState().balance;
    await userEvent.click(screen.getByRole('button', { name: 'Cash out' }));
    const won = payout(10, 2, 2);
    expect(useWallet.getState().balance).toBe(before + won);
    expect(status()).toHaveTextContent(`Cashed out ${money(won)}.`);
    expect(useMinesRound.getState().round).toBeNull();
    // full board revealed
    expect(tile(1, 1, 'mine')).toBeInTheDocument();
    expect(tile(1, 2, 'mine')).toBeInTheDocument();
    expect(tile(1, 5, 'gem')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start round' })).toBeEnabled();
  });

  it('hit a Mine: reveals the board, credits nothing', async () => {
    seed([2]);
    renderMines();
    const before = useWallet.getState().balance;
    await userEvent.click(tileAt(0));
    expect(status()).toHaveTextContent(`Mine. You lost ${money(10)}.`);
    expect(useWallet.getState().balance).toBe(before);
    expect(useMinesRound.getState().round).toBeNull();
    expect(tile(1, 1, 'mine')).toBeInTheDocument();
    expect(tile(1, 4, 'gem')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cash out' })).toBeDisabled();
    // further clicks do nothing
    await userEvent.click(tileAt(5));
    expect(status()).toHaveTextContent('Mine.');
  });

  it('last Gem auto cashes out (24 mines)', async () => {
    useMinesRound.setState({
      round: {
        bet: 1,
        mines: 24,
        minePositions: Array.from({ length: 24 }, (_, i) => i + 1),
        revealed: [],
      },
    });
    renderMines();
    const before = useWallet.getState().balance;
    await userEvent.click(tileAt(0));
    expect(before + 24).toBe(useWallet.getState().balance);
    expect(status()).toHaveTextContent(
      `Gem. All gems found. Cashed out ${money(24)}.`,
    );
    expect(useMinesRound.getState().round).toBeNull();
  });

  it('Pick random tile reveals exactly one unrevealed Tile using the injected RNG', async () => {
    seed([2]);
    renderMines({ createPickRng: () => () => 0 });
    await userEvent.click(
      screen.getByRole('button', { name: 'Pick random tile' }),
    );
    // unrevealed are 0,1,3,..: rng 0 -> index 0 which is a Mine here
    expect(status()).toHaveTextContent('Mine.');

    useMinesRound.setState({ round: null });
    seed([2]);
    renderMines({ createPickRng: () => () => 0.999 });
    await userEvent.click(
      screen.getAllByRole('button', { name: 'Pick random tile' })[1],
    );
    expect(useMinesRound.getState().round?.revealed).toEqual([2, 24]);
  });

  it('resumes after reload with Cash out intact', async () => {
    seed([2, 3]);
    const { unmount } = renderMines();
    unmount();
    const raw = localStorage.getItem(MINES_ROUND_KEY)!;
    useMinesRound.setState({ round: null });
    localStorage.setItem(MINES_ROUND_KEY, raw);
    await act(() => useMinesRound.persist.rehydrate());
    renderMines();

    expect(tile(1, 3, 'gem')).toBeInTheDocument();
    expect(screen.getByRole('spinbutton', { name: 'Mines' })).toHaveValue(2);
    const before = useWallet.getState().balance;
    await userEvent.click(screen.getByRole('button', { name: 'Cash out' }));
    expect(useWallet.getState().balance).toBe(before + payout(10, 2, 2));
  });

  it('does not pay twice when another tab already cashed out', async () => {
    seed([2]);
    renderMines();
    const before = useWallet.getState().balance;
    await userEvent.click(screen.getByRole('button', { name: 'Cash out' }));
    const paid = useWallet.getState().balance - before;
    expect(paid).toBe(payout(10, 2, 1));

    // stale tab: in-memory Round still there, storage says it is gone
    seed([2]);
    localStorage.setItem(
      MINES_ROUND_KEY,
      JSON.stringify({ state: { round: null }, version: 1 }),
    );
    await act(async () => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: MINES_ROUND_KEY }),
      );
      await Promise.resolve();
    });
    expect(useMinesRound.getState().round).toBeNull();
    const after = useWallet.getState().balance;
    expect(screen.getByRole('button', { name: 'Cash out' })).toBeDisabled();
    expect(useWallet.getState().balance).toBe(after);
  });

  it('reveals once and announces once on double click and on Enter', async () => {
    seed();
    renderMines();
    const user = userEvent.setup();
    await user.dblClick(tileAt(2));
    expect(useMinesRound.getState().round?.revealed).toEqual([2]);

    tileAt(3).focus();
    await user.keyboard('{Enter}');
    expect(useMinesRound.getState().round?.revealed).toEqual([2, 3]);
    await user.keyboard('{Enter}');
    expect(useMinesRound.getState().round?.revealed).toEqual([2, 3]);
  });

  it('keeps the Mine count input clamped', () => {
    renderMines();
    const input = screen.getByRole('spinbutton', { name: 'Mines' });
    const type = (v: string) =>
      fireEvent.change(input, { target: { value: v } });
    expect(input).toHaveValue(3);
    type('');
    fireEvent.blur(input);
    expect(input).toHaveValue(3);
    type('abc');
    fireEvent.blur(input);
    expect(input).toHaveValue(3);
    type('2.7');
    fireEvent.blur(input);
    expect(input).toHaveValue(2);
    type('99');
    fireEvent.blur(input);
    expect(input).toHaveValue(24);
    type('0');
    fireEvent.blur(input);
    expect(input).toHaveValue(1);
  });

  it('supports arrow, Home and End navigation with a roving tabindex', async () => {
    seed();
    renderMines();
    const user = userEvent.setup();
    tileAt(0).focus();
    expect(tileAt(0)).toHaveAttribute('tabindex', '0');
    expect(tileAt(1)).toHaveAttribute('tabindex', '-1');
    await user.keyboard('{ArrowRight}');
    expect(tileAt(1)).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(tileAt(6)).toHaveFocus();
    await user.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(tileAt(5)).toHaveFocus();
    await user.keyboard('{End}');
    expect(tileAt(9)).toHaveFocus();
    await user.keyboard('{ArrowRight}{ArrowUp}{ArrowUp}');
    expect(tileAt(4)).toHaveFocus();
    await user.keyboard('{Home}');
    expect(tileAt(0)).toHaveFocus();
    expect(tileAt(0)).toHaveAttribute('tabindex', '0');
    expect(tileAt(4)).toHaveAttribute('tabindex', '-1');
    await user.keyboard('{ArrowRight}{ArrowRight}{Enter}');
    expect(useMinesRound.getState().round?.revealed).toEqual([2]);
    expect(status()).toHaveTextContent('Gem.');
  });

  it('shows the insufficient funds prompt and opens settings', async () => {
    useWallet.setState({ balance: 5 });
    const openSettings = vi.fn();
    renderMines({ onOpenSettings: openSettings });
    expect(
      screen.getByText('Not enough balance for this bet.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start round' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Add money' }));
    expect(openSettings).toHaveBeenCalledOnce();
    expect(
      within(screen.getByRole('group', { name: 'Bet' })).getByRole('radio', {
        name: '10',
      }),
    ).toBeChecked();
  });
});
