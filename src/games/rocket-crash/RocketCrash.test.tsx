import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatBalance } from '../../lib/formatBalance.ts';
import { useWallet } from '../../wallet/walletStore.ts';
import { HISTORY_LIMIT, RTP, payout, timeForMultiplier } from './math.ts';
import { RocketCrash, type RocketCrashProps } from './RocketCrash.tsx';

const money = (n: number) => formatBalance(n, 'PLN').replace(/\s/g, ' ');
const normalize = (el: Element | null) =>
  (el?.textContent ?? '').replace(/\s/g, ' ');

/** Pick u so drawCrashPoint returns exactly `crash` (for 1 < crash < 1000). */
const rngForCrash = (crash: number) => () => () => 1 - RTP / crash;

function createClock(start = 1000) {
  let current = start;
  return {
    now: () => current,
    advance(ms: number) {
      current += ms;
    },
    set(ms: number) {
      current = ms;
    },
  };
}

function renderGame(props: RocketCrashProps = {}) {
  return render(
    <MemoryRouter>
      <RocketCrash {...props} />
    </MemoryRouter>,
  );
}

describe('RocketCrash', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useWallet.setState({ balance: 1000, currency: 'PLN' });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts a round, deducts the bet, and locks bet and auto cash-out controls', () => {
    const clock = createClock();
    renderGame({ createRoundRng: rngForCrash(5), now: clock.now });

    expect(screen.getByText('No crashes yet')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Start round' }));

    expect(useWallet.getState().balance).toBe(990);
    expect(screen.getByRole('radio', { name: '25' })).toBeDisabled();
    expect(screen.getByLabelText(/auto cash-out/i)).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cash out' })).toBeEnabled();
  });

  it('shows insufficient balance hint and invokes onOpenSettings', () => {
    useWallet.setState({ balance: 5 });
    const onOpenSettings = vi.fn();
    renderGame({ onOpenSettings });

    expect(
      screen.getByText('Not enough balance for this bet.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start round' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Add money' }));
    expect(onOpenSettings).toHaveBeenCalledOnce();
    expect(
      within(screen.getByRole('group', { name: 'Bet' })).getByRole('radio', {
        name: '10',
      }),
    ).toBeChecked();
  });

  it('validates auto cash-out input and disables start when invalid', () => {
    renderGame();
    const input = screen.getByLabelText(/auto cash-out/i);
    const start = screen.getByRole('button', { name: 'Start round' });

    fireEvent.change(input, { target: { value: '1.00' } });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    const describedBy = input.getAttribute('aria-describedby');
    expect(describedBy).toBeTruthy();
    expect(document.getElementById(describedBy!)?.textContent).toBeTruthy();
    expect(start).toBeDisabled();

    fireEvent.change(input, { target: { value: '2,50' } });
    expect(input).not.toHaveAttribute('aria-invalid', 'true');
    expect(start).toBeEnabled();
  });

  it('allows manual cash-out before crash and keeps the round running until crash', () => {
    const clock = createClock();
    const crashPoint = 5.0;
    const cashOutTime = timeForMultiplier(2.0);
    const crashTime = timeForMultiplier(crashPoint);

    renderGame({ createRoundRng: rngForCrash(crashPoint), now: clock.now });
    fireEvent.click(screen.getByRole('button', { name: 'Start round' }));
    expect(useWallet.getState().balance).toBe(990);

    act(() => {
      clock.advance(cashOutTime);
      vi.advanceTimersByTime(0);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Cash out' }));

    const expectedPayout = payout(10, 2.0);
    expect(useWallet.getState().balance).toBe(990 + expectedPayout);
    expect(normalize(screen.getByRole('status'))).toContain(
      `Cashed out at 2.00× for ${money(expectedPayout)}.`,
    );
    // Round is still running visually until crash: history is still empty.
    expect(screen.getByText('No crashes yet')).toBeInTheDocument();

    act(() => {
      clock.set(1000 + crashTime + 10);
      vi.advanceTimersByTime(Math.ceil(crashTime) + 50);
    });

    expect(screen.queryByText('No crashes yet')).not.toBeInTheDocument();
    const list = screen.getByRole('list', { name: /crash history/i });
    expect(within(list).getByText('5.00×')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start round' })).toBeEnabled();
  });

  it('handles instant crash at 1.00× immediately with no payout', () => {
    const clock = createClock();
    renderGame({ createRoundRng: () => () => 0, now: clock.now });

    fireEvent.click(screen.getByRole('button', { name: 'Start round' }));

    expect(useWallet.getState().balance).toBe(990);
    expect(normalize(screen.getByRole('status'))).toContain(
      'Crashed at 1.00×.',
    );
    const list = screen.getByRole('list', { name: /crash history/i });
    expect(within(list).getByText('1.00×')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start round' })).toBeEnabled();
  });

  it('executes auto cash-out at exact target even when tab is throttled past it', () => {
    const clock = createClock();
    const crashPoint = 10.0;
    const target = 2.0;
    const targetTime = timeForMultiplier(target);

    renderGame({ createRoundRng: rngForCrash(crashPoint), now: clock.now });
    fireEvent.change(screen.getByLabelText(/auto cash-out/i), {
      target: { value: '2.00' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Start round' }));

    // Simulate tab throttling jumping way past the target time (but before crash)
    act(() => {
      clock.set(1000 + targetTime + 8000);
      vi.advanceTimersByTime(Math.ceil(targetTime) + 10);
    });

    const expectedPayout = payout(10, target);
    expect(useWallet.getState().balance).toBe(990 + expectedPayout);
    expect(normalize(screen.getByRole('status'))).toContain(
      `Auto cashed out at 2.00× for ${money(expectedPayout)}.`,
    );
  });

  it('reschedules auto cash-out when timer wakes slightly early', () => {
    const clock = createClock();
    const crashPoint = 5.0;
    const target = 2.0;
    const targetTime = timeForMultiplier(target);

    renderGame({ createRoundRng: rngForCrash(crashPoint), now: clock.now });
    fireEvent.change(screen.getByLabelText(/auto cash-out/i), {
      target: { value: '2.00' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Start round' }));

    // Wake up 5ms before targetTime: must NOT settle or drop auto cash-out
    act(() => {
      clock.set(1000 + targetTime - 5);
      vi.advanceTimersByTime(Math.ceil(targetTime));
    });
    expect(useWallet.getState().balance).toBe(990);

    // Now advance past targetTime so the rescheduled timer fires
    act(() => {
      clock.set(1000 + targetTime + 1);
      vi.advanceTimersByTime(10);
    });
    expect(useWallet.getState().balance).toBe(990 + payout(10, target));
  });

  it('settles on unmount: credits auto cash-out if strictly below crash, loses otherwise, never double-credits', () => {
    // Case 1: auto cash-out beats crash -> credits on unmount
    const clock1 = createClock();
    const first = renderGame({
      createRoundRng: rngForCrash(5.0),
      now: clock1.now,
    });
    fireEvent.change(screen.getByLabelText(/auto cash-out/i), {
      target: { value: '2.00' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Start round' }));
    expect(useWallet.getState().balance).toBe(990);
    first.unmount();
    expect(useWallet.getState().balance).toBe(990 + payout(10, 2.0));

    // Case 2: no auto cash-out -> bet lost on unmount
    useWallet.setState({ balance: 1000 });
    const clock2 = createClock();
    const second = renderGame({
      createRoundRng: rngForCrash(5.0),
      now: clock2.now,
    });
    fireEvent.click(screen.getByRole('button', { name: 'Start round' }));
    second.unmount();
    expect(useWallet.getState().balance).toBe(990);

    // Case 3: already manually cashed out -> unmount does NOT double-credit
    useWallet.setState({ balance: 1000 });
    const clock3 = createClock();
    const third = renderGame({
      createRoundRng: rngForCrash(5.0),
      now: clock3.now,
    });
    fireEvent.click(screen.getByRole('button', { name: 'Start round' }));
    act(() => {
      clock3.advance(timeForMultiplier(2.0));
    });
    fireEvent.click(screen.getByRole('button', { name: 'Cash out' }));
    expect(useWallet.getState().balance).toBe(990 + payout(10, 2.0));
    third.unmount();
    expect(useWallet.getState().balance).toBe(990 + payout(10, 2.0));
  });

  it('keeps at most 20 crash points in history, newest first', () => {
    let round = 0;
    const crashes = Array.from({ length: HISTORY_LIMIT + 3 }, (_, i) => i + 1);
    const clock = createClock();

    renderGame({
      createRoundRng: () => {
        const c = crashes[round++];
        // Use instant crash for index 0, otherwise exact RNG
        return c === 1 ? () => 0 : () => 1 - RTP / c;
      },
      now: clock.now,
    });

    for (let i = 0; i < crashes.length; i++) {
      const c = crashes[i];
      fireEvent.click(screen.getByRole('button', { name: 'Start round' }));
      if (c > 1) {
        const crashTime = timeForMultiplier(c);
        act(() => {
          clock.advance(crashTime + 10);
          vi.advanceTimersByTime(Math.ceil(crashTime) + 50);
        });
      }
    }

    const list = screen.getByRole('list', { name: /crash history/i });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(HISTORY_LIMIT);
    expect(items[0]).toHaveTextContent(`${crashes[crashes.length - 1]}.00×`);
    expect(items[HISTORY_LIMIT - 1]).toHaveTextContent('4.00×');
  });

  it('documents the leaving-mid-round rule in the help section', () => {
    renderGame();
    const summary = screen.getByText(/how to play/i);
    const details = summary.closest('details');
    expect(details).not.toBeNull();
    expect(details!.textContent).toMatch(/leaving this page mid-round/i);
    expect(details!.textContent).toMatch(/auto cash-out/i);
  });
});
