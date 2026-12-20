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
  bonus: 60,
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
    vi.advanceTimersByTime(2 * 300);

    expect(entries.map(([p, s, t]) => [p, s.roundNumber, t])).toEqual([
      ['betting', 1, 0],
      ['closed', 1, 100],
      ['topMultiplier', 1, 120],
      ['spinning', 1, 150],
      ['bonus', 1, 190],
      ['result', 1, 250],
      ['betting', 2, 300],
      ['closed', 2, 400],
      ['topMultiplier', 2, 420],
      ['spinning', 2, 450],
      ['bonus', 2, 490],
      ['result', 2, 550],
      ['betting', 3, 600],
    ]);
    for (const [phase, state, time] of entries) {
      expect(state.phase).toBe(phase);
      expect(state.phaseEndsAt).toBe(time + durations[phase]);
    }
    expect(machine.getState()).toEqual({
      phase: 'betting',
      phaseEndsAt: 700,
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

  it('skips bonus straight to result when shouldSkipPhase returns true', () => {
    const phases: RoundPhase[] = [];
    const machine = createRoundMachine({
      durations,
      shouldSkipPhase: (phase) => phase === 'bonus',
      onEnter: (phase) => phases.push(phase),
    });
    machine.start();
    vi.advanceTimersByTime(240);
    expect(phases).toEqual([
      'betting',
      'closed',
      'topMultiplier',
      'spinning',
      'result',
      'betting',
    ]);
    machine.stop();
  });

  it('uses getPhaseDuration when provided and falls back to static durations', () => {
    const entries: [RoundPhase, number][] = [];
    const machine = createRoundMachine({
      durations,
      getPhaseDuration: (phase) => (phase === 'bonus' ? 120 : durations[phase]),
      onEnter: (phase) => entries.push([phase, Date.now()]),
    });
    machine.start();
    vi.advanceTimersByTime(360);
    expect(entries).toEqual([
      ['betting', 0],
      ['closed', 100],
      ['topMultiplier', 120],
      ['spinning', 150],
      ['bonus', 190],
      ['result', 310],
      ['betting', 360],
    ]);
    machine.stop();
  });

  it('reschedule(ms) updates phaseEndsAt and transitions after ms', () => {
    const entries: [RoundPhase, number][] = [];
    const machine = createRoundMachine({
      durations,
      onEnter: (phase) => entries.push([phase, Date.now()]),
    });
    machine.start();
    vi.advanceTimersByTime(190);
    expect(machine.getState().phase).toBe('bonus');
    expect(machine.getState().phaseEndsAt).toBe(250);

    machine.reschedule(15);
    expect(machine.getState().phaseEndsAt).toBe(205);
    vi.advanceTimersByTime(14);
    expect(machine.getState().phase).toBe('bonus');
    vi.advanceTimersByTime(1);
    expect(machine.getState().phase).toBe('result');
    expect(entries.at(-1)).toEqual(['result', 205]);
    machine.stop();
  });
});
