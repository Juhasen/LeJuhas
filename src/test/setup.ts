import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import {
  DEFAULT_BALANCE,
  DEFAULT_CURRENCY,
  useWallet,
} from '../wallet/walletStore.ts';

// Vitest globals are off, so Testing Library cannot register its own cleanup.
afterEach(cleanup);

// Persist's setState writes to storage, so clear storage last.
afterEach(() => {
  useWallet.setState({ balance: DEFAULT_BALANCE, currency: DEFAULT_CURRENCY });
  localStorage.clear();
});
