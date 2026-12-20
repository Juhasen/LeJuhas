# Lucky Wheel Show: live-style money wheel game (base game)

Issue: #16

## Problem Statement

LeJuhas has one Game, the Slot Machine. Players want a second, different kind of Game: a simulated live game-show money wheel where they bet on segment types during a timed Betting phase, a Top Multiplier may boost one segment type, and an animated wheel decides each Round. The base game must be fair (number-segment RTP 94–97%), must keep the Wallet correct when the player leaves mid-Round, and must leave room for bonus rounds in a follow-up ticket.

## Solution

Add a new Game module `src/games/lucky-wheel/` registered in `GAMES` with slug `lucky-wheel`, so it gets a lazy route `/games/lucky-wheel` and a Lobby card for free. Split it into three layers:

1. **Pure math (`math.ts`)**: a fixed 54-Segment layout, seeded draws for the winning Segment and the Top Multiplier, and a payout function. All functions take an injected `rng: () => number` (same Mulberry32 pattern as the Slot Machine).
2. **Round state machine (`roundMachine.ts`)**: a framework-free timeline `betting → closed → topMultiplier → spinning → result → betting`, driven by `setTimeout`, with injected durations and callbacks. Tested with Vitest fake timers and no DOM.
3. **React UI (`LuckyWheel.tsx` + helpers)**: an SVG wheel rotated with a CSS transition that lands on the drawn Segment, a small Top Multiplier reel, a betting board with chips, undo/clear/repeat, a countdown, and a history strip of the last 20 results. Plain global CSS in `src/index.css` per ADR 0001; no new dependencies.

Bets are taken from the Balance with one `withdraw(total)` when betting closes, and the outcome is drawn at that same moment. The total return is credited at the `result` phase. If the component unmounts after Bets were taken but before they were settled, it credits the already-drawn return immediately (settle on leave, same as the Slot Machine's unmount rule). Bets placed during an unfinished Betting phase were never taken, so they are simply dropped.

## User Stories

1. **As a player**, I want to open Lucky Wheel Show from the Lobby so that I can play a second Game.
2. **As a player**, I want a 15-second Betting phase with chips 1, 5, 10, 25 and 50 on the segment types 1, 2, 5 and 10 so that I can spread my stake.
3. **As a player**, I want undo, clear and repeat-last-bets buttons so that I can fix mistakes and replay a favourite pattern quickly.
4. **As a player**, I want to see the Top Multiplier picked before the wheel spins so that I know which segment type is boosted this Round.
5. **As a player**, I want the wheel to slow down realistically and stop exactly on the winning Segment so that the result feels fair and readable.
6. **As a player**, I want my winnings credited automatically and the last 20 results shown so that I can follow the game.
7. **As a spectator**, I want Rounds to keep running when I place no Bets so that I can watch before playing.
8. **As a player who prefers reduced motion**, I want the result shown instantly with a highlight instead of a long spin.
9. **As a player who leaves mid-Round**, I want my Bets settled so that I never lose money to a Round I did not see finish.

## Repo facts

- **Build / test / lint / format:** `npm ci`, `npm run build` (`tsc -b && vite build`), `npm test` (`vitest run`), `npm run lint` (`eslint .`), `npm run format:check` (`prettier --check .`), `npm run format`. CI (`.github/workflows/ci.yml`) runs format check, lint, test, build on PRs and pushes to `main`.
- **Start / redeploy / health check:** `npm run dev` serves `http://localhost:5173/`; `npm run build && npm run preview` serves `http://localhost:4173/`. Frontend-only SPA, no backend, no env vars. Node `>= 24` (`.nvmrc`).
- **Compiler & test constraints:** TS `erasableSyntaxOnly` (no `enum`; use `as const`), `verbatimModuleSyntax`, imports with `.ts`/`.tsx` extensions. `eslint-plugin-react-refresh`: keep non-component exports in `.ts` files. Vitest jsdom, `globals: false` (import `describe/it/expect/vi` from `vitest`). `src/test/setup.ts` resets `useWallet` and `localStorage` after each test and polyfills `<dialog>`.
- **Relevant files and interfaces:**
  - `src/games/registry.ts`: `GameDefinition { slug, name, description, lazy }`, `GAMES` array (currently `[slotMachineGame]`).
  - `src/games/slot-machine/index.ts`: prior art for a `GameDefinition` with `lazy: async () => ({ Component })`.
  - `src/games/slot-machine/math.ts`: `createRng(seed)` (Mulberry32), `createRandomSeed()`; prior art for pure seeded math.
  - `src/games/slot-machine/SlotMachine.tsx`: prior art for `useWallet` selectors, `matchMedia('(prefers-reduced-motion: reduce)')`, injectable `createSpinRng` prop, and settle-on-unmount (`pendingPayoutRef` credited in effect cleanup).
  - `src/router.tsx`: builds `games/<slug>` lazy routes from `GAMES` with `HydrateFallback: GameLoadingFallback`. No change needed.
  - `src/views/Lobby.tsx`: renders a card per `GAMES` entry. No change needed.
  - `src/wallet/walletStore.ts`: `useWallet` with `balance` (integer), `withdraw(amount): 'ok'|'invalid'|'insufficient'`, `credit(amount): 'ok'|'invalid'` (amount must be an integer ≥ 1).
  - `src/lib/formatBalance.ts`: `formatBalance(amount, currency)`.
  - `src/index.css`: design tokens (`--bg`, `--surface`, `--border`, `--accent`, `--text`, `--text-muted`, `--danger`), `.slot__*` styles, `.visually-hidden`, reduced-motion rules.
  - Tests: `src/router.test.tsx` (Lobby cards, lazy routes), `src/games/slot-machine/math.test.ts`, `SlotMachine.test.tsx`.
- **Decisions already made:** ADR `docs/adr/0001-v1-frontend-stack.md` (plain global CSS, React Router v8 data mode, Zustand Wallet, Vitest, no backend). `GLOSSARY.md`: Lobby, Game, Wallet, Balance, Spin (slot only), Bet, Payline; plus Round, Betting phase, Segment, Top Multiplier added by this Delivery. Games change the Balance only through the Wallet.
- **Stack packages:** Web Frontend core: `frontend-design`, `web-quality-skills:accessibility`. Also `mattpocock-skills:domain-modeling`.

## Implementation Decisions

### Files

- `src/games/lucky-wheel/index.ts`: `luckyWheelGame: GameDefinition` with `slug: 'lucky-wheel'`, `name: 'Lucky Wheel Show'`, `description: 'Money wheel · 54 segments · Top Multiplier'`, lazy import of `LuckyWheel.tsx`.
- `src/games/registry.ts`: `GAMES = [slotMachineGame, luckyWheelGame]`.
- `src/games/lucky-wheel/math.ts`: layout, draws, payouts (pure).
- `src/games/lucky-wheel/roundMachine.ts`: Round timeline (no React, no DOM).
- `src/games/lucky-wheel/wheelGeometry.ts`: rotation math for the wheel (pure).
- `src/games/lucky-wheel/bets.ts`: pure Bet-board helpers (place, undo, clear, repeat, total).
- `src/games/lucky-wheel/LuckyWheel.tsx`: the Game component; may split presentational parts (`Wheel.tsx`, `TopMultiplierReel.tsx`, `BetBoard.tsx`, `HistoryStrip.tsx`) if it passes ~300 lines.
- `src/index.css`: `.wheel__*` styles.

### Math (`math.ts`)

- `SEGMENT_TYPES = ['1', '2', '5', '10', 'bonus'] as const`; `type SegmentType`. `NUMBER_TYPES = ['1', '2', '5', '10'] as const`; `type NumberType`.
- `PAYOUT_ODDS: Record<NumberType, number> = { '1': 1, '2': 2, '5': 5, '10': 10 }` (k:1).
- `SEGMENT_COUNTS = { '1': 21, '2': 13, '5': 7, '10': 4, bonus: 9 }` (sum 54).
- `WHEEL_SEGMENTS: readonly SegmentType[]` of length 54, a fixed hand-written order (not random) that spreads types: no two adjacent Segments (including index 53 next to 0) both `'10'`, both `'5'` or both `'bonus'`.
- `CHIP_VALUES = [1, 5, 10, 25, 50] as const`, `DEFAULT_CHIP = 5`.
- `TOP_MULTIPLIER_TYPE_WEIGHTS = { '1': 135, '2': 140, '5': 80, '10': 55, bonus: 590 }` (sum 1000).
- `TOP_MULTIPLIER_VALUES = [{value: 2, weight: 50}, {3, 25}, {5, 13}, {10, 7}, {20, 4}, {50, 1}]` (sum 100, mean 4.4).
- `createRng`, `createRandomSeed`: re-export from `../slot-machine/math.ts` is NOT allowed (Games stay self-contained); copy the 10-line Mulberry32 into `math.ts`.
- `pickWinningIndex(rng): number` → `Math.floor(rng() * 54)`, clamped to `0..53`.
- `drawTopMultiplier(rng): { type: SegmentType; multiplier: number }`: weighted pick of type, then weighted pick of value. Clamp `rng()` outside `[0, 1)` like `pickSymbol`.
- `drawRound(rng): RoundOutcome` where `RoundOutcome = { topMultiplier: { type, multiplier }, winningIndex, winningType }`. Draw order is fixed: Top Multiplier first, then winning index, so a seed reproduces a Round.
- `type Bets = Partial<Record<NumberType, number>>` (positive integers).
- `settleBets(bets, outcome): { totalStake, totalReturn, winningStake, appliedMultiplier }`:
  - Winning number type `t` with stake `s`: return `s * (PAYOUT_ODDS[t] * m + 1)` where `m = outcome.topMultiplier.multiplier` if `outcome.topMultiplier.type === t`, else `1`.
  - Losing types return 0. A Top Multiplier on a type that did not win has no effect.
  - Bonus winning Segment: every number Bet loses (`totalReturn = 0`); base game shows "Bonus round coming soon".
  - Results are integers because stakes and multipliers are integers.

### Round machine (`roundMachine.ts`)

- `ROUND_PHASES = ['betting', 'closed', 'topMultiplier', 'spinning', 'result'] as const`.
- `DEFAULT_DURATIONS_MS = { betting: 15000, closed: 1500, topMultiplier: 3000, spinning: 6000, result: 4000 }`; reduced motion uses `topMultiplier: 600, spinning: 600`.
- `createRoundMachine({ durations, onEnter }): { start(): void; stop(): void; getState(): { phase, phaseEndsAt, roundNumber } }`.
  - `start()` enters `betting` (round 1). Each phase schedules one `setTimeout` for its duration, then enters the next; after `result` it enters `betting` with `roundNumber + 1`.
  - `onEnter(phase, state)` is called synchronously on every entry. The component does Wallet and drawing work in it, keeping the machine free of Wallet logic.
  - `stop()` clears the pending timer; no further `onEnter` calls. Idempotent.
  - `phaseEndsAt = Date.now() + duration` for the countdown (fake timers mock `Date.now`).

### Wallet and Round flow (component)

- Lifecycle: one `useEffect` with an empty dependency list creates the machine and calls `start()`; its cleanup calls `stop()` and settles (see Unmount). Under `StrictMode` (`src/main.tsx`) the dev mount, cleanup, mount cycle therefore stops the first timeline before the second starts, so only one runs. `onEnter` is created inside that effect, so it must read everything that changes between renders through refs: `placementsRef` (current board), `lastBetsRef`, `pendingReturnRef`, `outcomeRef`, and the latest `createRoundRng` prop. React state is set from `onEnter` only to render; it is never read back inside it.
- `createRoundRng: () => () => number` (prop, default `() => createRng(createRandomSeed())`) is called once per Round, at `closed`, like `createSpinRng` once per Spin. `durationsMs` is read once when the machine is created.
- On `closed`: compute `total = sum(placementsRef.current)`. If `total > 0` call `withdraw(total)`; on `'ok'` store `acceptedBets`, call `drawRound(createRoundRng())`, store `pendingReturn = settleBets(...).totalReturn` in a ref, and remember these Bets as `lastBets` for "repeat". On anything else (or `total === 0`) it is a spectator Round: clear board, still `drawRound(createRoundRng())` so the wheel spins.
- On `topMultiplier`: show the reel landing on `outcome.topMultiplier`.
- On `spinning`: set wheel target rotation (below).
- On `result`: `credit(pendingReturn)` if > 0, then zero the ref; push `{ type, multiplier? }` to history (`multiplier` only when the winning type is a number type and equals the Top Multiplier type; a bonus result never shows `×m` in the base game because a bonus Top Multiplier has no effect yet), keep last 20; announce in a polite live region. The message starts with the result ("Wheel stopped on 5 ×10." / "Wheel stopped on Bonus. Bonus round coming soon.") and ends with one of: "You won <totalReturn>." whenever `totalReturn > 0` (gross return credited, even when it is less than or equal to the total stake), "You lost <totalStake>." when Bets were accepted and `totalReturn === 0`, or "No bets this round." for a spectator Round. Clear the board.
- On `betting`: board is empty and interactive again.
- Unmount: `stop()` the machine; if `pendingReturn > 0` credit it (settle on leave). Bets not yet withdrawn are dropped. No persistence of Round state.

### Bet board (`bets.ts` + UI)

- State: `placements: readonly { type: NumberType; amount: number }[]` (undo stack); `bets` derived by summing.
- `placeChip(placements, type, chip, balance)`: rejects (returns unchanged) when `total + chip > balance`.
- `undo` pops last placement; `clear` empties; `repeat(lastBets, balance)` replaces the board with `lastBets` as one placement per type, only when `sum(lastBets) <= balance`; otherwise it is disabled.
- Chip selector is a radio group (`CHIP_VALUES`); bet spots are 4 `<button>`s, each labelled e.g. "Bet on 5, pays 5 to 1, current bet 15,00 zł". Spots, chips, Undo, Clear, Repeat are disabled outside `betting`. Bonus is not bettable in the base game and has no spot.
- Countdown: visible seconds remaining (`Math.ceil`), updated by a 250 ms interval while in `betting`; status text "Betting closed" afterwards. Live region announces only "Betting open" and "Betting closed", not every second.
- When `balance < smallest chip` during betting, show the hint "Not enough balance to bet. Add money in Settings." with the same `openSettings` outlet context the Slot Machine uses.

### Wheel geometry and animation

- `wheelGeometry.ts`: `SEGMENT_ANGLE = 360 / 54`. Segment `i` center sits at `i * SEGMENT_ANGLE` measured clockwise from the pointer (12 o'clock) at rotation 0.
- `segmentAtRotation(rotationDeg): number`: index under the pointer for a clockwise wheel rotation: `mod(round(-rotationDeg / SEGMENT_ANGLE), 54)`.
- `computeTargetRotation(currentDeg, winningIndex, extraTurns = 5): number`: smallest value `> currentDeg + extraTurns * 360` with `mod(target, 360) === mod(-winningIndex * SEGMENT_ANGLE, 360)`. Always increases, so the wheel never spins backwards. Invariant: `segmentAtRotation(computeTargetRotation(c, i)) === i` for all `i`.
- Wheel is an inline SVG (54 wedge paths, label per Segment, `aria-hidden="true"`) inside a group with `style.transform = rotate(<deg>deg)` and `transition: transform <spinning>ms cubic-bezier(0.15, 0.85, 0.25, 1)` (ease-out, quick start and long deceleration). Fixed pointer at top. Winning wedge gets `data-winning="true"` and a highlight at `result`.
- Reduced motion (`matchMedia('(prefers-reduced-motion: reduce)').matches` at mount, same helper style as Slot Machine): no transition; rotation jumps to target at `spinning` entry, winning Segment highlighted immediately; Top Multiplier reel also jumps. The result text, Balance credit and history update still happen at `result` entry, 600 ms later (the reduced `spinning` duration); this gap is intended and satisfies the issue's "instant result plus highlight" because nothing moves during it.
- Top Multiplier reel: a single-window vertical strip of labels ("1 ×3", "Bonus ×10", …) ending on the drawn one, CSS `translateY` transition over the `topMultiplier` duration; result also shown as text ("Top Multiplier: 5 ×10") and announced.
- History strip: `<ol aria-label="Last results">`, newest first, max 20 items, each showing the segment type and `×m` when a Top Multiplier applied (same rule as above: never on bonus in the base game).

### Edge cases

- Balance changes during betting (Settings deposit/reset): `withdraw` at close is the source of truth; on `'insufficient'` the Round becomes a spectator Round and the status says "Bet not accepted: not enough balance."
- Tab hidden: timers keep running (browser throttling may stretch them). Accepted; no visibility handling.
- `credit` caps at `MAX_BALANCE` (existing Wallet behaviour).

## Testing Decisions

- **Validation platforms:** web
- **Unit / Integration Tests:** `npm test`, `npm run format:check`, `npm run lint`, `npm run build`. Seams: pure module functions (prior art `src/games/slot-machine/math.test.ts`), the round machine with `vi.useFakeTimers()` (new seam, no DOM; prior art for fake timers in `SlotMachine.test.tsx`), the component through React Testing Library with an injected `createRoundRng` and `durationsMs` props (prior art `SlotMachine.test.tsx` `createSpinRng`), and the router (prior art `src/router.test.tsx`).
  - `src/games/lucky-wheel/math.test.ts` (new):
    - `WHEEL_SEGMENTS` has length 54 and counts `21/13/7/4/9`; no adjacent (circular) pair of `'10'`, `'5'` or `'bonus'`.
    - `createRng` same seed → same sequence; `drawRound(createRng(seed))` is reproducible.
    - `drawTopMultiplier` boundary values (`rng` returning `0`, `0.999999`, `-0.1`, `1`) and weight thresholds map to the expected type and value.
    - `settleBets`: win on `'2'` stake 10 → return 30; win on `'5'` with Top Multiplier `'5' ×10` stake 5 → 255; Top Multiplier on a losing type (`'10' ×50`, winner `'1'`, stakes `{1: 10, 10: 10}`) → return 20, no effect; bonus winner → return 0; empty Bets → 0.
    - Monte Carlo RTP: seeded `createRng(20261220)`, 1,000,000 Rounds, stake 1 on each number type every Round; aggregate RTP (total returned / total staked over all four number types) within `[0.94, 0.97]`. Per-type band `[0.94, 0.97]` is asserted on the exact analytic RTP computed in the test from the constants (expected `'1'` 0.9563, `'2'` 0.9514, `'5'` 0.9541, `'10'` 0.9533), not on per-type Monte Carlo values, because the `'10'` estimate has a standard error near 0.0056 at 1,000,000 Rounds. The implementer may change the seed if the aggregate lands outside the band, but must not widen the band.
  - `src/games/lucky-wheel/wheelGeometry.test.ts` (new): for every index `0..53` and several start rotations (0, 123.4, 3600), `segmentAtRotation(computeTargetRotation(c, i)) === i` and the target exceeds `c + 5 * 360`.
  - `src/games/lucky-wheel/bets.test.ts` (new): place/undo/clear; chip rejected when it would exceed balance; repeat restores last Bets and is rejected when unaffordable.
  - `src/games/lucky-wheel/roundMachine.test.ts` (new, fake timers, no DOM): phase order and exact timings over two full Rounds; `roundNumber` increments; `phaseEndsAt` matches `Date.now() + duration`; `stop()` prevents further `onEnter` calls.
  - `src/games/lucky-wheel/LuckyWheel.test.tsx` (new, fake timers, short `durationsMs`, seeded `createRoundRng`):
    - Placing chips does not change the Balance until betting closes; at close Balance drops by the total exactly once.
    - Stale-closure guard: place chips, force a re-render (for example `rerender` with the same props, or select another chip), then advance to `closed`; `withdraw` happens with the board total (Balance drops by it) and the Round is not a spectator Round.
    - Partial win on a multi-type Bet: stakes `{ '1': 10, '2': 10 }` with a `createRoundRng` whose Round lands on `'1'` without a Top Multiplier on `'1'`; Balance drops by 20 at close, is credited 20 at `result`, and the live region says "You won 20,00 zł.".
    - Bonus result with a bonus Top Multiplier shows "Bonus" in the history without `×m`.
    - With a seed known to win (`createRoundRng` returns `createRng(seed)`, called once per Round), the Balance is credited the `settleBets` return at `result`, the winning wedge has `data-winning="true"`, its index equals `drawRound(seed).winningIndex`, and the wheel group's final rotation satisfies `segmentAtRotation`.
    - Undo, Clear, Repeat work; controls are disabled outside `betting`.
    - Spectator Round (no Bets) runs through all phases without touching the Balance.
    - Reduced motion (`matchMedia` mocked to match): no transition style on the wheel group; winning wedge highlighted at `spinning` entry; Balance credit and result text appear at `result` entry.
    - Unmount during `spinning` with a winning Bet credits the pending return once; unmount during `betting` leaves the Balance unchanged.
    - History keeps at most 20 entries, newest first.
  - `src/router.test.tsx` (update): Lobby shows a "Lucky Wheel Show" card linking to `/games/lucky-wheel`; direct navigation lazy-loads the Game inside `AppShell`.
- **Local Deployment Check:** `npm ci && npm run build && npm run preview`; `http://localhost:4173/games/lucky-wheel` returns 200 and renders the Game inside `AppShell`; `http://localhost:4173/` shows both Game cards.
- **Web / HTTP Gateway Verification (`playwright-cli`):** against `http://localhost:4173` with cleared `localStorage`:
  1. Lobby shows the "Lucky Wheel Show" card; clicking it opens `/games/lucky-wheel` (lazy chunk loads, no console errors).
  2. During the Betting phase: pick chip 10, click "5" twice and "1" once; Balance unchanged and countdown visible. Click Undo once; assert the "1" spot is back to 0 and the "5" spot shows 20. Then let betting close; TopBar Balance drops by the board total.
  3. Watch Top Multiplier text appear, wheel spin and stop; at result the highlighted wedge under the pointer matches the announced result; Balance equals before − stake + announced win. Screenshots at 1280px and 375px mid-spin and at result; no horizontal overflow at 320px.
  4. Next Round: Repeat restores last Bets; Clear empties the board.
  5. Spectator Round: place nothing; Round completes and Balance is unchanged; history strip gains an entry.
  6. Navigate to Lobby during the spin after placing a Bet; Balance equals before − stake + that Round's return (settled on leave), never just before − stake when the Round was a win. Verify with a seeded `crypto.getRandomValues` init script if needed.
  7. Emulate `prefers-reduced-motion: reduce`: wheel jumps to the result with highlight, no long rotation.
  8. Keyboard: Tab reaches chips, bet spots, Undo/Clear/Repeat with visible focus; Enter/Space places a chip.
- **Mobile App Flow Verification (`maestro`):** n/a (not selected)
- **Hyper-V Lab Verification (`hyperv-lab`):** n/a (not selected)
- **Manual Verification:** Watch several Rounds: deceleration feels natural with no jump at the end; pointer always rests inside the winning wedge (not on a border); colours of segment types are distinguishable and labels readable (3:1 graphics contrast).

## Out of Scope

- Bonus rounds and betting on bonus segment types (follow-up ticket). Bonus Segments exist on the wheel and in the Top Multiplier draw only.
- Persisting Round state, history or last Bets across reloads or route changes.
- Sound, a host video or avatar, multiplayer or simulated other players.
- Changes to the Slot Machine, Wallet, Settings or router code beyond the registry entry.
- Pausing Rounds when the tab is hidden.

## Further Notes

- Glossary: Round -> one play cycle of Lucky Wheel Show (Betting phase, Top Multiplier draw, wheel spin, result); a Round with no Bets is a spectator Round; not called a Spin.
- Glossary: Betting phase -> timed opening part of a Round where Bets are placed, undone and cleared; Bets are taken from the Balance when it ends.
- Glossary: Segment -> one slice of the wheel showing a segment type (1, 2, 5, 10 or bonus); players bet on segment types.
- Glossary: Top Multiplier -> multiplier drawn for one segment type before the spin; applies only if the wheel stops on that type.
- Glossary: Bet -> sharpened from slot-only to "amount staked on an outcome", covering Spin Bets and segment-type Bets taken when betting closes.
- No ADR: settle-on-leave follows the existing Slot Machine unmount rule and is cheap to reverse; the segment tables are tuning, not architecture.
- Decided: refund or settle on leave? -> Settle on leave: the outcome is drawn when betting closes, so on unmount the pending return is credited immediately; un-withdrawn Bets from an open Betting phase are dropped (matches `SlotMachine.tsx` unmount crediting; no Bet is ever taken without settling).
- Decided: Segment counts -> 1×21, 2×13, 5×7, 10×4, bonus×9 (=54) (classic money-wheel spread; leaves 9 bonus Segments for the follow-up).
- Decided: Top Multiplier tables -> type weights 1:135, 2:140, 5:80, 10:55, bonus:590 per 1000; values ×2/3/5/10/20/50 with weights 50/25/13/7/4/1 (mean 4.4) (gives exact RTP 95.1–95.6% per number type, centred in the 94–97% band; bonus picks keep the reel honest for the follow-up and have no effect now).
- Decided: Top Multiplier applies to the odds -> win = stake × (k × m + 1) (stake returned unmultiplied; standard for money-wheel games).
- Decided: Top Multiplier can pick bonus -> yes, with no effect in the base game (follow-up gives it meaning; the draw stays stable across tickets).
- Decided: Bets on bonus in base game -> not offered (no defined payout until the follow-up; a bonus result makes all number Bets lose, already counted in RTP).
- Decided: Phase durations -> betting 15 s (issue), closed 1.5 s, topMultiplier 3 s, spinning 6 s, result 4 s; reduced motion shortens topMultiplier and spinning to 0.6 s (keeps cadence readable while giving the "instant result plus highlight" the issue asks for).
- Decided: Wheel layout is fixed, not seeded -> a hand-ordered constant with no adjacent duplicate 5/10/bonus; only the draws are seeded (a real wheel's layout does not change; tests stay simple).
- Decided: Mulberry32 copied into `lucky-wheel/math.ts` instead of importing from `slot-machine` (Games are self-contained per GLOSSARY "Game"; 10 lines).
- Decided: Chip affordability -> a chip that would push the board total above the Balance is rejected; Repeat is disabled when unaffordable; `withdraw` at close stays the final check.
- Decided: History and last Bets live in component state only -> lost on leave (issue does not ask for persistence).
- Decided: Monte Carlo test size -> 1,000,000 seeded Rounds, band asserted on the aggregate only; per-type band asserted on the analytic RTP (the ×50 tail gives segment `'10'` a standard error near 0.0056, so a per-type Monte Carlo band could fail for some seeds; the seed may be changed, the band may not).
- Decided: Result message for partial wins -> "You won <totalReturn>" (gross) whenever `totalReturn > 0`, "You lost <totalStake>" only when nothing is returned (matches the Playwright check that Balance = before − stake + announced win).
- Decided: `×m` on a bonus result -> not shown in the base game (bonus Top Multiplier has no effect yet; the follow-up decides how it shows).
- Decided: Machine lifecycle -> created and started in a mount effect, cleanup stops it and settles; `onEnter` reads the board and Round data through refs (safe under `StrictMode` double mount and avoids a stale first-render board).
- Decided: `createRoundRng` call rate -> once per Round at `closed` (mirrors `createSpinRng` once per Spin; makes `drawRound(seed)` assertions exact per Round).
- Decided: Reduced-motion timing -> highlight and wheel jump at `spinning` entry, result text, credit and history at `result` entry 600 ms later (no motion in between, so the result reads as instant).
- Decided: Test seam for the timeline -> new `roundMachine.ts` with callbacks and fake timers, no DOM (issue requirement); component tests inject `createRoundRng` and `durationsMs` like `SlotMachine`'s `createSpinRng`.
- Unprobed: none -> the change uses no external service.
