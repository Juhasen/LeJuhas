import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatBalance } from '../../lib/formatBalance.ts';
import { useWallet } from '../../wallet/walletStore.ts';
import { TABLE_LIMIT } from './bets.ts';
import { Roulette } from './Roulette.tsx';

function fixedRng(pocket: number): () => () => number {
  return () => () => (pocket + 0.5) / 37;
}

function sequenceRng(pockets: number[]): () => () => number {
  let i = 0;
  return () => () => {
    const pocket = pockets[i % pockets.length];
    i++;
    return (pocket + 0.5) / 37;
  };
}

function renderRoulette(
  props: {
    createRoundRng?: () => () => number;
    spinDurationMs?: number;
    onOpenSettings?: () => void;
  } = {},
) {
  return render(
    <MemoryRouter>
      <Roulette spinDurationMs={0} {...props} />
    </MemoryRouter>,
  );
}

describe('Roulette', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('disables Spin wheel with no bets and lets players place, undo, clear, and update aria-labels', async () => {
    const user = userEvent.setup();
    renderRoulette({ createRoundRng: fixedRng(17) });

    const spinBtn = screen.getByRole('button', { name: 'Spin wheel' });
    expect(spinBtn).toBeDisabled();

    // Select 10 chip
    await user.click(screen.getByRole('radio', { name: '10' }));

    // Place a split bet on 17/20
    const splitBtn = screen.getByRole('button', { name: 'Split 17/20' });
    await user.click(splitBtn);
    expect(
      screen.getByRole('button', { name: 'Split 17/20, 10 staked' }),
    ).toBeInTheDocument();
    expect(spinBtn).toBeEnabled();

    // Place another bet via keyboard Enter
    const straight17 = screen.getByRole('button', { name: 'Straight 17' });
    straight17.focus();
    await user.keyboard('{Enter}');
    expect(
      screen.getByRole('button', { name: 'Straight 17, 10 staked' }),
    ).toBeInTheDocument();

    // Undo removes Straight 17
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(
      screen.getByRole('button', { name: 'Straight 17' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Split 17/20, 10 staked' }),
    ).toBeInTheDocument();

    // Clear removes all bets
    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(
      screen.getByRole('button', { name: 'Split 17/20' }),
    ).toBeInTheDocument();
    expect(spinBtn).toBeDisabled();
  });

  it('settles synchronously at spinDurationMs=0, updates wallet, highlights pocket, and supports rebet', async () => {
    const user = userEvent.setup();
    const initial = useWallet.getState().balance;
    renderRoulette({ createRoundRng: fixedRng(17) });

    await user.click(screen.getByRole('radio', { name: '10' }));
    await user.click(screen.getByRole('button', { name: 'Straight 17' }));
    await user.click(screen.getByRole('button', { name: 'Split 17/20' }));

    await user.click(screen.getByRole('button', { name: 'Spin wheel' }));

    // 17 wins Straight (360) + Split (180) = 540 gross return, 20 staked => +520 net
    expect(useWallet.getState().balance).toBe(initial + 520);

    const status = screen.getByRole('status');
    expect(status.textContent).toMatch(/17/);
    expect(status.textContent).toMatch(/black/i);
    expect(status.textContent).toContain(
      formatBalance(540, useWallet.getState().currency),
    );

    const winningPocket = document.querySelector('[data-pocket="17"]');
    expect(winningPocket).toHaveAttribute('data-winning', 'true');

    // Rebet restores previous bets and clears winning pocket highlight
    await user.click(screen.getByRole('button', { name: 'Rebet' }));
    expect(
      screen.getByRole('button', { name: 'Straight 17, 10 staked' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Split 17/20, 10 staked' }),
    ).toBeInTheDocument();
    expect(document.querySelector('[data-winning="true"]')).toBeNull();
  });

  it('announces insufficient balance and table limit rejections without changing stake', async () => {
    const user = userEvent.setup();
    useWallet.setState({ balance: 15 });
    renderRoulette({ createRoundRng: fixedRng(0) });

    await user.click(screen.getByRole('radio', { name: '25' }));
    await user.click(screen.getByRole('button', { name: 'Red' }));
    expect(screen.getByRole('status').textContent).toMatch(
      /insufficient balance/i,
    );
    expect(screen.getByRole('button', { name: 'Spin wheel' })).toBeDisabled();

    // Test table limit
    useWallet.setState({ balance: 50_000 });
    await user.click(screen.getByRole('radio', { name: '100' }));
    const redBtn = screen.getByRole('button', { name: 'Red' });
    for (let i = 0; i < TABLE_LIMIT / 100; i++) {
      fireEvent.click(redBtn);
    }
    await user.click(screen.getByRole('button', { name: 'Black' }));
    expect(screen.getByRole('status').textContent).toContain(
      `table limit of ${formatBalance(TABLE_LIMIT, useWallet.getState().currency)}`,
    );
  });

  it('keeps result highlight when a rejected chip is clicked after a round', async () => {
    const user = userEvent.setup();
    useWallet.setState({ balance: 10 });
    renderRoulette({ createRoundRng: fixedRng(17) });

    await user.click(screen.getByRole('radio', { name: '10' }));
    await user.click(screen.getByRole('button', { name: 'Red' }));
    await user.click(screen.getByRole('button', { name: 'Spin wheel' }));

    // Lost 10 => balance is 0, winning pocket 17 is highlighted
    expect(document.querySelector('[data-pocket="17"]')).toHaveAttribute(
      'data-winning',
      'true',
    );
    await user.click(screen.getByRole('button', { name: 'Black' }));
    expect(screen.getByRole('status').textContent).toMatch(
      /insufficient balance/i,
    );
    expect(document.querySelector('[data-pocket="17"]')).toHaveAttribute(
      'data-winning',
      'true',
    );
  });

  it('shows Add money button when balance is below the smallest chip', async () => {
    const user = userEvent.setup();
    const onOpenSettings = vi.fn();
    useWallet.setState({ balance: 0 });
    renderRoulette({ onOpenSettings });

    const addBtn = screen.getByRole('button', { name: 'Add money' });
    await user.click(addBtn);
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });

  it('credits pending payout when unmounted mid-spin', () => {
    vi.useFakeTimers();
    const initial = useWallet.getState().balance;
    const { unmount } = renderRoulette({
      createRoundRng: fixedRng(17),
      spinDurationMs: 3600,
    });

    fireEvent.click(screen.getByRole('radio', { name: '10' }));
    fireEvent.click(screen.getByRole('button', { name: 'Straight 17' }));
    fireEvent.click(screen.getByRole('button', { name: 'Spin wheel' }));

    // Immediately after spin start, bet is withdrawn
    expect(useWallet.getState().balance).toBe(initial - 10);

    // Unmount before timer finishes
    unmount();

    // Pending winning payout (360) must be credited
    expect(useWallet.getState().balance).toBe(initial - 10 + 360);

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    // Should not double-credit
    expect(useWallet.getState().balance).toBe(initial - 10 + 360);
  });

  it('formats negative net without double sign on partial-return rounds', async () => {
    const user = userEvent.setup();
    renderRoulette({ createRoundRng: fixedRng(17) });

    // Stake 100 on Red (loses on 17 Black) and 10 on Black (returns 20 => net -90)
    await user.click(screen.getByRole('radio', { name: '100' }));
    await user.click(screen.getByRole('button', { name: 'Red' }));
    await user.click(screen.getByRole('radio', { name: '10' }));
    await user.click(screen.getByRole('button', { name: 'Black' }));
    await user.click(screen.getByRole('button', { name: 'Spin wheel' }));

    const status = screen.getByRole('status').textContent ?? '';
    const currency = useWallet.getState().currency;
    expect(status).not.toContain('+-');
    expect(status).toContain(formatBalance(20, currency));
    expect(status).toContain(`net ${formatBalance(-90, currency)}`);
  });

  it('caps visible history at 20 and updates disjoint hot/cold summary after rounds', () => {
    const pockets = [
      ...Array.from({ length: 21 }, (_, i) => (i % 2 === 0 ? 17 : 5)),
      0,
    ];
    renderRoulette({ createRoundRng: sequenceRng(pockets) });

    fireEvent.click(screen.getByRole('radio', { name: '1' }));
    const redBtn = screen.getByRole('button', { name: 'Red' });
    const spinBtn = screen.getByRole('button', { name: 'Spin wheel' });

    for (let i = 0; i < 22; i++) {
      fireEvent.click(redBtn);
      fireEvent.click(spinBtn);
    }

    const historyItems = screen
      .getByRole('list', { name: 'Recent numbers' })
      .querySelectorAll('li');
    expect(historyItems).toHaveLength(20);
    expect(historyItems[0]).toHaveAttribute('aria-label', '0 Green');
    expect(historyItems[1]).toHaveAttribute('aria-label', '17 Black');

    const hotItems = Array.from(
      screen.getByRole('list', { name: 'Hot numbers' }).querySelectorAll('li'),
    );
    const coldItems = Array.from(
      screen.getByRole('list', { name: 'Cold numbers' }).querySelectorAll('li'),
    );

    expect(hotItems.map((el) => el.getAttribute('aria-label'))).toEqual([
      '17 Black, 11 hits',
      '5 Red, 10 hits',
      '0 Green, 1 hit',
    ]);
    expect(coldItems.map((el) => el.getAttribute('aria-label'))).toEqual([
      '1 Red, 0 hits',
      '2 Black, 0 hits',
      '3 Red, 0 hits',
      '4 Black, 0 hits',
    ]);

    const hotNumbers = new Set(
      hotItems.map((el) => el.getAttribute('aria-label')?.split(' ')[0]),
    );
    for (const el of coldItems) {
      const num = el.getAttribute('aria-label')?.split(' ')[0];
      expect(hotNumbers.has(num)).toBe(false);
    }
  });
});
