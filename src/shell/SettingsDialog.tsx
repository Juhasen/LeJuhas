import { useState, type FormEvent, type RefObject } from 'react';
import { formatBalance } from '../lib/formatBalance.ts';
import {
  CURRENCIES,
  PRESET_AMOUNTS,
  parseAddAmount,
  useWallet,
} from '../wallet/walletStore.ts';
import { useHistory } from '../wallet/historyStore.ts';

// Non-breaking spaces keep the number on one line.
const AMOUNT_ERROR = 'Enter a whole amount from 1 to 1 000 000.';
const LIMIT_ERROR = 'Balance limit reached.';
const presetLabel = new Intl.NumberFormat('pl-PL', { useGrouping: 'always' });

export function SettingsDialog({
  ref,
}: {
  ref: RefObject<HTMLDialogElement | null>;
}) {
  const balance = useWallet((s) => s.balance);
  const currency = useWallet((s) => s.currency);
  const deposit = useWallet((s) => s.deposit);
  const setCurrency = useWallet((s) => s.setCurrency);
  const reset = useWallet((s) => s.reset);

  const [custom, setCustom] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  function showStatus(message: string) {
    setError('');
    setStatus(message);
  }

  function addPreset(amount: number) {
    const result = deposit(amount);
    if (result === 'ok') showStatus(`Added ${formatBalance(amount, currency)}`);
    else showStatus(LIMIT_ERROR);
  }

  function addCustom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = parseAddAmount(custom);
    setStatus('');
    if (amount === null) {
      setError(AMOUNT_ERROR);
      return;
    }
    if (deposit(amount) === 'limit') {
      setError(LIMIT_ERROR);
      return;
    }
    setCustom('');
    showStatus(`Added ${formatBalance(amount, currency)}`);
  }

  function clear() {
    setCustom('');
    setError('');
    setStatus('');
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="settings-title"
      className="settings"
      onClose={clear}
      onClick={(event) => {
        // The panel covers the dialog box, so only backdrop clicks land here.
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      <div className="settings__panel">
        <div className="settings__header">
          <h2 id="settings-title">Settings</h2>
          <form method="dialog">
            <button aria-label="Close settings" className="icon-button">
              <svg
                aria-hidden="true"
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </form>
        </div>
        <output
          aria-label="Current balance"
          aria-live="off"
          className="settings__balance"
        >
          {formatBalance(balance, currency)}
        </output>

        <fieldset className="settings__currency">
          <legend>Currency</legend>
          {CURRENCIES.map((code) => (
            <label key={code}>
              <input
                type="radio"
                name="currency"
                value={code}
                checked={currency === code}
                onChange={() => {
                  setCurrency(code);
                  showStatus('');
                }}
              />
              {code}
            </label>
          ))}
        </fieldset>

        <section aria-labelledby="add-money-title">
          <h3 id="add-money-title">Add money</h3>
          <div className="settings__presets">
            {PRESET_AMOUNTS.map((amount) => (
              <button
                key={amount}
                type="button"
                className="settings__button"
                onClick={() => addPreset(amount)}
              >
                +{presetLabel.format(amount)}
              </button>
            ))}
          </div>
          <form className="settings__custom" onSubmit={addCustom}>
            <label htmlFor="custom-amount">Custom amount</label>
            <div className="settings__custom-row">
              <input
                id="custom-amount"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={custom}
                onChange={(event) => setCustom(event.target.value)}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? 'custom-amount-error' : undefined}
              />
              <button type="submit" className="settings__button">
                Add
              </button>
            </div>
            {error && (
              <p id="custom-amount-error" className="settings__error">
                {error}
              </p>
            )}
          </form>
        </section>

        <button
          type="button"
          className="settings__button settings__reset"
          onClick={() => {
            reset();
            useHistory.getState().clear();
            showStatus('Wallet reset');
          }}
        >
          Reset wallet
        </button>

        <p role="status" className="settings__status">
          {status}
        </p>
      </div>
    </dialog>
  );
}
