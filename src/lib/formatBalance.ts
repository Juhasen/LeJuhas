export type Currency = 'PLN' | 'EUR' | 'USD';

const LOCALES: Record<Currency, string> = {
  PLN: 'pl-PL',
  EUR: 'en-IE',
  USD: 'en-US',
};

export function formatBalance(amount: number, currency: Currency): string {
  // useGrouping 'always': pl-PL CLDR otherwise skips grouping for 4-digit numbers.
  return new Intl.NumberFormat(LOCALES[currency], {
    style: 'currency',
    currency,
    useGrouping: 'always',
  }).format(amount);
}

/** Like formatBalance, with a leading + for a positive net. */
export function formatNet(net: number, currency: Currency): string {
  return (net > 0 ? '+' : '') + formatBalance(net, currency);
}
