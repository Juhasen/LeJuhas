import type { RefObject } from 'react';
import { formatBalance, type Currency } from '../../lib/formatBalance.ts';
import { GRID_COLS, GRID_ROWS, PAYLINES, SYMBOLS } from './math.ts';
import { SYMBOL_ART } from './slotAssets.ts';

const SYMBOLS_DESC = [...SYMBOLS].sort((a, b) => b.multiplier - a.multiplier);

const MINI_GRID_CELLS: readonly (readonly [number, number])[] = Array.from(
  { length: GRID_ROWS * GRID_COLS },
  (_, index) => [Math.floor(index / GRID_COLS), index % GRID_COLS] as const,
);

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
      aria-labelledby="paytable-title"
      className="paytable"
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      <div className="paytable__panel">
        <div className="paytable__header">
          <h2 id="paytable-title">Paytable</h2>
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

        <section aria-labelledby="paytable-symbols-title">
          <h3 id="paytable-symbols-title">Symbol multipliers</h3>
          <table className="paytable__table">
            <thead>
              <tr>
                <th scope="col">Symbol</th>
                <th scope="col">3× Match</th>
                <th scope="col">At bet {bet}</th>
              </tr>
            </thead>
            <tbody>
              {SYMBOLS_DESC.map((symbol) => (
                <tr key={symbol.id}>
                  <td>
                    <span className="paytable__symbol">
                      <img
                        src={SYMBOL_ART[symbol.id]}
                        alt=""
                        width={28}
                        height={28}
                        className="paytable__glyph"
                      />
                      <span>{symbol.label}</span>
                    </span>
                  </td>
                  <td className="paytable__num">{symbol.multiplier}×</td>
                  <td className="paytable__num">
                    {formatBalance(bet * symbol.multiplier, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section aria-labelledby="paytable-lines-title">
          <h3 id="paytable-lines-title">Paylines</h3>
          <p className="paytable__rules">
            Match 3 identical symbols along any of the 5 paylines to win Bet ×
            Multiplier. Multiple winning paylines add together.
          </p>
          <ul className="paytable__lines">
            {PAYLINES.map((payline) => {
              const active = new Set(
                payline.positions.map(([row, col]) => `${row}-${col}`),
              );
              return (
                <li key={payline.id} className="paytable__line">
                  <span className="paytable__mini-grid" aria-hidden="true">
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
