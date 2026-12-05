import { describe, expect, it } from 'vitest';
import { formatBalance } from './formatBalance.ts';

const normalize = (s: string) => s.replace(/\u00a0/g, ' ');

describe('formatBalance', () => {
  it.each([
    [1000, 'PLN', '1 000,00 zł'],
    [1000, 'EUR', '€1,000.00'],
    [1000, 'USD', '$1,000.00'],
    [999, 'PLN', '999,00 zł'],
    [1234567.5, 'PLN', '1 234 567,50 zł'],
  ] as const)('formats %d %s as %s', (amount, currency, expected) => {
    expect(normalize(formatBalance(amount, currency))).toBe(expected);
  });
});
