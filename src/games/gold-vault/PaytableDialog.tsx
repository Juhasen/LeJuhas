import type { RefObject } from 'react';
import { formatBalance, type Currency } from '../../lib/formatBalance.ts';
import { SYMBOL_SPRITE_URLS } from './assets.ts';
import {
  BONUS_TRIGGER_COINS,
  GRID_CELLS,
  GRID_COLS,
  GRID_ROWS,
  INITIAL_RESPINS,
  JACKPOTS,
  PAYLINES,
  REGULAR_SYMBOLS,
} from './math.ts';

const SYMBOLS_DESC = [...REGULAR_SYMBOLS].sort(
  (a, b) => b.payouts[5] - a.payouts[5],
);

const JACKPOT_LIST = [
  JACKPOTS.grand,
  JACKPOTS.major,
  JACKPOTS.minor,
  JACKPOTS.mini,
] as const;

const MINI_GRID_CELLS: readonly (readonly [number, number])[] = Array.from(
  { length: GRID_ROWS * GRID_COLS },
  (_, index) => [Math.floor(index / GRID_COLS), index % GRID_COLS] as const,
);

export function PaytableDialog({
  ref,
  bet,
  currency,
  open,
  onClose,
}: {
  ref: RefObject<HTMLDialogElement | null>;
  bet: number;
  currency: Currency;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <dialog
      ref={ref}
      aria-labelledby="vault-paytable-title"
      className="paytable paytable--wide"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      {open && (
        <div className="paytable__panel">
          <div className="paytable__header">
            <h2 id="vault-paytable-title">Paytable</h2>
            <form method="dialog">
              <button aria-label="Close paytable" className="icon-button">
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

          <section aria-labelledby="vault-paytable-jackpots-title">
            <h3 id="vault-paytable-jackpots-title">Fixed jackpots</h3>
            <table className="paytable__table">
              <thead>
                <tr>
                  <th scope="col">Jackpot</th>
                  <th scope="col">Multiplier</th>
                  <th scope="col">At bet {bet}</th>
                </tr>
              </thead>
              <tbody>
                {JACKPOT_LIST.map((jp) => (
                  <tr key={jp.id}>
                    <td>{jp.label}</td>
                    <td className="paytable__num">{jp.multiplier}×</td>
                    <td className="paytable__num">
                      {formatBalance(bet * jp.multiplier, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section aria-labelledby="vault-paytable-symbols-title">
            <h3 id="vault-paytable-symbols-title">Regular symbols</h3>
            <table className="paytable__table">
              <thead>
                <tr>
                  <th scope="col">Symbol</th>
                  <th scope="col">3×</th>
                  <th scope="col">4×</th>
                  <th scope="col">5×</th>
                </tr>
              </thead>
              <tbody>
                {SYMBOLS_DESC.map((symbol) => (
                  <tr key={symbol.id}>
                    <td>
                      <span className="paytable__symbol">
                        <img
                          src={SYMBOL_SPRITE_URLS[symbol.id]}
                          alt=""
                          aria-hidden="true"
                          className="paytable__icon"
                        />
                        <span>{symbol.label}</span>
                      </span>
                    </td>
                    <td className="paytable__num">
                      {symbol.payouts[3]}×
                      <span className="paytable__sub">
                        {formatBalance(bet * symbol.payouts[3], currency)}
                      </span>
                    </td>
                    <td className="paytable__num">
                      {symbol.payouts[4]}×
                      <span className="paytable__sub">
                        {formatBalance(bet * symbol.payouts[4], currency)}
                      </span>
                    </td>
                    <td className="paytable__num">
                      {symbol.payouts[5]}×
                      <span className="paytable__sub">
                        {formatBalance(bet * symbol.payouts[5], currency)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section aria-labelledby="vault-paytable-bonus-title">
            <h3 id="vault-paytable-bonus-title">Vault Bonus</h3>
            <p className="paytable__rules">
              Land {BONUS_TRIGGER_COINS} or more Gold Coins in one Spin to
              trigger the Hold-and-Win Vault Bonus. Triggering Coins lock in
              place and you receive {INITIAL_RESPINS} Respins. Each new Coin
              locks and resets Respins to {INITIAL_RESPINS}. Mini, Minor, and
              Major Jackpots can land directly on Coins; filling all{' '}
              {GRID_CELLS} cells awards the Grand Jackpot (
              {JACKPOTS.grand.multiplier}× Bet) on top of all locked Coins.
            </p>
          </section>

          <section aria-labelledby="vault-paytable-lines-title">
            <h3 id="vault-paytable-lines-title">20 Paylines</h3>
            <p className="paytable__rules">
              Match 3, 4, or 5 identical regular symbols left-to-right starting
              on reel 1 along any of the 20 paylines. Multiple winning paylines
              add together.
            </p>
            <ul className="paytable__lines">
              {PAYLINES.map((payline) => {
                const active = new Set(
                  payline.positions.map(([row, col]) => `${row}-${col}`),
                );
                return (
                  <li key={payline.id} className="paytable__line">
                    <span
                      className="paytable__mini-grid paytable__mini-grid--5"
                      aria-hidden="true"
                    >
                      {MINI_GRID_CELLS.map(([row, col]) => {
                        const key = `${row}-${col}`;
                        return (
                          <span
                            key={key}
                            className={
                              active.has(key)
                                ? 'paytable__mini-cell paytable__mini-cell--active'
                                : 'paytable__mini-cell'
                            }
                          />
                        );
                      })}
                    </span>
                    <span>{payline.label}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      )}
    </dialog>
  );
}
