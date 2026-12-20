export const ROUND_PHASES = [
  'betting',
  'closed',
  'topMultiplier',
  'spinning',
  'bonus',
  'result',
] as const;
export type RoundPhase = (typeof ROUND_PHASES)[number];

export type PhaseDurations = Readonly<Record<RoundPhase, number>>;

export const DEFAULT_DURATIONS_MS: PhaseDurations = {
  betting: 15000,
  closed: 1500,
  topMultiplier: 3000,
  spinning: 6000,
  bonus: 4500,
  result: 4000,
};

export const REDUCED_MOTION_DURATIONS_MS: PhaseDurations = {
  ...DEFAULT_DURATIONS_MS,
  topMultiplier: 600,
  spinning: 600,
  bonus: 1000,
};

export interface RoundState {
  readonly phase: RoundPhase;
  readonly phaseEndsAt: number;
  readonly roundNumber: number;
}

export interface RoundMachine {
  start(): void;
  stop(): void;
  reschedule(ms: number): void;
  getState(): RoundState;
}

/** Framework-free Round timeline: betting, closed, topMultiplier, spinning, bonus, result, repeat. */
export function createRoundMachine({
  durations,
  onEnter,
  shouldSkipPhase,
  getPhaseDuration,
}: {
  durations: PhaseDurations;
  onEnter: (phase: RoundPhase, state: RoundState) => void;
  shouldSkipPhase?: (phase: RoundPhase) => boolean;
  getPhaseDuration?: (phase: RoundPhase) => number;
}): RoundMachine {
  let state: RoundState = { phase: 'betting', phaseEndsAt: 0, roundNumber: 0 };
  let timer: ReturnType<typeof setTimeout> | null = null;

  function scheduleNext(phase: RoundPhase, roundNumber: number, ms: number) {
    if (timer !== null) clearTimeout(timer);
    state = { phase, phaseEndsAt: Date.now() + ms, roundNumber };
    timer = setTimeout(() => {
      const next = ROUND_PHASES.indexOf(phase) + 1;
      if (next < ROUND_PHASES.length) enter(ROUND_PHASES[next], roundNumber);
      else enter('betting', roundNumber + 1);
    }, ms);
  }

  function enter(phase: RoundPhase, roundNumber: number) {
    if (shouldSkipPhase?.(phase)) {
      const next = ROUND_PHASES.indexOf(phase) + 1;
      if (next < ROUND_PHASES.length) enter(ROUND_PHASES[next], roundNumber);
      else enter('betting', roundNumber + 1);
      return;
    }
    const duration = getPhaseDuration?.(phase) ?? durations[phase];
    scheduleNext(phase, roundNumber, duration);
    onEnter(phase, state);
  }

  return {
    start() {
      if (timer === null) enter('betting', 1);
    },
    stop() {
      if (timer !== null) clearTimeout(timer);
      timer = null;
    },
    reschedule(ms: number) {
      if (timer === null) return;
      scheduleNext(state.phase, state.roundNumber, ms);
    },
    getState: () => state,
  };
}
