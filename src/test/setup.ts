import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';
import { useMinesRound } from '../games/mines/roundStore.ts';
import {
  DEFAULT_BALANCE,
  DEFAULT_CURRENCY,
  useWallet,
} from '../wallet/walletStore.ts';

// Lazy route chunks load slowly when the whole suite runs in parallel.
configure({ asyncUtilTimeout: 5000 });

// Vitest globals are off, so Testing Library cannot register its own cleanup.
afterEach(cleanup);

// Persist's setState writes to storage, so clear storage last.
afterEach(() => {
  useWallet.setState({ balance: DEFAULT_BALANCE, currency: DEFAULT_CURRENCY });
  useMinesRound.setState({ round: null });
  localStorage.clear();
});

// jsdom lacks <dialog> behaviour: open/close and method="dialog" forms.
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    if (!this.hasAttribute('open')) return;
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
  document.addEventListener('submit', (event) => {
    const form = event.target as HTMLFormElement;
    if (form.getAttribute('method') !== 'dialog') return;
    event.preventDefault();
    form.closest('dialog')?.close();
  });
}
