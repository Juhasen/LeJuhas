# Lucky Wheel Show: Bonus Rounds (Double or Split, Crate Hunt, Drop Zone)

Issue: #17

## Problem Statement

Lucky Wheel Show currently has 9 generic `bonus` Segments that cannot be bet on and announce `"Bonus round coming soon."` when the wheel stops on one. Issue #17 replaces that placeholder with three playable, distinct **Bonus Rounds**—**Double or Split**, **Crate Hunt**, and **Drop Zone**—each with its own bettable segment type, Top Multiplier stacking, pure seedable math, readable animation with reduced-motion fallback, and whole-game RTP verified between 94% and 97%.

## Solution

Split the 9 existing `bonus` Segments on the 54-segment wheel into three bettable bonus segment types (`doubleOrSplit`: 4, `crateHunt`: 3, `dropZone`: 2), splitting the existing `bonus` Top Multiplier weight (590) across them (220 / 200 / 170) so all four number types keep their exact existing analytic RTPs. Add a pure, seedable module (`src/games/lucky-wheel/bonusRounds.ts`) exporting deterministic outcome generators for all three Bonus Rounds (including full plinko ball paths and a capped `DOUBLE` loop for Drop Zone), integrate a `bonus` phase into the Round state machine, and render dedicated SVG/CSS stage components (`src/games/lucky-wheel/BonusStage.tsx`) with distinct animations and instant reduced-motion views. Only players who bet on the triggered bonus segment type win; players without a matching bet watch the same round outcome as spectators.

## User Stories

1. **As a player**, I want to bet on Double or Split, Crate Hunt, and Drop Zone alongside numbers 1, 2, 5, and 10 so that I can play for bonus multipliers.
2. **As a player who bet on the winning bonus segment**, I want to watch Double or Split flip a red/blue coin (`x2`–`x50`), pick a crate from a 48-crate grid in Crate Hunt (`x5`–`x500`) within 10 seconds (with auto-pick on timeout), or watch Drop Zone drop a ball down a 16-slot peg board (`x2`–`x1 000` plus `DOUBLE`) so that the bonus round feels distinct and fair.
3. **As a player who bet on a bonus segment that received the Top Multiplier**, I want my bonus multiplier scaled by that Top Multiplier so that Top Multipliers meaningfully boost bonus wins.
4. **As a player who did not bet on the triggered bonus segment**, I want to watch the bonus round play out without my Balance changing so that spectator rounds stay engaging and transparent.
5. **As a player with `prefers-reduced-motion: reduce`**, I want each bonus round to show the outcome directly without spinning, flipping, or falling animations so that the game stays comfortable and readable.
6. **As a keyboard or screen-reader user**, I want Crate Hunt crates to be native buttons with accessible names and live-region announcements for bonus triggers, picks, doubles, and payouts so that every bonus round is operable and understandable.

## Repo facts

- **Build / test / lint / format:** `npm run build` (`tsc -b && vite build`), `npm test` (`vitest run`), `npm run lint` (`eslint .`), `npm run format:check` (`prettier --check .`), `npm run format` (`prettier --write .`). Node `>= 24`.
- **Start / redeploy / health check:** `npm run dev` (Vite at `http://localhost:5173/`); `npm run preview` (`http://localhost:4173/`). Route: `/games/lucky-wheel`. Health check: HTTP 200 on `/games/lucky-wheel` and rendered `<h1>Lucky Wheel Show</h1>`.
- **Relevant files and interfaces:**
  - `src/games/lucky-wheel/math.ts` — `SEGMENT_TYPES`, `NUMBER_TYPES`, `WHEEL_SEGMENTS` (54), `TOP_MULTIPLIER_TYPE_WEIGHTS`, `TOP_MULTIPLIER_VALUES`, `createRng`, `drawRound`, `settleBets`, `RoundOutcome`, `Bets`, `Settlement`
  - `src/games/lucky-wheel/bets.ts` — `Board`, `Placement`, `placeChip`, `undoLast`, `clearBets`, `repeatBets`, `toBets`, `totalPlaced`
  - `src/games/lucky-wheel/roundMachine.ts` — `ROUND_PHASES`, `DEFAULT_DURATIONS_MS`, `REDUCED_MOTION_DURATIONS_MS`, `createRoundMachine`
  - `src/games/lucky-wheel/LuckyWheel.tsx` — round lifecycle, wallet withdraw/credit, betting spots, `wheel-announcer` live region, `Last results` history
  - `src/games/lucky-wheel/Wheel.tsx` — SVG wheel wedges, `TopMultiplierReel`
  - `src/games/lucky-wheel/wheelGeometry.ts` — `SEGMENT_ANGLE`, `segmentAtRotation`, `computeTargetRotation`
  - `src/games/lucky-wheel/math.test.ts`, `roundMachine.test.ts`, `LuckyWheel.test.tsx` — existing Vitest suites
  - `src/index.css` — global `.wheel*` styles (around line 1184)
- **Decisions already made:** `docs/adr/0001-v1-frontend-stack.md` (frontend-only Vite + React + TS, plain global CSS, Zustand Wallet, Vitest + RTL). `GLOSSARY.md` defines `Round`, `Bet`, `Segment`, `Top Multiplier`, `Bonus Round`, `Balance`, `Wallet`. No backend.
- **Stack packages:** `frontend-design`, `accessibility` (Web Frontend core).

## Implementation Decisions

### 1. Segment types, wheel layout, and Top Multiplier weights (`src/games/lucky-wheel/math.ts`)

- Define:
  ```ts
  export const BONUS_TYPES = ['doubleOrSplit', 'crateHunt', 'dropZone'] as const;
  export type BonusType = (typeof BONUS_TYPES)[number];
  export const SEGMENT_TYPES = [...NUMBER_TYPES, ...BONUS_TYPES] as const;
  export type SegmentType = (typeof SEGMENT_TYPES)[number];
  ```
- Export `isBonusType(type: SegmentType): type is BonusType` and update existing `isNumberType(type: SegmentType): type is NumberType` in `src/games/lucky-wheel/math.ts` from `type !== 'bonus'` to `!isBonusType(type)`.
- Widen `Bets` (defined in `src/games/lucky-wheel/math.ts`) to `Partial<Record<SegmentType, number>>` and update `sumBets` (`src/games/lucky-wheel/math.ts`) to iterate over `SEGMENT_TYPES`.
- Widen `Placement.type`, `placeChip` (`src/games/lucky-wheel/bets.ts`), and `handleSpot` (`src/games/lucky-wheel/LuckyWheel.tsx`) to `SegmentType`, and update `repeatBets` (`src/games/lucky-wheel/bets.ts`) to iterate over `SEGMENT_TYPES` so players can bet on, sum, undo, clear, and repeat all 7 segment types (`1`, `2`, `5`, `10`, `doubleOrSplit`, `crateHunt`, `dropZone`).
- Replace the 9 `'bonus'` entries in `WHEEL_SEGMENTS` **in place** (same indices 8, 11, 16, 21, 26, 32, 39, 45, 52, preserving circular non-adjacency of every `5`, `10`, and bonus Segment):
  - `doubleOrSplit`: 4 segments (indices 8, 21, 32, 45)
  - `crateHunt`: 3 segments (indices 11, 26, 39)
  - `dropZone`: 2 segments (indices 16, 52)
  - Update `SEGMENT_COUNTS` accordingly (`21 / 13 / 7 / 4 / 4 / 3 / 2`, sum = 54).
- Split `TOP_MULTIPLIER_TYPE_WEIGHTS.bonus` (`590`) into:
  - `doubleOrSplit: 220` (`meanTopM = 1 + 0.22 * 3.4 = 1.748`)
  - `crateHunt: 200` (`meanTopM = 1 + 0.20 * 3.4 = 1.680`)
  - `dropZone: 170` (`meanTopM = 1 + 0.17 * 3.4 = 1.578`)
  - All number type weights (`135 / 140 / 80 / 55`) and `TOP_MULTIPLIER_VALUES` remain unchanged, keeping number-type analytic RTPs identical (`0.9563 / 0.9514 / 0.9541 / 0.9533`).
- Update `segmentLabel(type)`:
  - `'doubleOrSplit'` → `'Double or Split'`
  - `'crateHunt'` → `'Crate Hunt'`
  - `'dropZone'` → `'Drop Zone'`
- Update `Wheel.tsx` wedge short labels for bonus types to distinct non-color-only text (`D/S`, `CH`, `DZ`) with distinct CSS modifier classes `.wheel__seg--doubleOrSplit`, `.wheel__seg--crateHunt`, `.wheel__seg--dropZone`.

### 2. Pure seedable bonus round engine (`src/games/lucky-wheel/bonusRounds.ts`)

Every generator is pure, takes an injected `rng: () => number`, and returns the full outcome so the UI only replays the pre-computed result:

1. **Double or Split** (`playDoubleOrSplit(rng)`):
   - Two independently drawn multipliers (`red`, `blue`) from a weighted table spanning `x2` to `x50`:
     `[{ value: 2, weight: 24 }, { value: 3, weight: 21 }, { value: 5, weight: 19 }, { value: 7, weight: 13 }, { value: 10, weight: 10 }, { value: 15, weight: 6 }, { value: 25, weight: 4 }, { value: 50, weight: 3 }]` (weight sum `100`, mean `7.37`, analytic RTP `4/54 * 1.748 * 7.37 = 0.9543`).
   - Fair coin flip (`rng() < 0.5 ? 'red' : 'blue'`).
   - Returns `{ kind: 'doubleOrSplit', red, blue, winningSide: 'red' | 'blue', baseMultiplier }`.

2. **Crate Hunt** (`playCrateHunt(rng, pickedIndex?)`):
   - `CRATE_COUNT = 48` (6 rows × 8 cols grid), `CRATE_PICK_TIMEOUT_MS = 10_000`.
   - Each crate multiplier is independently drawn from a weighted table spanning `x5` to `x500`:
     `[{ value: 5, weight: 530 }, { value: 7, weight: 235 }, { value: 10, weight: 120 }, { value: 15, weight: 53 }, { value: 20, weight: 31 }, { value: 50, weight: 17 }, { value: 100, weight: 9 }, { value: 200, weight: 3 }, { value: 500, weight: 2 }]` (weight sum `1000`, mean `10.26`, analytic RTP `3/54 * 1.68 * 10.26 = 0.9576`).
   - Also pre-draws `autoPickIndex = Math.floor(rng() * 48)` (clamped `0..47`).
   - If `pickedIndex` is omitted (timeout or spectator) or out of range, uses `autoPickIndex` and sets `autoPicked: true`; otherwise uses `pickedIndex` and sets `autoPicked: false`.
   - Because crates are i.i.d. from the same pool, player choice and timeout auto-pick have identical RTP.
   - Returns `{ kind: 'crateHunt', crates: readonly number[], pickedIndex, autoPicked, baseMultiplier }`.
   - Helper `resolveCratePick(outcome, pickedIndex)` lets the UI pre-generate the 48-crate board when entering the bonus phase, then apply the user's pick (or keep `autoPickIndex` on timeout) without re-rolling the board.

3. **Drop Zone** (`playDropZone(rng)`):
   - Peg board with `DROP_ZONE_ROWS = 15` binary rows → `16` bottom slots (exact binomial `B(15, 0.5)`).
   - `DROP_ZONE_SLOTS`: `[1000, 500, 200, 50, 25, 15, 10, 7, 'DOUBLE', 7, 10, 15, 25, 50, 2, 1000]` (contains `2`, `1000`, and one `'DOUBLE'` at center slot `8` with probability `6435/32768 ≈ 19.64%`).
   - `DROP_ZONE_MAX_DOUBLES = 5`.
   - Each drop generates a `directions: readonly (0 | 1)[]` of length 15 (`rng() < 0.5 ? 0 : 1`), where `0` = left and `1` = right; `slotIndex` = sum of directions (`0..15`). The ball's path is derived deterministically from `directions` (cumulative right-step count at each row `0..15`).
   - If the ball lands on `'DOUBLE'` and `doubleCount < DROP_ZONE_MAX_DOUBLES`, increment `doubleCount`, double every numeric slot value (`slotMultiplier = 2 ** doubleCount`), record the drop `{ directions, slotIndex, landed: 'DOUBLE', slotMultiplierBefore }`, and drop again.
   - When `doubleCount === DROP_ZONE_MAX_DOUBLES`, the `'DOUBLE'` slot is excluded by re-drawing that drop's directions until it lands on a numeric slot (bounded loop, exact conditional distribution `eNum / (1 - pDouble)`).
   - With `DROP_ZONE_MAX_DOUBLES = 5`, analytic expected multiplier is `16.5322`, analytic RTP `2/54 * 1.578 * 16.5322 = 0.9662` (strictly inside `[0.94, 0.97]`).
   - Returns `{ kind: 'dropZone', drops: readonly DropZoneDrop[], doubleCount, finalSlotIndex, baseMultiplier }`.

### 3. Top Multiplier stacking and settlement (`src/games/lucky-wheel/math.ts`)

- Add optional `bonus?: BonusOutcome` (or pass `bonusBaseMultiplier`) to `settleBets(bets, outcome, bonusBaseMultiplier?)`:
  - Number wins keep exact existing payout: `winningStake * (PAYOUT_ODDS[winningType] * appliedMultiplier + 1)`.
  - Bonus wins pay **total multiplier** (including stake):
    - `appliedMultiplier = winningStake > 0 && topMultiplier.type === winningType ? topMultiplier.multiplier : 1`
    - `totalReturn = winningStake * (bonusBaseMultiplier * appliedMultiplier)`
  - If `winningStake === 0` (spectator Round or bet only on other segments), `totalReturn = 0`.
- `drawRound(rng)` keeps its exact draw order (`topMultiplier`, then `winningIndex`) for existing seed compatibility; bonus outcomes are drawn with a separate call (`drawBonusOutcome(winningType, rng)`) using the round RNG after `winningIndex` when `isBonusType(winningType)`.

### 4. Round timeline integration (`src/games/lucky-wheel/roundMachine.ts` & `LuckyWheel.tsx`)

- Insert `'bonus'` between `'spinning'` and `'result'` in `ROUND_PHASES`:
  `['betting', 'closed', 'topMultiplier', 'spinning', 'bonus', 'result']`.
- Extend `createRoundMachine` in `src/games/lucky-wheel/roundMachine.ts` with:
  - `shouldSkipPhase?: (phase: RoundPhase) => boolean` — skips `'bonus'` straight to `'result'` for number outcomes (preserving fast number-round pacing).
  - `getPhaseDuration?: (phase: RoundPhase) => number` — evaluated inside `enter()` before scheduling the timer (falls back to `durations[phase]`), so `'bonus'` can run for the exact duration of the drawn bonus round (`outcome` and `bonusOutcome` are already set during `'closed'`).
  - `reschedule(ms: number): void` on the returned `RoundMachine` — clears the pending timer and schedules transition to the next phase after `ms` (updates `phaseEndsAt`), used when a Crate Hunt player picks a crate early so the reveal window finishes cleanly.
- Durations (`DEFAULT_DURATIONS_MS.bonus = 4500`, `REDUCED_MOTION_DURATIONS_MS.bonus = 1000`):
  - **Double or Split:** `4500ms` (normal), `1000ms` (reduced motion; shows both sides and winning face directly).
  - **Crate Hunt (active player who bet on `crateHunt`):** `10000ms` pick window + `2000ms` reveal (`12000ms` total) in normal mode; `10000ms` pick window + `1000ms` instant reveal (`11000ms` total) in reduced motion so the player never loses the pick window. Clicking a crate immediately reveals all 48 crates and calls `machine.reschedule(2000)` (`1000` under reduced motion).
  - **Crate Hunt (spectator with no bet on `crateHunt`):** immediately reveals all 48 crates (framing `autoPickIndex` as `Auto-picked`) on entering `'bonus'`, lasting `2000ms` (normal) / `1000ms` (reduced motion).
  - **Drop Zone:** `3500ms * bonusOutcome.drops.length` (normal, up to 6 drops = `21000ms`); `1000ms` (reduced motion; shows final slot highlighted and full drop history text directly).
- `pendingReturnRef` lifecycle and unmount safety:
  - Initialize `pendingReturnRef.current` in `'closed'` via `settleBets(accepted, outcome, bonusOutcome?.baseMultiplier)`. For Crate Hunt, this uses the pre-drawn `autoPickIndex` outcome as the default.
  - When a player manually picks a crate during `'bonus'`, recompute `bonusOutcome = resolveCratePick(bonusOutcome, pickedIndex)` and immediately recalculate `pendingReturnRef.current = accepted ? settleBets(accepted, outcome, bonusOutcome.baseMultiplier).totalReturn : 0` before entering `'result'`.
  - Credit `pendingReturnRef.current` on entering `'result'`, preserving the existing unmount safety credit cleanup.
- History entries: for bonus rounds, display `baseMultiplier * (topMultiplier.type === winningType ? topMultiplier.multiplier : 1)` even on spectator rounds (where no bet was placed), and include a `Top ×M` badge when Top Multiplier matched the bonus type (e.g. `Double or Split ×15 (Top ×3)`).

### 5. UI, distinct animations, reduced motion, and accessibility (`src/games/lucky-wheel/BonusStage.tsx` & `src/index.css`)

- Add a focused bonus stage panel rendered during the `'bonus'` (and briefly in `'result'`) phase, styled with the existing global CSS custom properties and `.wheel__bonus*` classes:
  - **Double or Split:** 3D CSS `rotateY` coin flip showing red face (`Red ×N`) and blue face (`Blue ×M`), landing with the winning face forward and highlighted border + text badge. Reduced motion shows both values and marks the winning side directly with no flip animation.
  - **Crate Hunt:** Responsive 8×6 grid of 48 native `<button>` crates with countdown (`Pick a crate: N s`), keyboard operable (Enter/Space), `aria-label="Crate N"` (closed) / `"Crate N: ×M"` (revealed). On pick or timeout, all 48 crates reveal simultaneously with the chosen crate visually framed and labeled (`Your pick` or `Auto-picked`). Reduced motion flips directly to revealed values without transition.
  - **Drop Zone:** SVG peg board (15 staggered rows of pegs, 16 labeled bottom slots including `DOUBLE`), animated SVG ball stepping along the pre-computed `directions` path from top to bottom. On `DOUBLE`, announces `"DOUBLE! All slots doubled."`, updates slot labels to doubled values, and replays the next drop in `drops`. Reduced motion renders the final drop slot highlighted with the full `drops` summary listed as text (e.g. `DOUBLE → ×14`).
- Display Top Multiplier stacking explicitly whenever applied: e.g., `Base ×10 × Top Multiplier ×3 = ×30`.
- Announce bonus triggers, `DOUBLE` retriggers, Crate Hunt pick/auto-pick, and final payout via the existing `data-testid="wheel-announcer"` live region (`role="status"`).
- All interactive betting spots (now 7: `1`, `2`, `5`, `10`, `Double or Split`, `Crate Hunt`, `Drop Zone`) and crates use native `<button>` elements with visible `:focus-visible` outlines and minimum `24×24px` target size (WCAG 2.5.8). Bonus betting spots use `aria-label="Bet on <segmentLabel>, bonus round, current bet <formattedAmount>"` (since `PAYOUT_ODDS` applies only to `NumberType`).

## Testing Decisions

- **Validation platforms:** web
- **Unit / Integration Tests**:
  - Command: `npm test` (`vitest run`).
  - Seam 1 — Pure bonus math (`src/games/lucky-wheel/bonusRounds.test.ts`, new file following `math.test.ts` prior art):
    - Determinism: same seed produces identical outcome (and identical Drop Zone `directions` paths).
    - Double or Split: multipliers stay within `[2, 50]`, winning side matches `baseMultiplier`.
    - Crate Hunt: 48 crates in `[5, 500]`, explicit `pickedIndex` selects that crate with `autoPicked: false`, omitted/timeout uses `autoPickIndex` with `autoPicked: true`, `resolveCratePick` preserves the same 48-crate board.
    - Drop Zone: 16 slots including `2`, `1000`, and `'DOUBLE'`; every drop has 15 `0|1` directions summing to `slotIndex`; hitting `'DOUBLE'` doubles all slot values and drops again; hitting `'DOUBLE'` at `DROP_ZONE_MAX_DOUBLES` (5) terminates cleanly on a numeric slot.
  - Seam 2 — Round math & settlement (`src/games/lucky-wheel/math.test.ts`, existing file — update `'bonus'` assertions to the 3 new bonus types):
    - Wheel layout: 54 segments (`21/13/7/4/4/3/2`), no adjacent `5`, `10`, or bonus pair.
    - `sumBets` and `repeatBets` include bonus segment types alongside number types.
    - Top Multiplier stacking: bonus payout equals `stake * baseMultiplier * topMultiplier` when `topMultiplier.type === winningType`, and `stake * baseMultiplier` otherwise; `0` when player did not bet on that bonus segment.
    - Analytic RTP for every number type (`1, 2, 5, 10`) and every bonus type (`doubleOrSplit, crateHunt, dropZone`) is within `[0.94, 0.97]`.
    - Monte Carlo RTP test over whole game (numbers + all 3 bonuses, seeded `createRng`) lands strictly between `0.94` and `0.97`.
  - Seam 3 — Round machine (`src/games/lucky-wheel/roundMachine.test.ts`, existing file — add `bonus` to `durations` fixtures):
    - Verifies `'bonus'` phase runs when not skipped and is bypassed straight to `'result'` for number outcomes.
    - Verifies `getPhaseDuration` overrides the static duration and `reschedule(ms)` shortens the active phase timer cleanly.
  - Seam 4 — React UI integration (`src/games/lucky-wheel/LuckyWheel.test.tsx`, existing file — add `bonus` to `durationsMs` fixtures and update `'bonus'` assertions):
    - Betting on each bonus segment type and triggering its bonus round credits the stacked return (including `sumBets`/`Repeat` support for bonus bets).
    - Spectator round on a bonus segment plays the bonus view without changing Balance (and reveals Crate Hunt immediately with `Auto-picked`).
    - Crate Hunt 10s timeout auto-picks a crate and reveals all 48 crates; manual click picks early, updates `pendingReturnRef`, and reschedules to the reveal window.
    - Drop Zone displays `DOUBLE` announcement and final doubled multiplier.
    - Reduced motion renders each bonus round outcome directly without CSS animation/transition styles while preserving the 10s pick window for active Crate Hunt players.
- **Local Deployment Check**: `npm run build` succeeds, `npm run preview` serves `/games/lucky-wheel` with HTTP 200 and no console errors.
- **Web / HTTP Gateway Verification (`playwright-cli`)**:
  - Open `/games/lucky-wheel` in `npm run preview` (no test hook required): verify all 7 betting spots (`1`, `2`, `5`, `10`, `Double or Split`, `Crate Hunt`, `Drop Zone`) render with distinct non-color-only wheel wedge labels (`D/S`, `CH`, `DZ`), are keyboard-reachable and operable with chips/Undo/Clear/Repeat, show no horizontal overflow at desktop and mobile viewports, and respect `prefers-reduced-motion: reduce`. Triggering each specific bonus round and `DOUBLE` path deterministically is covered by the seeded Vitest/RTL suite above.
- **Mobile App Flow Verification (`maestro`)**: `n/a (not selected)`
- **Hyper-V Lab Verification (`hyperv-lab`)**: `n/a (not selected)`
- **Manual Verification**: Inspect visual readability and contrast of all three bonus animations (coin flip, 48-crate grid, 16-slot plinko board) on desktop and mobile viewports.

## Out of Scope

- Multiplayer shared server state or real-time synchronized rounds across browsers (LeJuhas v1 is frontend-only per ADR 0001).
- Sound effects or background audio.
- Canvas/PixiJS rewrite (plain SVG + CSS animations match existing `Wheel.tsx` and ADR 0001).
- Persistence of in-progress bonus rounds across page reloads (Lucky Wheel Show rounds are ephemeral live-style rounds).
- Changing existing number-type payout odds (`1:1`, `2:1`, `5:1`, `10:1`) or `TOP_MULTIPLIER_VALUES`.

## Further Notes

- Decided: Split the 9 existing `'bonus'` segments into `doubleOrSplit` (4), `crateHunt` (3), and `dropZone` (2) at their existing indices -> keeps circular non-adjacency rule intact and gives natural low/medium/high volatility progression.
- Decided: Split `TOP_MULTIPLIER_TYPE_WEIGHTS.bonus` (`590`) into `220 / 200 / 170` -> preserves exact existing analytic RTPs (`0.9563 / 0.9514 / 0.9541 / 0.9533`) for all four number types while letting each bonus round carry exciting multipliers within its issue-specified range.
- Decided: Bonus payouts use total multiplier (`winningStake * baseMultiplier * appliedTopMultiplier`, not `+ 1`) -> matches standard game-show multiplier semantics (`x2` returns `2×` stake).
- Decided: Cap Drop Zone repeated `DOUBLE` drops at `DROP_ZONE_MAX_DOUBLES = 5` by excluding `'DOUBLE'` on the final drop -> guarantees bounded termination, exact analytic RTP (`0.9662`), and clean path replay.
- Decided: Pre-draw Crate Hunt's 48 crates and `autoPickIndex` when entering the bonus phase, then apply the player's click via `resolveCratePick` -> keeps the entire bonus outcome pure, seedable, and invariant to pick timing while giving identical RTP for manual pick and timeout auto-pick.
- Decided: Reuse existing `roundMachine.ts` with `shouldSkipPhase`, `getPhaseDuration`, and `reschedule(ms)` and insert `'bonus'` between `'spinning'` and `'result'` -> keeps number rounds fast, supports variable bonus durations (including multi-drop Drop Zone and early Crate Hunt pick), and reuses the single round timeline seam.
- Decided: Under reduced motion, Crate Hunt keeps the 10-second pick window for active players with instant (non-animated) reveal on pick/timeout, while spectator Crate Hunt reveals immediately -> preserves player agency without sacrificing reduced-motion comfort.
- Decided: No new ADR needed -> all choices extend ADR 0001 (frontend-only, plain SVG/CSS, Zustand, Vitest) without introducing hard-to-reverse trade-offs.
- Glossary: Segment -> updated to list the three Bonus Rounds (Double or Split, Crate Hunt, Drop Zone) as distinct bettable segment types.
- Glossary: Bonus Round -> added definition of the three mini-games triggered by bonus Segments.
