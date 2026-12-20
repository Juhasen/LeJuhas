import './rocket-crash.css';
import { useEffect, useId, useRef, useState } from 'react';
import { Link, useOutletContext } from 'react-router';
import { formatBalance } from '../../lib/formatBalance.ts';
import { createRandomSeed, createRng } from '../../lib/rng.ts';
import type { AppShellContext } from '../../shell/shellContext.ts';
import { useWallet } from '../../wallet/walletStore.ts';
import { CrashChart, type ChartPhase } from './CrashChart.tsx';
import {
  BET_PRESETS,
  DEFAULT_BET,
  HISTORY_LIMIT,
  MAX_AUTO_CASH_OUT,
  MIN_AUTO_CASH_OUT,
  classifyCrash,
  drawCrashPoint,
  multiplierAt,
  parseAutoCashOut,
  resolveAutoCashOut,
  settle,
  settleOnLeave,
  timeForMultiplier,
} from './math.ts';

export interface RocketCrashProps {
  createRoundRng?: () => () => number;
  now?: () => number;
  onOpenSettings?: () => void;
}

interface ActiveRound {
  readonly bet: number;
  readonly autoCashOut: number | null;
  readonly crashPoint: number;
  readonly startTime: number;
  cashedOutAt: number | null;
  settled: boolean;
}

const fmtMult = (m: number) => `${m.toFixed(2)}×`;

function defaultCreateRoundRng(): () => number {
  return createRng(createRandomSeed());
}

function defaultNow(): number {
  return performance.now();
}

export function RocketCrash({
  createRoundRng = defaultCreateRoundRng,
  now = defaultNow,
  onOpenSettings,
}: RocketCrashProps) {
  const outletContext = useOutletContext<AppShellContext | null>();
  const openSettings = onOpenSettings ?? outletContext?.openSettings;

  const balance = useWallet((s) => s.balance);
  const currency = useWallet((s) => s.currency);
  const withdraw = useWallet((s) => s.withdraw);
  const credit = useWallet((s) => s.credit);
  const money = (n: number) => formatBalance(n, currency);

  const autoInputId = useId();
  const autoErrorId = useId();

  const [bet, setBet] = useState<number>(DEFAULT_BET);
  const [autoText, setAutoText] = useState('');
  const [phase, setPhase] = useState<ChartPhase>('idle');
  const [displayElapsedMs, setDisplayElapsedMs] = useState(0);
  const [cashedOutAt, setCashedOutAt] = useState<number | null>(null);
  const [lastCrashPoint, setLastCrashPoint] = useState<number | null>(null);
  const [activeAutoTarget, setActiveAutoTarget] = useState<number | null>(null);
  const [history, setHistory] = useState<number[]>([]);
  const [status, setStatus] = useState('');

  const activeRoundRef = useRef<ActiveRound | null>(null);
  const rafRef = useRef<number | null>(null);
  const autoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const crashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const creditRef = useRef(credit);
  const nowRef = useRef(now);

  useEffect(() => {
    creditRef.current = credit;
  }, [credit]);

  useEffect(() => {
    nowRef.current = now;
  }, [now]);

  function clearScheduled() {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (autoTimerRef.current !== null) {
      clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
    if (crashTimerRef.current !== null) {
      clearTimeout(crashTimerRef.current);
      crashTimerRef.current = null;
    }
  }

  function pushHistory(crashPoint: number) {
    setHistory((prev) => [crashPoint, ...prev].slice(0, HISTORY_LIMIT));
  }

  function applyAutoCashOutIfDue(
    round: ActiveRound,
    elapsedMs: number,
  ): boolean {
    if (round.settled) return false;
    const hit = resolveAutoCashOut(
      round.autoCashOut,
      round.crashPoint,
      elapsedMs,
    );
    if (hit === null) return false;
    const res = settle(round.bet, hit, round.crashPoint);
    round.cashedOutAt = hit;
    round.settled = true;
    if (res.payout > 0) {
      creditRef.current(res.payout);
    }
    setCashedOutAt(hit);
    setStatus(`Auto cashed out at ${fmtMult(hit)} for ${money(res.payout)}.`);
    return true;
  }

  function finalizeCrash() {
    const round = activeRoundRef.current;
    if (!round) return;
    clearScheduled();
    const crashTimeMs = timeForMultiplier(round.crashPoint);
    // Honor an auto cash-out that was due before the crash.
    applyAutoCashOutIfDue(
      round,
      Math.max(nowRef.current() - round.startTime, crashTimeMs),
    );
    const wasSettled = round.settled;
    round.settled = true;
    activeRoundRef.current = null;
    setDisplayElapsedMs(crashTimeMs);
    setLastCrashPoint(round.crashPoint);
    setPhase('crashed');
    pushHistory(round.crashPoint);
    if (!wasSettled) {
      setStatus(`Crashed at ${fmtMult(round.crashPoint)}.`);
    }
  }

  function scheduleAutoTimer(round: ActiveRound, targetTimeMs: number) {
    const elapsed = nowRef.current() - round.startTime;
    const remaining = Math.max(1, Math.ceil(targetTimeMs - elapsed));
    autoTimerRef.current = setTimeout(() => {
      autoTimerRef.current = null;
      const current = activeRoundRef.current;
      if (current !== round || current.settled) return;
      const nowElapsed = nowRef.current() - current.startTime;
      if (nowElapsed < targetTimeMs) {
        scheduleAutoTimer(current, targetTimeMs);
        return;
      }
      applyAutoCashOutIfDue(current, nowElapsed);
    }, remaining);
  }

  function scheduleCrashTimer(round: ActiveRound, crashTimeMs: number) {
    const elapsed = nowRef.current() - round.startTime;
    const remaining = Math.max(1, Math.ceil(crashTimeMs - elapsed));
    crashTimerRef.current = setTimeout(() => {
      crashTimerRef.current = null;
      const current = activeRoundRef.current;
      if (current !== round) return;
      const nowElapsed = nowRef.current() - current.startTime;
      if (nowElapsed < crashTimeMs) {
        scheduleCrashTimer(current, crashTimeMs);
        return;
      }
      finalizeCrash();
    }, remaining);
  }

  function startFrameLoop(round: ActiveRound) {
    const tick = () => {
      const current = activeRoundRef.current;
      if (current !== round) return;
      const elapsed = Math.max(0, nowRef.current() - current.startTime);
      const crashTimeMs = timeForMultiplier(current.crashPoint);
      if (elapsed >= crashTimeMs) {
        finalizeCrash();
        return;
      }
      applyAutoCashOutIfDue(current, elapsed);
      setDisplayElapsedMs(elapsed);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }

  useEffect(() => {
    return () => {
      clearScheduled();
      const round = activeRoundRef.current;
      if (round && !round.settled) {
        const res = settleOnLeave(
          round.bet,
          round.cashedOutAt,
          round.autoCashOut,
          round.crashPoint,
        );
        round.settled = true;
        if (res.payout > 0) {
          creditRef.current(res.payout);
        }
      }
      activeRoundRef.current = null;
    };
  }, []);

  const parsedAuto = parseAutoCashOut(autoText);
  const autoValue = parsedAuto.ok ? parsedAuto.value : null;
  const autoError = parsedAuto.ok ? null : parsedAuto.error;

  const running = phase === 'flying';
  const insufficient = !running && balance < bet;
  const canStart = !running && !insufficient && parsedAuto.ok;

  function handleStart() {
    if (activeRoundRef.current || balance < bet || !parsedAuto.ok) return;
    if (withdraw(bet) !== 'ok') return;

    const crashPoint = drawCrashPoint(createRoundRng());
    setCashedOutAt(null);
    setLastCrashPoint(null);
    setActiveAutoTarget(parsedAuto.value);
    setDisplayElapsedMs(0);

    if (crashPoint <= 1) {
      setLastCrashPoint(1);
      setPhase('crashed');
      pushHistory(1);
      setStatus('Crashed at 1.00×.');
      return;
    }

    const round: ActiveRound = {
      bet,
      autoCashOut: parsedAuto.value,
      crashPoint,
      startTime: nowRef.current(),
      cashedOutAt: null,
      settled: false,
    };
    activeRoundRef.current = round;
    setPhase('flying');
    setStatus(`Round started. Bet ${money(bet)}.`);

    const crashTimeMs = timeForMultiplier(crashPoint);
    if (parsedAuto.value !== null && parsedAuto.value < crashPoint) {
      const targetTimeMs = timeForMultiplier(parsedAuto.value);
      scheduleAutoTimer(round, targetTimeMs);
    }
    scheduleCrashTimer(round, crashTimeMs);
    startFrameLoop(round);
  }

  function handleCashOut() {
    const round = activeRoundRef.current;
    if (!round || round.settled) return;

    const elapsedMs = Math.max(0, nowRef.current() - round.startTime);
    if (applyAutoCashOutIfDue(round, elapsedMs)) {
      return;
    }
    const crashTimeMs = timeForMultiplier(round.crashPoint);
    if (elapsedMs >= crashTimeMs) {
      finalizeCrash();
      return;
    }

    const m = multiplierAt(elapsedMs);
    const res = settle(round.bet, m, round.crashPoint);
    if (!res.won) {
      finalizeCrash();
      return;
    }

    round.cashedOutAt = m;
    round.settled = true;
    creditRef.current(res.payout);
    setCashedOutAt(m);
    setStatus(`Cashed out at ${fmtMult(m)} for ${money(res.payout)}.`);
  }

  const displayedMultiplier =
    phase === 'idle'
      ? 1
      : phase === 'crashed' && lastCrashPoint !== null
        ? lastCrashPoint
        : multiplierAt(displayElapsedMs);

  const stageStateClass =
    phase === 'crashed'
      ? 'rocket-crash__stage--crashed'
      : cashedOutAt !== null
        ? 'rocket-crash__stage--cashed'
        : phase === 'flying'
          ? 'rocket-crash__stage--flying'
          : '';

  const chartAutoTarget = running ? activeAutoTarget : autoValue;

  return (
    <section className="rocket-crash">
      <div className="rocket-crash__header">
        <Link to="/">Back to Lobby</Link>
        <h1>Rocket Crash</h1>
      </div>

      <div className="rocket-crash__history">
        {history.length === 0 ? (
          <p className="rocket-crash__history-empty">No crashes yet</p>
        ) : (
          <ul className="rocket-crash__history-list" aria-label="Crash history">
            {history.map((point, idx) => {
              const tier = classifyCrash(point);
              return (
                <li
                  key={`${idx}-${point}`}
                  className={`rocket-crash__chip rocket-crash__chip--${tier}`}
                >
                  {fmtMult(point)}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className={`rocket-crash__stage ${stageStateClass}`}>
        <CrashChart
          phase={phase}
          elapsedMs={displayElapsedMs}
          autoCashOut={chartAutoTarget}
          cashedOutAt={cashedOutAt}
          crashPoint={lastCrashPoint}
        />
        <div className="rocket-crash__overlay">
          <div className="rocket-crash__multiplier">
            {fmtMult(displayedMultiplier)}
          </div>
          {phase === 'crashed' && (
            <span className="rocket-crash__badge rocket-crash__badge--crashed">
              Crashed
            </span>
          )}
          {phase === 'flying' && cashedOutAt !== null && (
            <span className="rocket-crash__badge rocket-crash__badge--cashed">
              {`Cashed out ${fmtMult(cashedOutAt)}`}
            </span>
          )}
        </div>
      </div>

      <p role="status" aria-live="polite" className="rocket-crash__status">
        {status ||
          'Set your bet and optional auto cash-out, then start a round.'}
      </p>

      <div className="rocket-crash__controls">
        <fieldset className="rocket-crash__bets">
          <legend>Bet</legend>
          <div className="rocket-crash__bet-options">
            {BET_PRESETS.map((preset) => (
              <label key={preset} className="rocket-crash__bet-option">
                <input
                  type="radio"
                  name="rocket-crash-bet"
                  value={preset}
                  checked={bet === preset}
                  disabled={running}
                  onChange={() => setBet(preset)}
                />
                <span>{preset}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="rocket-crash__auto">
          <label htmlFor={autoInputId}>Auto cash-out (optional)</label>
          <input
            id={autoInputId}
            type="text"
            inputMode="decimal"
            placeholder={`${MIN_AUTO_CASH_OUT.toFixed(2)}–${MAX_AUTO_CASH_OUT.toFixed(2)}`}
            value={autoText}
            disabled={running}
            aria-invalid={autoError !== null || undefined}
            aria-describedby={autoError !== null ? autoErrorId : undefined}
            onChange={(e) => setAutoText(e.target.value)}
          />
          {autoError !== null && (
            <span id={autoErrorId} className="rocket-crash__error">
              {autoError}
            </span>
          )}
        </div>

        <div className="rocket-crash__action">
          {running ? (
            <button
              type="button"
              className="rocket-crash__btn rocket-crash__btn--cashout"
              disabled={cashedOutAt !== null}
              onClick={handleCashOut}
            >
              {cashedOutAt !== null
                ? `Cashed out ${fmtMult(cashedOutAt)}`
                : 'Cash out'}
            </button>
          ) : (
            <button
              type="button"
              className="rocket-crash__btn rocket-crash__btn--start"
              disabled={!canStart}
              onClick={handleStart}
            >
              Start round
            </button>
          )}
        </div>
      </div>

      {insufficient && (
        <div className="rocket-crash__hint">
          <span>Not enough balance for this bet.</span>
          <button
            type="button"
            className="rocket-crash__add-funds"
            aria-haspopup="dialog"
            onClick={() => openSettings?.()}
          >
            Add money
          </button>
        </div>
      )}

      <details className="rocket-crash__help">
        <summary>How to play</summary>
        <ul>
          <li>
            The multiplier starts at 1.00× and climbs until a random crash
            point. A round can crash instantly at 1.00×.
          </li>
          <li>
            Cash out strictly before the crash point to win floor(bet ×
            multiplier). A tie loses.
          </li>
          <li>
            Auto cash-out locks in your target multiplier automatically when the
            crash point is strictly higher.
          </li>
          <li>
            Leaving this page mid-round settles the round immediately: if you
            set an auto cash-out strictly below the crash point, it still pays
            out; otherwise your bet is lost.
          </li>
        </ul>
      </details>
    </section>
  );
}
