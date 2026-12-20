import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { describe, expect, it } from 'vitest';
import { formatBalance } from '../lib/formatBalance.ts';
import { routes } from '../router.tsx';
import { recordRound, useHistory } from '../wallet/historyStore.ts';

const ERROR = 'Enter a whole amount from 1 to 1 000 000.';

async function openSettings() {
  render(
    <RouterProvider
      router={createMemoryRouter(routes, { initialEntries: ['/'] })}
    />,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Settings' }));
  return screen.getByRole('dialog', { name: 'Settings' });
}

function topBarBalance() {
  return screen.getByLabelText('Balance').textContent;
}

async function addCustom(value: string) {
  const input = screen.getByLabelText('Custom amount');
  await userEvent.clear(input);
  await userEvent.type(input, value);
  await userEvent.click(screen.getByRole('button', { name: 'Add' }));
  return input;
}

describe('Settings dialog', () => {
  it('opens from the Settings button', async () => {
    const dialog = await openSettings();
    expect(dialog).toHaveAttribute('open');
  });

  it('changes the display currency without converting', async () => {
    await openSettings();
    await userEvent.click(screen.getByRole('radio', { name: 'EUR' }));
    expect(topBarBalance()).toBe(formatBalance(1000, 'EUR'));
  });

  it('adds a preset amount', async () => {
    await openSettings();
    await userEvent.click(screen.getByRole('button', { name: '+500' }));
    expect(topBarBalance()).toBe(formatBalance(1500, 'PLN'));
    expect(
      screen.getByText(
        `Added ${formatBalance(500, 'PLN').replace(/\s/g, ' ')}`,
      ),
    ).toHaveAttribute('role', 'status');
  });

  it('adds a custom amount and clears the input', async () => {
    await openSettings();
    await userEvent.click(screen.getByRole('button', { name: '+500' }));
    const input = await addCustom('250');
    expect(topBarBalance()).toBe(formatBalance(1750, 'PLN'));
    expect(input).toHaveValue('');
  });

  it('rejects a custom 0 with an error', async () => {
    await openSettings();
    const input = await addCustom('0');
    expect(screen.getByText(ERROR)).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription(
      /^Enter a whole amount from 1 to 1\s000\s000\.$/,
    );
    expect(input).toHaveValue('0');
    expect(topBarBalance()).toBe(formatBalance(1000, 'PLN'));
  });

  it('rejects a custom amount over the cap', async () => {
    await openSettings();
    await addCustom('1000001');
    expect(screen.getByText(ERROR)).toBeInTheDocument();
  });

  it('resets the wallet', async () => {
    await openSettings();
    await userEvent.click(screen.getByRole('button', { name: '+500' }));
    await userEvent.click(screen.getByRole('button', { name: 'Reset wallet' }));
    expect(topBarBalance()).toBe(formatBalance(1000, 'PLN'));
    expect(screen.getByText('Wallet reset')).toHaveAttribute('role', 'status');
  });

  it('reset wallet also clears the round history', async () => {
    recordRound({ gameSlug: 'slot-machine', bet: 10, payout: 0, summary: 'x' });
    await openSettings();
    await userEvent.click(screen.getByRole('button', { name: 'Reset wallet' }));
    expect(useHistory.getState().entries).toEqual([]);
    expect(screen.getByText('Wallet reset')).toBeInTheDocument();
  });

  it('closes from the close button and clears the form', async () => {
    const dialog = await openSettings();
    await addCustom('abc');
    await userEvent.click(
      screen.getByRole('button', { name: 'Close settings' }),
    );
    expect(dialog).not.toHaveAttribute('open');
    await userEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.getByLabelText('Custom amount')).toHaveValue('');
    expect(screen.queryByText(ERROR)).not.toBeInTheDocument();
  });
});
