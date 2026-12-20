import { describe, expect, it } from 'vitest';
import {
  FEATURE_STORAGE_KEY,
  clearFeatureState,
  loadFeatureState,
  saveFeatureState,
  type PersistedFeatureState,
} from './featureStorage.ts';

const VALID_STATE: PersistedFeatureState = {
  version: 1,
  bet: 25,
  remainingSpins: 6,
  totalSpinsAwarded: 8,
  spinsCompleted: 2,
  multiplier: 3,
  totalWin: 175,
};

describe('featureStorage', () => {
  it('returns null when storage is empty', () => {
    expect(loadFeatureState()).toBeNull();
  });

  it('round-trips valid PersistedFeatureState and clears cleanly', () => {
    saveFeatureState(VALID_STATE);
    expect(localStorage.getItem(FEATURE_STORAGE_KEY)).not.toBeNull();
    expect(loadFeatureState()).toEqual(VALID_STATE);

    clearFeatureState();
    expect(localStorage.getItem(FEATURE_STORAGE_KEY)).toBeNull();
    expect(loadFeatureState()).toBeNull();
  });

  it('allows remainingSpins === 0 for pending settlement after reload', () => {
    const pendingSettlement: PersistedFeatureState = {
      ...VALID_STATE,
      remainingSpins: 0,
      spinsCompleted: 8,
    };
    saveFeatureState(pendingSettlement);
    expect(loadFeatureState()).toEqual(pendingSettlement);
  });

  it('returns null and removes the key on corrupt JSON', () => {
    localStorage.setItem(FEATURE_STORAGE_KEY, '{not-valid-json');
    expect(loadFeatureState()).toBeNull();
    expect(localStorage.getItem(FEATURE_STORAGE_KEY)).toBeNull();
  });

  it('returns null and removes the key when fields are out of range or wrong types', () => {
    const invalidPayloads: unknown[] = [
      null,
      'string',
      [],
      { ...VALID_STATE, version: 2 },
      { ...VALID_STATE, bet: 0 },
      { ...VALID_STATE, bet: 10.5 },
      { ...VALID_STATE, remainingSpins: -1 },
      { ...VALID_STATE, totalSpinsAwarded: 0 },
      { ...VALID_STATE, spinsCompleted: -1 },
      { ...VALID_STATE, multiplier: 0 },
      { ...VALID_STATE, multiplier: 11 },
      { ...VALID_STATE, totalWin: -10 },
      { ...VALID_STATE, totalWin: '100' },
    ];

    for (const payload of invalidPayloads) {
      localStorage.setItem(FEATURE_STORAGE_KEY, JSON.stringify(payload));
      expect(loadFeatureState()).toBeNull();
      expect(localStorage.getItem(FEATURE_STORAGE_KEY)).toBeNull();
    }
  });
});
