import type { RefObject } from 'react';
import { formatBalance, type Currency } from '../../lib/formatBalance.ts';
import {
  FREE_SPINS_AWARDED,
  FREE_SPINS_RETRIGGER_COUNT,
  GRID_COLS,
  GRID_ROWS,
  MAX_FEATURE_MULTIPLIER,
  PAYLINES,
  SCATTER_PAYOUTS,
  SYMBOLS,
  type RegularOrWildSymbol,
} from './math.ts';
import { SYMBOL_ART } from './timberAssets.ts';

const PAYING_SYMBOLS_DESC = SYMBOLS.filter(
  (symbol): symbol is RegularOrWildSymbol => symbol.tier !== 'scatter',
).sort((a, b) => b.payouts[5] - a.payouts[5]);

const MINI_GRID_CELLS: readonly (readonly [number, number])[] = Array.from(
  { length: GRID_ROWS * GRID_COLS },
  (_, index) => [Math.floor(index / GRID_COLS), index % GRID_COLS] as const,
);

const SCATTER_COUNTS = [3, 4, 5] as const;

export function PaytableDialog({
  ref,
  bet,
  currency,
}: {
  ref: RefObject<HTMLDialogElement | null>;
  bet: number;
  currency: Currency;
}) {
  return (
    <dialog
      ref={ref}
      aria-labelledby="timber-paytable-title"
      className="paytable timber-paytable"
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      <div className="paytable__panel">
        <div className="paytable__header">
          <h2 id="timber-paytable-title">Paytable</h2>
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

        <section aria-labelledby="timber-paytable-symbols-title">
          <h3 id="timber-paytable-symbols-title">Symbol payouts (bet {bet})</h3>
          <table className="paytable__table timber-paytable__table">
            <thead>
              <tr>
                <th scope="col">Symbol</th>
                <th scope="col">3×</th>
                <th scope="col">4×</th>
                <th scope="col">5×</th>
              </tr>
            </thead>
            <tbody>
              {PAYING_SYMBOLS_DESC.map((symbol) => (
                <tr key={symbol.id}>
                  <td>
                    <span className="paytable__symbol">
                      <span className="timber-paytable__icon">
                        <img
                          src={SYMBOL_ART[symbol.id]}
                          alt=""
                          width="32"
                          height="32"
                        />
                      </span>
                      <span>{symbol.label}</span>
                    </span>
                  </td>
                  <td className="paytable__num">
                    <div>{symbol.payouts[3]}×</div>
                    <div className="timber-paytable__val">
                      {formatBalance(bet * symbol.payouts[3], currency)}
                    </div>
                  </td>
                  <td className="paytable__num">
                    <div>{symbol.payouts[4]}×</div>
                    <div className="timber-paytable__val">
                      {formatBalance(bet * symbol.payouts[4], currency)}
                    </div>
                  </td>
                  <td className="paytable__num">
                    <div>{symbol.payouts[5]}×</div>
                    <div className="timber-paytable__val">
                      {formatBalance(bet * symbol.payouts[5], currency)}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section aria-labelledby="timber-paytable-scatter-title">
          <h3 id="timber-paytable-scatter-title">Scatter &amp; Free Spins</h3>
          <table className="paytable__table timber-paytable__table">
            <thead>
              <tr>
                <th scope="col">Scatters</th>
                <th scope="col">Payout</th>
                <th scope="col">Free Spins</th>
              </tr>
            </thead>
            <tbody>
              {SCATTER_COUNTS.map((count) => (
                <tr key={count}>
                  <td>
                    <span className="paytable__symbol">
                      <span className="timber-paytable__icon">
                        <img
                          src={SYMBOL_ART.scatter}
                          alt=""
                          width="32"
                          height="32"
                        />
                      </span>
                      <span>{count}× Scatter</span>
                    </span>
                  </td>
                  <td className="paytable__num">
                    <div>{SCATTER_PAYOUTS[count]}×</div>
                    <div className="timber-paytable__val">
                      {formatBalance(bet * SCATTER_PAYOUTS[count], currency)}
                    </div>
                  </td>
                  <td className="paytable__num">
                    {FREE_SPINS_AWARDED[count]} spins
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="timber-paytable__rules">
            <li>
              <strong>Wild</strong> substitutes for any regular symbol (never
              Scatter) and awards the highest win per payline.
            </li>
            <li>
              <strong>Scatter</strong> pays anywhere on the 5×3 grid (at most 1
              per reel) and triggers Free Spins at the triggering bet.
            </li>
            <li>
              During <strong>Free Spins</strong>, each Wild landed raises the
              win multiplier by +1 up to ×{MAX_FEATURE_MULTIPLIER}. Landing 3+
              Scatters adds +{FREE_SPINS_RETRIGGER_COUNT} Free Spins.
            </li>
          </ul>
        </section>

        <section aria-labelledby="timber-paytable-lines-title">
          <h3 id="timber-paytable-lines-title">10 Paylines</h3>
          <p className="paytable__rules">
            Wins pay left-to-right from reel 1 on 3, 4, or 5 matching symbols.
          </p>
          <ul className="paytable__lines">
            {PAYLINES.map((payline) => {
              const active = new Set(
                payline.positions.map(([row, col]) => `${row}-${col}`),
              );
              return (
                <li key={payline.id} className="paytable__line">
                  <span
                    className="timber-paytable__mini-grid"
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
    </dialog>
  );
}
