import { MAX_FEATURE_MULTIPLIER } from './math.ts';

export const FEATURE_STORAGE_KEY = 'lejuhas-timber-rush-feature';

export interface PersistedFeatureState {
  readonly version: 1;
  readonly bet: number;
  readonly remainingSpins: number;
  readonly totalSpinsAwarded: number;
  readonly spinsCompleted: number;
  readonly multiplier: number;
  readonly totalWin: number;
}

function isNonNegativeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function isValidFeatureState(value: unknown): value is PersistedFeatureState {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    candidate.version === 1 &&
    isNonNegativeInt(candidate.bet) &&
    candidate.bet >= 1 &&
    isNonNegativeInt(candidate.remainingSpins) &&
    isNonNegativeInt(candidate.totalSpinsAwarded) &&
    candidate.totalSpinsAwarded >= 1 &&
    isNonNegativeInt(candidate.spinsCompleted) &&
    isNonNegativeInt(candidate.multiplier) &&
    candidate.multiplier >= 1 &&
    candidate.multiplier <= MAX_FEATURE_MULTIPLIER &&
    isNonNegativeInt(candidate.totalWin)
  );
}

export function loadFeatureState(): PersistedFeatureState | null {
  try {
    const raw = localStorage.getItem(FEATURE_STORAGE_KEY);
    if (raw === null) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isValidFeatureState(parsed)) {
      localStorage.removeItem(FEATURE_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    try {
      localStorage.removeItem(FEATURE_STORAGE_KEY);
    } catch {
      // Ignore storage removal errors in restricted environments.
    }
    return null;
  }
}

export function saveFeatureState(state: PersistedFeatureState): void {
  try {
    localStorage.setItem(FEATURE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage write errors (e.g. private mode quota).
  }
}

export function clearFeatureState(): void {
  try {
    localStorage.removeItem(FEATURE_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors.
  }
}
