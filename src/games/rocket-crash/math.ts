export const RTP = 0.97;
export const MIN_CRASH = 1;
export const MAX_CRASH = 1000;
/** Exponential growth rate in ms⁻¹ (2× ~5.78s, 5× ~13.4s, 10× ~19.2s, 1000× ~57.6s). */
export const GROWTH_RATE = 0.00012;
export const MIN_AUTO_CASH_OUT = 1.01;
export const MAX_AUTO_CASH_OUT = 999.99;
export const HISTORY_LIMIT = 20;
export const BET_PRESETS = [1, 5, 10, 25, 50] as const;
export const DEFAULT_BET = 10;

export type CrashTier = 'low' | 'mid' | 'high';

export interface SettleResult {
  readonly won: boolean;
  readonly payout: number;
  readonly multiplier: number | null;
}

export type ParseAutoCashOutResult =
  | { readonly ok: true; readonly value: number | null }
  | { readonly ok: false; readonly error: string };

const DECIMAL_RE = /^\d+(?:\.\d{1,2})?$/;

/**
 * Draw an unrounded crash point in [MIN_CRASH, MAX_CRASH].
 * Keeping it unrounded preserves P(crash > T) = RTP / T for all T in (1, 1000).
 */
export function drawCrashPoint(rng: () => number): number {
  const u = rng();
  if (u >= 1) return MAX_CRASH;
  const raw = RTP / (1 - u);
  return Math.min(MAX_CRASH, Math.max(MIN_CRASH, raw));
}

export function multiplierAt(elapsedMs: number): number {
  return elapsedMs <= 0 ? 1 : Math.exp(GROWTH_RATE * elapsedMs);
}

export function timeForMultiplier(multiplier: number): number {
  return multiplier <= 1 ? 0 : Math.log(multiplier) / GROWTH_RATE;
}

export function payout(bet: number, multiplier: number): number {
  return Math.floor(bet * multiplier);
}

export function settle(
  bet: number,
  cashOutMultiplier: number | null,
  crashPoint: number,
): SettleResult {
  if (cashOutMultiplier !== null && cashOutMultiplier < crashPoint) {
    return {
      won: true,
      payout: payout(bet, cashOutMultiplier),
      multiplier: cashOutMultiplier,
    };
  }
  return { won: false, payout: 0, multiplier: null };
}

export function resolveAutoCashOut(
  autoCashOut: number | null,
  crashPoint: number,
  elapsedMs: number,
): number | null {
  if (
    autoCashOut !== null &&
    autoCashOut < crashPoint &&
    elapsedMs >= timeForMultiplier(autoCashOut)
  ) {
    return autoCashOut;
  }
  return null;
}

export function settleOnLeave(
  bet: number,
  cashedOutMultiplier: number | null,
  autoCashOut: number | null,
  crashPoint: number,
): SettleResult {
  if (cashedOutMultiplier !== null) {
    return settle(bet, cashedOutMultiplier, crashPoint);
  }
  if (autoCashOut !== null && autoCashOut < crashPoint) {
    return settle(bet, autoCashOut, crashPoint);
  }
  return { won: false, payout: 0, multiplier: null };
}

export function parseAutoCashOut(raw: string): ParseAutoCashOutResult {
  const normalized = raw.trim().replace(',', '.');
  if (normalized === '') {
    return { ok: true, value: null };
  }
  if (!DECIMAL_RE.test(normalized)) {
    return {
      ok: false,
      error: 'Enter a number with up to 2 decimal places (e.g. 2.50).',
    };
  }
  const value = Number(normalized);
  if (
    !Number.isFinite(value) ||
    value < MIN_AUTO_CASH_OUT ||
    value > MAX_AUTO_CASH_OUT
  ) {
    return {
      ok: false,
      error: `Enter a value between ${MIN_AUTO_CASH_OUT.toFixed(2)} and ${MAX_AUTO_CASH_OUT.toFixed(2)}.`,
    };
  }
  return { ok: true, value };
}

export function classifyCrash(crashPoint: number): CrashTier {
  if (crashPoint < 2) return 'low';
  if (crashPoint < 10) return 'mid';
  return 'high';
}
