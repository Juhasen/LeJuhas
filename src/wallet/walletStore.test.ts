import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_BALANCE,
  DEFAULT_CURRENCY,
  MAX_ADD,
  MAX_BALANCE,
  parseAddAmount,
  useWallet,
} from './walletStore.ts';

const KEY = 'lejuhas-wallet';

function state() {
  const { balance, currency } = useWallet.getState();
  return { balance, currency };
}

describe('useWallet', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('starts at the defaults on a first visit and writes nothing', async () => {
    localStorage.clear();
    vi.resetModules();
    const fresh = await import('./walletStore.ts');
    const { balance, currency } = fresh.useWallet.getState();
    expect({ balance, currency }).toEqual({ balance: 1000, currency: 'PLN' });
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('replaces unparseable stored JSON with the defaults on first load', async () => {
    localStorage.setItem(KEY, '{not json');
    vi.resetModules();
    const fresh = await import('./walletStore.ts');
    await Promise.resolve();
    const { balance, currency } = fresh.useWallet.getState();
    expect({ balance, currency }).toEqual({ balance: 1000, currency: 'PLN' });
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual({
      state: { balance: 1000, currency: 'PLN' },
      version: 1,
    });
  });

  it('deposits a valid amount', () => {
    expect(useWallet.getState().deposit(100)).toBe('ok');
    expect(state().balance).toBe(1100);
  });

  it.each([0, -5, 12.5, Number.NaN, MAX_ADD + 1])(
    'rejects deposit(%s) as invalid without changing state',
    (amount) => {
      expect(useWallet.getState().deposit(amount)).toBe('invalid');
      expect(state()).toEqual({ balance: 1000, currency: 'PLN' });
    },
  );

  it('returns limit when the Balance would exceed MAX_BALANCE', () => {
    useWallet.setState({ balance: MAX_BALANCE - 10 });
    expect(useWallet.getState().deposit(11)).toBe('limit');
    expect(state().balance).toBe(MAX_BALANCE - 10);
    expect(useWallet.getState().deposit(10)).toBe('ok');
    expect(state().balance).toBe(MAX_BALANCE);
  });

  it('withdraws a valid amount', () => {
    expect(useWallet.getState().withdraw(50)).toBe('ok');
    expect(state().balance).toBe(950);
  });

  it('returns insufficient when withdrawing more than balance and allows exact balance', () => {
    expect(useWallet.getState().withdraw(1001)).toBe('insufficient');
    expect(state()).toEqual({ balance: 1000, currency: 'PLN' });
    expect(useWallet.getState().withdraw(1000)).toBe('ok');
    expect(state().balance).toBe(0);
  });

  it.each([0, -5, 12.5, Number.NaN])(
    'rejects withdraw(%s) as invalid without changing state',
    (amount) => {
      expect(useWallet.getState().withdraw(amount)).toBe('invalid');
      expect(state()).toEqual({ balance: 1000, currency: 'PLN' });
    },
  );

  it('credits a valid amount', () => {
    expect(useWallet.getState().credit(250)).toBe('ok');
    expect(state().balance).toBe(1250);
  });

  it('clamps credit at MAX_BALANCE and returns ok', () => {
    useWallet.setState({ balance: MAX_BALANCE - 50 });
    expect(useWallet.getState().credit(200)).toBe('ok');
    expect(state().balance).toBe(MAX_BALANCE);
  });

  it.each([0, -5, 12.5, Number.NaN])(
    'rejects credit(%s) as invalid without changing state',
    (amount) => {
      expect(useWallet.getState().credit(amount)).toBe('invalid');
      expect(state()).toEqual({ balance: 1000, currency: 'PLN' });
    },
  );

  it('changes only the currency', () => {
    useWallet.getState().setCurrency('EUR');
    expect(state()).toEqual({ balance: 1000, currency: 'EUR' });
  });

  it('resets the Balance and keeps the currency', () => {
    useWallet.getState().deposit(500);
    useWallet.getState().setCurrency('USD');
    useWallet.getState().reset();
    expect(state()).toEqual({ balance: DEFAULT_BALANCE, currency: 'USD' });
  });

  it('persists writes to localStorage', () => {
    useWallet.getState().deposit(250);
    useWallet.getState().setCurrency('EUR');
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual({
      state: { balance: 1250, currency: 'EUR' },
      version: 1,
    });
  });

  it('rehydrates a valid stored payload', async () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({ state: { balance: 4321, currency: 'USD' }, version: 1 }),
    );
    await useWallet.persist.rehydrate();
    expect(state()).toEqual({ balance: 4321, currency: 'USD' });
  });

  const bad: Array<[string, string]> = [
    ['invalid JSON', '{not json'],
    ['null state', JSON.stringify({ state: null, version: 1 })],
    [
      'string balance',
      JSON.stringify({ state: { balance: '5', currency: 'PLN' }, version: 1 }),
    ],
    [
      'negative balance',
      JSON.stringify({ state: { balance: -5, currency: 'PLN' }, version: 1 }),
    ],
    [
      'non-integer balance',
      JSON.stringify({ state: { balance: 1.5, currency: 'PLN' }, version: 1 }),
    ],
    [
      'balance over MAX_BALANCE',
      JSON.stringify({
        state: { balance: MAX_BALANCE + 1, currency: 'PLN' },
        version: 1,
      }),
    ],
    [
      'unknown currency',
      JSON.stringify({ state: { balance: 5, currency: 'GBP' }, version: 1 }),
    ],
    ['missing fields', JSON.stringify({ state: {}, version: 1 })],
  ];

  it.each(bad)('falls back to the defaults on %s', async (_, raw) => {
    useWallet.getState().deposit(500);
    useWallet.getState().setCurrency('EUR');
    localStorage.setItem(KEY, raw);
    await expect(useWallet.persist.rehydrate()).resolves.toBeUndefined();
    expect(state()).toEqual({
      balance: DEFAULT_BALANCE,
      currency: DEFAULT_CURRENCY,
    });
  });

  it('falls back to the defaults on an unknown stored version', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    useWallet.getState().deposit(500);
    useWallet.getState().setCurrency('EUR');
    localStorage.setItem(
      KEY,
      JSON.stringify({ state: { balance: 77, currency: 'USD' }, version: 0 }),
    );
    await useWallet.persist.rehydrate();
    expect(error).toHaveBeenCalled();
    expect(state()).toEqual({ balance: 1000, currency: 'PLN' });
  });
});

describe('parseAddAmount', () => {
  it.each([
    ['1', 1],
    [' 250 ', 250],
    ['1000000', 1_000_000],
  ])('accepts %j', (raw, n) => {
    expect(parseAddAmount(raw)).toBe(n);
  });

  it.each(['', '0', '-5', '12.5', '1e3', 'abc', '1000001'])(
    'rejects %j',
    (raw) => {
      expect(parseAddAmount(raw)).toBeNull();
    },
  );
});
