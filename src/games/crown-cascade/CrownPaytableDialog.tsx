import type { RefObject } from 'react';
import { formatBalance, type Currency } from '../../lib/formatBalance.ts';
import { SYMBOL_ART_URL } from './assets.ts';
import {
  CLUSTER_TIER_LABELS,
  FREE_SPINS_AWARDED,
  MAX_SPOT_MULTIPLIER,
  MAX_WIN_MULTIPLIER,
  PAYING_SYMBOLS,
  SCATTER_TRIGGER_COUNT,
} from './math.ts';

const SYMBOLS_DESC = [...PAYING_SYMBOLS].reverse();

export function CrownPaytableDialog({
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
      aria-labelledby="crown-paytable-title"
      className="paytable crown-paytable"
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      <div className="paytable__panel">
        <div className="paytable__header">
          <h2 id="crown-paytable-title">Crown Cascade Paytable</h2>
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

        <section aria-labelledby="crown-paytable-symbols-title">
          <h3 id="crown-paytable-symbols-title">Cluster multipliers</h3>
          <p className="paytable__rules">
            Payout = Bet × Multiplier × Spot Sum; current bet:{' '}
            <strong>{formatBalance(bet, currency)}</strong>.
          </p>
          <table className="paytable__table crown-paytable__table">
            <thead>
              <tr>
                <th scope="col">Symbol</th>
                {CLUSTER_TIER_LABELS.map((tier) => (
                  <th key={tier} scope="col">
                    {tier}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SYMBOLS_DESC.map((symbol) => (
                <tr key={symbol.id}>
                  <td>
                    <span className="paytable__symbol">
                      <img
                        src={SYMBOL_ART_URL[symbol.id]}
                        alt=""
                        width={20}
                        height={20}
                        className="crown-paytable__icon"
                      />
                      <span>{symbol.label}</span>
                    </span>
                  </td>
                  {symbol.payouts.map((multiplier, index) => (
                    <td
                      key={CLUSTER_TIER_LABELS[index]}
                      className="paytable__num"
                    >
                      {multiplier}×
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section aria-labelledby="crown-paytable-rules-title">
          <h3 id="crown-paytable-rules-title">Rules & features</h3>
          <ul className="crown-paytable__rules">
            <li>
              <strong>Tumbles:</strong> Clusters of 5+ orthogonally connected
              matching symbols pay and vanish, letting symbols above drop down
              and new symbols fall in until no Cluster remains.
            </li>
            <li>
              <strong>Multiplier Spots:</strong> Winning cells are marked on
              their 1st hit, gain 2× on their 2nd hit, and double on each
              further hit up to {MAX_SPOT_MULTIPLIER}×. Active multipliers under
              a winning Cluster add together.
            </li>
            <li>
              <strong>Crown Scatters:</strong> {SCATTER_TRIGGER_COUNT}+ Crowns
              on the final grid award {FREE_SPINS_AWARDED} Free Spins at the
              triggering Bet with persistent Multiplier Spots. Retriggers add +
              {FREE_SPINS_AWARDED} Free Spins.
            </li>
            <li>
              <strong>Maximum win cap:</strong> Total payout is capped at{' '}
              {MAX_WIN_MULTIPLIER.toLocaleString('en-US')}× Bet per base Spin or
              Free Spins bonus round, ending the round immediately when reached.
            </li>
          </ul>
        </section>
      </div>
    </dialog>
  );
}
