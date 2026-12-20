export const ROUND_PHASES = [
  'betting',
  'closed',
  'topMultiplier',
  'spinning',
  'result',
] as const;
export type RoundPhase = (typeof ROUND_PHASES)[number];

export type PhaseDurations = Readonly<Record<RoundPhase, number>>;

export const DEFAULT_DURATIONS_MS: PhaseDurations = {
  betting: 15000,
  closed: 1500,
  topMultiplier: 3000,
  spinning: 6000,
  result: 4000,
};

export const REDUCED_MOTION_DURATIONS_MS: PhaseDurations = {
  ...DEFAULT_DURATIONS_MS,
  topMultiplier: 600,
  spinning: 600,
};

export interface RoundState {
  readonly phase: RoundPhase;
  readonly phaseEndsAt: number;
  readonly roundNumber: number;
}

export interface RoundMachine {
  start(): void;
  stop(): void;
  getState(): RoundState;
}

/** Framework-free Round timeline: betting, closed, topMultiplier, spinning, result, repeat. */
export function createRoundMachine({
  durations,
  onEnter,
}: {
  durations: PhaseDurations;
  onEnter: (phase: RoundPhase, state: RoundState) => void;
}): RoundMachine {
  let state: RoundState = { phase: 'betting', phaseEndsAt: 0, roundNumber: 0 };
  let timer: ReturnType<typeof setTimeout> | null = null;

  function enter(phase: RoundPhase, roundNumber: number) {
    const duration = durations[phase];
    state = { phase, phaseEndsAt: Date.now() + duration, roundNumber };
    timer = setTimeout(() => {
      const next = ROUND_PHASES.indexOf(phase) + 1;
      if (next < ROUND_PHASES.length) enter(ROUND_PHASES[next], roundNumber);
      else enter('betting', roundNumber + 1);
    }, duration);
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
    getState: () => state,
  };
}
