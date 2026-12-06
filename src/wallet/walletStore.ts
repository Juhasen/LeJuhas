import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Currency } from '../lib/formatBalance.ts';

export const DEFAULT_BALANCE = 1000;
export const DEFAULT_CURRENCY: Currency = 'PLN';
export const CURRENCIES = ['PLN', 'EUR', 'USD'] as const;
export const MAX_ADD = 1_000_000;
export const MAX_BALANCE = 1_000_000_000;
export const PRESET_AMOUNTS = [100, 500, 1000];

const DEFAULTS = { balance: DEFAULT_BALANCE, currency: DEFAULT_CURRENCY };

/** Parses a custom add amount typed by the player; null when invalid. */
export function parseAddAmount(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const n = Number(trimmed);
  return n >= 1 && n <= MAX_ADD ? n : null;
}

function isValidPersisted(
  value: unknown,
): value is { balance: number; currency: Currency } {
  if (typeof value !== 'object' || value === null) return false;
  const { balance, currency } = value as Record<string, unknown>;
  return (
    Number.isInteger(balance) &&
    (balance as number) >= 0 &&
    (balance as number) <= MAX_BALANCE &&
    (CURRENCIES as readonly unknown[]).includes(currency)
  );
}

export type DepositResult = 'ok' | 'invalid' | 'limit';
export type WithdrawResult = 'ok' | 'invalid' | 'insufficient';
export type CreditResult = 'ok' | 'invalid';

export interface WalletState {
  balance: number;
  currency: Currency;
  deposit(amount: number): DepositResult;
  withdraw(amount: number): WithdrawResult;
  credit(amount: number): CreditResult;
  setCurrency(currency: Currency): void;
  reset(): void;
}

export const useWallet = create<WalletState>()(
  persist(
    (set, get) => ({
      ...DEFAULTS,
      deposit(amount) {
        if (!Number.isInteger(amount) || amount < 1 || amount > MAX_ADD) {
          return 'invalid';
        }
        const balance = get().balance + amount;
        if (balance > MAX_BALANCE) return 'limit';
        set({ balance });
        return 'ok';
      },
      withdraw(amount) {
        if (!Number.isInteger(amount) || amount < 1) {
          return 'invalid';
        }
        const current = get().balance;
        if (amount > current) return 'insufficient';
        set({ balance: current - amount });
        return 'ok';
      },
      credit(amount) {
        if (!Number.isInteger(amount) || amount < 1) {
          return 'invalid';
        }
        set({ balance: Math.min(MAX_BALANCE, get().balance + amount) });
        return 'ok';
      },
      setCurrency: (currency) => set({ currency }),
      reset: () => set({ balance: DEFAULT_BALANCE }),
    }),
    {
      name: 'lejuhas-wallet',
      version: 1,
      partialize: ({ balance, currency }) => ({ balance, currency }),
      // Validate both fields together; never keep half of a bad payload.
      // `current` is the live state on rehydrate, so fall back to DEFAULTS.
      merge: (persisted, current) =>
        isValidPersisted(persisted)
          ? {
              ...current,
              balance: persisted.balance,
              currency: persisted.currency,
            }
          : { ...current, ...DEFAULTS },
      // Unparseable JSON throws before merge runs, so restore the defaults here.
      // Deferred: on first load this runs inside create(), before useWallet exists.
      onRehydrateStorage: () => (_state, error) => {
        if (error) queueMicrotask(() => useWallet.setState(DEFAULTS));
      },
    },
  ),
);
