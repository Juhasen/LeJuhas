import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { describe, expect, it } from 'vitest';
import { formatBalance, formatNet } from '../lib/formatBalance.ts';
import { routes } from '../router.tsx';
import { useHistory, type HistoryEntry } from '../wallet/historyStore.ts';
import { useWallet } from '../wallet/walletStore.ts';

const time = new Intl.DateTimeFormat('pl-PL', {
  dateStyle: 'short',
  timeStyle: 'medium',
});

function seed(entries: Partial<HistoryEntry>[]) {
  useHistory.setState({
    entries: entries.map((e, i) => ({
      id: `id-${i}`,
      gameSlug: 'slot-machine',
      timestamp: new Date(2026, 0, 10 + i, 12).getTime(),
      bet: 10,
      payout: 0,
      summary: 'No win',
      ...e,
    })),
  });
}

function renderHistory() {
  render(
    <RouterProvider
      router={createMemoryRouter(routes, { initialEntries: ['/history'] })}
    />,
  );
}

const rows = () => screen.getAllByRole('row').slice(1);

describe('History page', () => {
  it('renders from the top bar link', async () => {
    render(
      <RouterProvider
        router={createMemoryRouter(routes, { initialEntries: ['/'] })}
      />,
    );
    await userEvent.click(screen.getByRole('link', { name: 'History' }));
    expect(
      screen.getByRole('heading', { name: 'History', level: 1 }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'History' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('shows the empty message', () => {
    renderHistory();
    expect(
      screen.getByText('No rounds yet. Play a game and it shows up here.'),
    ).toBeInTheDocument();
  });

  it('lists newest first with totals and formatted time', () => {
    seed([
      { bet: 10, payout: 0 },
      { bet: 10, payout: 50, summary: 'Win: Middle row' },
    ]);
    renderHistory();
    const r = rows();
    expect(r).toHaveLength(2);
    expect(within(r[0]).getByText('Win: Middle row')).toBeInTheDocument();
    expect(
      within(r[0]).getByText(time.format(new Date(2026, 0, 11, 12))),
    ).toBeInTheDocument();
    expect(within(r[0]).getByText('Slot Machine')).toBeInTheDocument();
    expect(within(r[0]).getAllByRole('cell')[4].textContent).toBe(
      formatNet(40, 'PLN'),
    );

    const totals = (label: string) =>
      screen.getByText(label).nextElementSibling!.textContent;
    expect(totals('Rounds played')).toBe('2');
    expect(totals('Total wagered')).toBe(formatBalance(20, 'PLN'));
    expect(totals('Total won')).toBe(formatBalance(50, 'PLN'));
    expect(totals('Net result')).toBe(formatNet(30, 'PLN'));
    expect(totals('Biggest win')).toBe(formatBalance(40, 'PLN'));
  });

  it('follows the wallet currency', () => {
    seed([{ bet: 10, payout: 50 }]);
    useWallet.setState({ currency: 'EUR' });
    renderHistory();
    expect(
      screen.getAllByText(formatBalance(50, 'EUR')).length,
    ).toBeGreaterThan(0);
  });

  it('filters by game and clears filters', async () => {
    seed([
      { gameSlug: 'slot-machine' },
      { gameSlug: 'mines', summary: 'Cashed' },
    ]);
    renderHistory();
    expect(rows()).toHaveLength(2);
    await userEvent.selectOptions(screen.getByLabelText('Game'), 'mines');
    expect(rows()).toHaveLength(1);
    await userEvent.click(
      screen.getByRole('button', { name: 'Clear filters' }),
    );
    expect(rows()).toHaveLength(2);
    expect(
      screen.queryByRole('button', { name: 'Clear filters' }),
    ).not.toBeInTheDocument();
  });

  it('filters by date and shows the no-match message', async () => {
    seed([{}, {}, {}]); // Jan 10, 11, 12
    renderHistory();
    await userEvent.type(screen.getByLabelText('From'), '2026-01-11');
    await userEvent.type(screen.getByLabelText('To'), '2026-01-11');
    expect(rows()).toHaveLength(1);
    await userEvent.clear(screen.getByLabelText('To'));
    await userEvent.type(screen.getByLabelText('To'), '2026-01-05');
    expect(
      screen.getByText('No rounds match these filters.'),
    ).toBeInTheDocument();
  });

  it('shows 100 rows then more on request', async () => {
    seed(Array.from({ length: 230 }, () => ({})));
    renderHistory();
    expect(rows()).toHaveLength(100);
    await userEvent.click(screen.getByRole('button', { name: 'Show more' }));
    expect(rows()).toHaveLength(200);
    await userEvent.click(screen.getByRole('button', { name: 'Show more' }));
    expect(rows()).toHaveLength(230);
    expect(
      screen.queryByRole('button', { name: 'Show more' }),
    ).not.toBeInTheDocument();
  });
});
