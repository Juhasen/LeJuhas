import './mines.css';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useOutletContext } from 'react-router';
import { formatBalance } from '../../lib/formatBalance.ts';
import { createRandomSeed, createRng } from '../../lib/rng.ts';
import type { AppShellContext } from '../../shell/shellContext.ts';
import { useWallet } from '../../wallet/walletStore.ts';
import {
  BET_PRESETS,
  DEFAULT_BET,
  DEFAULT_MINES,
  GRID_SIZE,
  MAX_MINES,
  MIN_MINES,
  TILE_COUNT,
  maxGems,
  multiplier,
  payout,
  placeMines,
  type Round,
} from './math.ts';
import { useMinesRound } from './roundStore.ts';

const INDICES = Array.from({ length: TILE_COUNT }, (_, i) => i);
const ROWS = Array.from({ length: GRID_SIZE }, (_, i) => i);

const fmt = (x: number) => x.toFixed(2);
const clampMines = (n: number) =>
  Math.min(MAX_MINES, Math.max(MIN_MINES, Math.trunc(n)));

interface Finished {
  readonly kind: 'won' | 'lost';
  readonly round: Round;
  readonly hit: number | null;
}

export interface MinesProps {
  createPickRng?: () => () => number;
  onOpenSettings?: () => void;
}

function defaultCreatePickRng(): () => number {
  return createRng(createRandomSeed());
}

export function Mines({
  createPickRng = defaultCreatePickRng,
  onOpenSettings,
}: MinesProps) {
  const outletContext = useOutletContext<AppShellContext | null>();
  const openSettings = onOpenSettings ?? outletContext?.openSettings;

  const balance = useWallet((s) => s.balance);
  const currency = useWallet((s) => s.currency);
  const withdraw = useWallet((s) => s.withdraw);
  const credit = useWallet((s) => s.credit);
  const money = (n: number) => formatBalance(n, currency);

  const round = useMinesRound((s) => s.round);
  const startRound = useMinesRound((s) => s.start);
  const revealIndex = useMinesRound((s) => s.reveal);
  const clearRound = useMinesRound((s) => s.clear);

  const [bet, setBet] = useState<number>(DEFAULT_BET);
  const [mines, setMines] = useState<number>(DEFAULT_MINES);
  const [minesText, setMinesText] = useState(String(DEFAULT_MINES));
  const [finished, setFinished] = useState<Finished | null>(null);
  const [focusIndex, setFocusIndex] = useState(0);
  const [status, setStatus] = useState(() => (round ? describeGem(round) : ''));

  const tileRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const focusFirst = useRef(false);

  const playing = round !== null;
  const shown = round ?? finished?.round ?? null;
  const shownBet = round?.bet ?? bet;
  const shownMines = round?.mines ?? mines;
  const gems = round?.revealed.length ?? 0;

  function describeGem(r: Round): string {
    const k = r.revealed.length;
    if (k === 0) return `Round started. Bet ${money(r.bet)}, ${r.mines} mines.`;
    return (
      `Gem. Multiplier ${fmt(multiplier(r.mines, k))}×, ` +
      `cash out ${money(payout(r.bet, r.mines, k))}. ` +
      `Next gem: ${fmt(multiplier(r.mines, k + 1))}×.`
    );
  }

  useEffect(() => {
    if (playing && focusFirst.current) {
      focusFirst.current = false;
      tileRefs.current[0]?.focus();
    }
  }, [playing]);

  function handleStart() {
    if (useMinesRound.getState().round || balance < bet) return;
    if (withdraw(bet) !== 'ok') return;
    const next: Round = {
      bet,
      mines,
      minePositions: placeMines(mines, createRng(createRandomSeed())),
      revealed: [],
    };
    setFinished(null);
    setFocusIndex(0);
    focusFirst.current = true;
    startRound(next);
    setStatus(describeGem(next));
  }

  function cashOut(auto: boolean) {
    // Re-read the store: another tab may have paid this Round already.
    const current = useMinesRound.getState().round;
    if (!current || current.revealed.length < 1) return;
    const amount = payout(current.bet, current.mines, current.revealed.length);
    clearRound();
    credit(amount);
    setFinished({ kind: 'won', round: current, hit: null });
    setStatus(
      auto
        ? `Gem. All gems found. Cashed out ${money(amount)}.`
        : `Cashed out ${money(amount)}.`,
    );
  }

  function reveal(index: number) {
    const before = useMinesRound.getState().round;
    if (!before) return;
    const outcome = revealIndex(index);
    if (outcome === 'ignored') return;
    if (outcome === 'mine') {
      clearRound();
      setFinished({
        kind: 'lost',
        round: { ...before, revealed: [...before.revealed, index] },
        hit: index,
      });
      setStatus(`Mine. You lost ${money(before.bet)}.`);
      return;
    }
    const after = useMinesRound.getState().round!;
    if (after.revealed.length === maxGems(after.mines)) cashOut(true);
    else setStatus(describeGem(after));
  }

  function pickRandom() {
    const current = useMinesRound.getState().round;
    if (!current) return;
    const open = INDICES.filter((i) => !current.revealed.includes(i));
    const r = createPickRng()();
    reveal(open[Math.min(open.length - 1, Math.floor(r * open.length))]);
  }

  function onMinesChange(raw: string) {
    setMinesText(raw);
    const n = Number(raw);
    if (raw.trim() === '' || Number.isNaN(n)) return;
    setMines(clampMines(n));
  }

  function onGridKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const from = Number(
      (event.target as HTMLElement).closest<HTMLElement>('[data-index]')
        ?.dataset.index,
    );
    if (Number.isNaN(from)) return;
    const row = Math.floor(from / GRID_SIZE);
    const col = from % GRID_SIZE;
    let to: number;
    switch (event.key) {
      case 'ArrowLeft':
        to = col > 0 ? from - 1 : from;
        break;
      case 'ArrowRight':
        to = col < GRID_SIZE - 1 ? from + 1 : from;
        break;
      case 'ArrowUp':
        to = row > 0 ? from - GRID_SIZE : from;
        break;
      case 'ArrowDown':
        to = row < GRID_SIZE - 1 ? from + GRID_SIZE : from;
        break;
      case 'Home':
        to = row * GRID_SIZE;
        break;
      case 'End':
        to = row * GRID_SIZE + GRID_SIZE - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    setFocusIndex(to);
    tileRefs.current[to]?.focus();
  }

  function tileState(index: number): 'hidden' | 'gem' | 'mine' {
    if (!shown) return 'hidden';
    const isRevealed = shown.revealed.includes(index);
    if (!isRevealed && playing) return 'hidden';
    return shown.minePositions.includes(index) ? 'mine' : 'gem';
  }

  const insufficient = !playing && balance < bet;
  const nextMultiplier =
    playing && gems < maxGems(shownMines)
      ? fmt(multiplier(shownMines, gems + 1))
      : '–';

  return (
    <section className="mines">
      <div className="mines__header">
        <Link to="/">Back to Lobby</Link>
        <h1>Mines</h1>
      </div>

      <div
        className="mines__grid"
        role="grid"
        aria-label="Mines board"
        onKeyDown={onGridKeyDown}
      >
        {ROWS.map((row) => (
          <div key={row} role="row" className="mines__row">
            {INDICES.slice(row * GRID_SIZE, (row + 1) * GRID_SIZE).map(
              (index) => {
                const state = tileState(index);
                const isRevealed = shown?.revealed.includes(index) ?? false;
                const inert = !playing || isRevealed;
                const cls = [
                  'mines__tile',
                  `mines__tile--${state}`,
                  !isRevealed && state !== 'hidden' && 'mines__tile--dim',
                  finished?.hit === index && 'mines__tile--hit',
                ]
                  .filter(Boolean)
                  .join(' ');
                return (
                  <div key={index} role="gridcell" className="mines__cell">
                    <button
                      type="button"
                      ref={(el) => {
                        tileRefs.current[index] = el;
                      }}
                      data-index={index}
                      className={cls}
                      tabIndex={index === focusIndex ? 0 : -1}
                      aria-disabled={inert || undefined}
                      aria-label={`Row ${row + 1}, column ${(index % GRID_SIZE) + 1}, ${state}`}
                      onFocus={() => setFocusIndex(index)}
                      onClick={() => {
                        if (!inert) reveal(index);
                      }}
                    >
                      <span aria-hidden="true">
                        {state === 'gem' ? '💎' : state === 'mine' ? '💣' : ''}
                      </span>
                    </button>
                  </div>
                );
              },
            )}
          </div>
        ))}
      </div>

      <p role="status" aria-live="polite" className="mines__status">
        {status || 'Choose a Bet and Mine count, then start a Round.'}
      </p>

      {playing && (
        <dl className="mines__readouts">
          <div>
            <dt>Multiplier</dt>
            <dd>{gems > 0 ? `${fmt(multiplier(shownMines, gems))}×` : '–'}</dd>
          </div>
          <div>
            <dt>Cash out</dt>
            <dd>
              {gems > 0 ? money(payout(shownBet, shownMines, gems)) : '–'}
            </dd>
          </div>
          <div>
            <dt>Next gem</dt>
            <dd>{nextMultiplier === '–' ? '–' : `${nextMultiplier}×`}</dd>
          </div>
        </dl>
      )}

      <div className="mines__actions">
        <button
          type="button"
          className="mines__cashout"
          disabled={!playing || gems < 1}
          onClick={() => cashOut(false)}
        >
          Cash out
        </button>
        <button
          type="button"
          className="mines__pick"
          disabled={!playing}
          onClick={pickRandom}
        >
          Pick random tile
        </button>
      </div>

      <div className="mines__hint">
        {insufficient && (
          <>
            <span>Not enough balance for this bet.</span>
            <button
              type="button"
              className="mines__add-funds"
              aria-haspopup="dialog"
              onClick={() => openSettings?.()}
            >
              Add money
            </button>
          </>
        )}
      </div>

      <fieldset className="mines__bets">
        <legend>Bet</legend>
        {BET_PRESETS.map((preset) => (
          <label key={preset}>
            <input
              type="radio"
              name="mines-bet"
              value={preset}
              checked={shownBet === preset}
              disabled={playing}
              onChange={() => setBet(preset)}
            />
            {preset}
          </label>
        ))}
      </fieldset>

      <label className="mines__mines">
        Mines
        <input
          type="number"
          min={MIN_MINES}
          max={MAX_MINES}
          step={1}
          value={playing ? String(shownMines) : minesText}
          disabled={playing}
          onChange={(e) => onMinesChange(e.target.value)}
          onBlur={() => setMinesText(String(mines))}
        />
      </label>

      <button
        type="button"
        className="mines__start"
        disabled={playing || insufficient}
        onClick={handleStart}
      >
        Start round
      </button>
    </section>
  );
}
