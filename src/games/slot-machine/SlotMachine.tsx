import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { formatBalance } from '../../lib/formatBalance.ts';
import { useWallet } from '../../wallet/walletStore.ts';
import { PaytableDialog } from './PaytableDialog.tsx';
import {
  BET_PRESETS,
  DEFAULT_BET,
  SYMBOL_MAP,
  createRandomSeed,
  createRng,
  generateGrid,
  spin,
  type Grid,
  type SpinResult,
} from './math.ts';

const INITIAL_GRID: Grid = generateGrid(createRng(1));

function defaultCreateSpinRng(): () => number {
  return createRng(createRandomSeed());
}

export interface SlotMachineProps {
  createSpinRng?: () => () => number;
}

export function SlotMachine({
  createSpinRng = defaultCreateSpinRng,
}: SlotMachineProps) {
  const balance = useWallet((s) => s.balance);
  const currency = useWallet((s) => s.currency);
  const withdraw = useWallet((s) => s.withdraw);
  const credit = useWallet((s) => s.credit);

  const [bet, setBet] = useState<number>(DEFAULT_BET);
  const [grid, setGrid] = useState<Grid>(INITIAL_GRID);
  const [lastResult, setLastResult] = useState<SpinResult | null>(null);
  const [spinCount, setSpinCount] = useState(0);
  const paytableRef = useRef<HTMLDialogElement>(null);

  const insufficientBalance = balance < bet;

  function handleSpin() {
    if (withdraw(bet) !== 'ok') return;
    const result = spin(bet, createSpinRng());
    if (result.totalPayout > 0) {
      credit(result.totalPayout);
    }
    setGrid(result.grid);
    setLastResult(result);
    setSpinCount((count) => count + 1);
  }

  return (
    <section className="slot">
      <div className="slot__header">
        <Link to="/">Back to Lobby</Link>
        <div className="slot__header-row">
          <h1>Slot Machine</h1>
          <button
            type="button"
            className="slot__paytable-trigger"
            aria-haspopup="dialog"
            onClick={() => paytableRef.current?.showModal()}
          >
            Paytable
          </button>
        </div>
      </div>

      <div className="slot__grid" role="group" aria-label="Slot machine reels">
        {grid.map((row, rowIndex) =>
          row.map((symbolId, colIndex) => {
            const symbol = SYMBOL_MAP[symbolId];
            return (
              <div
                key={`${rowIndex}-${colIndex}`}
                className="slot__cell"
                data-row={rowIndex}
                data-col={colIndex}
                data-symbol={symbol.id}
              >
                <span aria-hidden="true">{symbol.glyph}</span>
                <span className="visually-hidden">{symbol.label}</span>
              </div>
            );
          }),
        )}
      </div>

      <p
        role="status"
        className={
          lastResult && lastResult.totalPayout > 0
            ? 'slot__status slot__status--win'
            : 'slot__status'
        }
      >
        {lastResult === null ? (
          'Select a bet and press Spin.'
        ) : lastResult.totalPayout > 0 ? (
          <>
            <span className="visually-hidden">Spin {spinCount}: </span>
            Won {formatBalance(lastResult.totalPayout, currency)} on{' '}
            {lastResult.wins.length}{' '}
            {lastResult.wins.length === 1 ? 'payline' : 'paylines'}!
          </>
        ) : (
          <>
            <span className="visually-hidden">Spin {spinCount}: </span>
            No win. Try again.
          </>
        )}
      </p>

      <p role="status" className="slot__hint">
        {insufficientBalance ? 'Not enough balance for this bet.' : ''}
      </p>

      <fieldset className="slot__bets">
        <legend>Bet</legend>
        {BET_PRESETS.map((preset) => (
          <label key={preset}>
            <input
              type="radio"
              name="bet"
              value={preset}
              checked={bet === preset}
              onChange={() => setBet(preset)}
            />
            {preset}
          </label>
        ))}
      </fieldset>

      <button
        type="button"
        className="slot__spin"
        disabled={insufficientBalance}
        onClick={handleSpin}
      >
        Spin
      </button>

      <PaytableDialog ref={paytableRef} bet={bet} currency={currency} />
    </section>
  );
}
