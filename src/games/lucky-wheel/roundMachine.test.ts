import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createRoundMachine,
  type RoundPhase,
  type RoundState,
} from './roundMachine.ts';

const durations = {
  betting: 100,
  closed: 20,
  topMultiplier: 30,
  spinning: 40,
  result: 50,
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('createRoundMachine', () => {
  it('runs phases in order with exact timings over two Rounds', () => {
    const entries: [RoundPhase, RoundState, number][] = [];
    const machine = createRoundMachine({
      durations,
      onEnter: (phase, state) => entries.push([phase, state, Date.now()]),
    });
    machine.start();
    vi.advanceTimersByTime(2 * 240);

    expect(entries.map(([p, s, t]) => [p, s.roundNumber, t])).toEqual([
      ['betting', 1, 0],
      ['closed', 1, 100],
      ['topMultiplier', 1, 120],
      ['spinning', 1, 150],
      ['result', 1, 190],
      ['betting', 2, 240],
      ['closed', 2, 340],
      ['topMultiplier', 2, 360],
      ['spinning', 2, 390],
      ['result', 2, 430],
      ['betting', 3, 480],
    ]);
    for (const [phase, state, time] of entries) {
      expect(state.phase).toBe(phase);
      expect(state.phaseEndsAt).toBe(time + durations[phase]);
    }
    expect(machine.getState()).toEqual({
      phase: 'betting',
      phaseEndsAt: 580,
      roundNumber: 3,
    });
    machine.stop();
  });

  it('does not enter the next phase one tick early', () => {
    const onEnter = vi.fn();
    const machine = createRoundMachine({ durations, onEnter });
    machine.start();
    vi.advanceTimersByTime(99);
    expect(onEnter).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(onEnter).toHaveBeenCalledTimes(2);
    machine.stop();
  });

  it('stop() prevents further onEnter calls and is idempotent', () => {
    const onEnter = vi.fn();
    const machine = createRoundMachine({ durations, onEnter });
    machine.start();
    vi.advanceTimersByTime(130);
    machine.stop();
    machine.stop();
    const calls = onEnter.mock.calls.length;
    vi.advanceTimersByTime(10_000);
    expect(onEnter).toHaveBeenCalledTimes(calls);
  });
});
