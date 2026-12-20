# Rocket Crash

Issue: #20

## Problem Statement

LeJuhas has slots, Mines, Lucky Wheel Show, and Blackjack, but no instant multiplier "crash" Game. Players need a fast Round-based Game where a Multiplier rises from 1.00× until a predetermined Crash point, with optional Auto cash-out and a recent Crash point history.

## Solution

Add a new self-contained Game module at `src/games/rocket-crash/`, registered lazily in `src/games/registry.ts` at `/games/rocket-crash`:

- Pure math and settlement in `math.ts`: crash-point draw (`max(1, 0.97 / (1 - u))` capped at `1000`), exponential growth curve `multiplierAt(elapsedMs)` with exact inverse `timeForMultiplier(m)`, strict `m < crashPoint` settlement (`Math.floor(bet * m)`), time-based `resolveAutoCashOut`, `settleOnLeave`, input parsing, and history tier classification.
- A lightweight inline SVG curve chart (`CrashChart.tsx`) showing the rising trajectory, cash-out marker, and crash state with no extra charting dependency.
- The Game view (`RocketCrash.tsx`) driven by elapsed wall-clock time (`now() - startTime`) with both `requestAnimationFrame` for visual updates and `setTimeout` for auto cash-out / crash completion so tab throttling never skips or overshoots an Auto cash-out target.
- Unmount cleanup that settles any unfinished Round (applying Auto cash-out when it strictly beats the Crash point, otherwise losing the Bet), clearly explained in the Game's Help section.
- Last 20 Crash points displayed in a colour-and-text-coded history strip.

## User Stories

1. **As a player**, I want to open Rocket Crash from the Lobby or directly at `/games/rocket-crash` so that I can play immediately without loading it upfront on other pages.
2. **As a player**, I want to set my Bet and an optional Auto cash-out target before a Round starts so that I can manage my risk automatically.
3. **As a player**, I want to watch a large live Multiplier and rising curve chart during a Round and press Cash out before the rocket crashes so that I can lock in `floor(Bet × Multiplier)` while watching the rest of the Round play out to its Crash point.
4. **As a player**, I want my Auto cash-out to execute at the exact target Multiplier even if my browser tab is throttled or in the background so that I never lose or get a different Multiplier because of frame drops.
5. **As a player**, I want to see the last 20 Crash points coloured by size (with exact numeric labels) so that I can review recent Round outcomes.
6. **As a player**, I want to understand what happens if I leave the Game mid-Round (Auto cash-out still applies if it beats the Crash point, otherwise the Bet is lost) so that there are no surprises to my Balance.

## Repo facts

- **Build / test / lint / format:** `npm run build` (`tsc -b && vite build`), `npm test` (`vitest run`), `npm run lint` (`eslint .`), `npm run format:check` (`prettier --check .`), `npm run format` (`prettier --write .`).
- **Start / redeploy / health check:** `npm run dev` (`http://localhost:5173/`); production preview via `npm run preview` (`http://localhost:4173/`). No backend; Node `>= 24` (`.nvmrc`).
- **Relevant files and interfaces:**
  - `src/games/registry.ts` — `GameDefinition` (`slug`, `name`, `description`, `lazy`) and `GAMES` array.
  - `src/router.tsx` — maps `GAMES` to lazy routes at `games/${game.slug}` inside `AppShell`.
  - `src/router.test.tsx` — checks Lobby links and lazy route loading for every registered Game.
  - `src/wallet/walletStore.ts` — `useWallet` Zustand store with `balance` (integer), `currency`, `withdraw(amount)`, `credit(amount)`. Rejects non-integer amounts.
  - `src/lib/rng.ts` — `createRng(seed)` (Mulberry32) and `createRandomSeed()`.
  - `src/lib/formatBalance.ts` — `formatBalance(amount, currency)`.
  - `src/views/Lobby.tsx` — renders cards from `GAMES`.
  - `src/index.css` — plain global CSS with custom properties (`--bg`, `--surface`, `--border`, `--accent`, `--text`, `--text-muted`, `--danger`).
  - `src/games/mines/Mines.tsx`, `src/games/mines/Mines.test.tsx`, `src/games/mines/index.ts` — prior art for non-slot Game layout, props-based RNG test seam, and `index.ts` registration.
- **Decisions already made:**
  - ADR 0001 (`docs/adr/0001-v1-frontend-stack.md`): frontend-only Vite + React 19 + TypeScript + React Router v8 + Zustand + plain CSS + Vitest + RTL. No CSS framework, no backend, no extra UI/chart libs.
  - `GLOSSARY.md` terms: `Lobby`, `Game`, `Wallet`, `Balance`, `Bet`, `Round`, `Multiplier`, `Cash out`, `Crash point`, `Auto cash-out`.
  - CI (`.github/workflows/ci.yml`) runs `format:check`, `lint`, `test`, `build`.
- **Stack packages:** Web Frontend — `frontend-design`, `accessibility`.

## Implementation Decisions

### Module structure (`src/games/rocket-crash/`)

1. **`src/games/rocket-crash/index.ts`**
   - Export `rocketCrashGame: GameDefinition`:
     - `slug: 'rocket-crash'`
     - `name: 'Rocket Crash'`
     - `description: 'Rising multiplier · cash out before the crash'`
     - `lazy: async () => ({ Component: (await import('./RocketCrash.tsx')).RocketCrash })`
   - Register in `src/games/registry.ts`.

2. **`src/games/rocket-crash/math.ts`** (pure, zero React/DOM dependencies)
   - Constants:
     - `RTP = 0.97`
     - `MIN_CRASH = 1`
     - `MAX_CRASH = 1000`
     - `GROWTH_RATE = 0.00012` (ms⁻¹; `2.00×` at ~5.78 s, `5.00×` at ~13.4 s, `10.00×` at ~19.2 s, `1000×` at ~57.6 s)
     - `MIN_AUTO_CASH_OUT = 1.01`
     - `MAX_AUTO_CASH_OUT = 999.99`
     - `HISTORY_LIMIT = 20`
     - `BET_PRESETS = [1, 5, 10, 25, 50] as const`
     - `DEFAULT_BET = 10`
   - `drawCrashPoint(rng: () => number): number`
     - Draws `u = rng()` in `[0, 1)`.
     - If `u >= 1`, returns `MAX_CRASH` (defensive guard against division by zero).
     - Computes `raw = RTP / (1 - u)` and returns `Math.min(MAX_CRASH, Math.max(MIN_CRASH, raw))`.
     - Kept **unrounded** so `P(crash > T) = 0.97 / T` holds exactly for all `T` in `(1, 1000)`. Any `u <= 0.03` produces an instant crash at `1.00`.
   - `multiplierAt(elapsedMs: number): number`
     - `elapsedMs <= 0 ? 1 : Math.exp(GROWTH_RATE * elapsedMs)`.
   - `timeForMultiplier(multiplier: number): number`
     - `multiplier <= 1 ? 0 : Math.log(multiplier) / GROWTH_RATE`.
   - `payout(bet: number, multiplier: number): number`
     - `Math.floor(bet * multiplier)` (matches `GLOSSARY.md`: Multiplier is not rounded; payout is floored to a whole integer for `Wallet`).
   - `settle(bet: number, cashOutMultiplier: number | null, crashPoint: number): SettleResult`
     - `SettleResult = { readonly won: boolean; readonly payout: number; readonly multiplier: number | null }`.
     - Wins **only** when `cashOutMultiplier !== null && cashOutMultiplier < crashPoint`.
     - A tie (`cashOutMultiplier === crashPoint`) or `null` loses (`{ won: false, payout: 0, multiplier: null }`).
     - On win: `{ won: true, payout: payout(bet, cashOutMultiplier), multiplier: cashOutMultiplier }`.
   - `resolveAutoCashOut(autoCashOut: number | null, crashPoint: number, elapsedMs: number): number | null`
     - Returns `autoCashOut` if `autoCashOut !== null && autoCashOut < crashPoint && elapsedMs >= timeForMultiplier(autoCashOut)`; otherwise `null`.
     - Guarantees Auto cash-out fires at its **exact** target Multiplier even if `elapsedMs` jumps far past `timeForMultiplier(autoCashOut)` due to tab throttling.
   - `settleOnLeave(bet: number, cashedOutMultiplier: number | null, autoCashOut: number | null, crashPoint: number): SettleResult`
     - If `cashedOutMultiplier !== null`, returns `settle(bet, cashedOutMultiplier, crashPoint)`.
     - Else if `autoCashOut !== null && autoCashOut < crashPoint`, returns `settle(bet, autoCashOut, crashPoint)`.
     - Else returns `{ won: false, payout: 0, multiplier: null }`.
   - `parseAutoCashOut(raw: string): { ok: true; value: number | null } | { ok: false; error: string }`
     - Empty/whitespace string → `{ ok: true, value: null }` (optional, disabled).
     - Normalizes `,` to `.` (default locale is `PLN` / `pl-PL`, where mobile `inputMode="decimal"` keyboards often emit `,`).
     - Accepts decimal with up to 2 fraction digits in `[1.01, 999.99]`; returns descriptive error string otherwise.
   - `classifyCrash(crashPoint: number): 'low' | 'mid' | 'high'`
     - `< 2` → `'low'`, `< 10` → `'mid'`, `>= 10` → `'high'`.

3. **`src/games/rocket-crash/CrashChart.tsx`**
   - Pure inline SVG curve chart plotting `(t, multiplierAt(t))` from `0` up to `displayElapsedMs`.
   - Dynamic axis bounds so the curve fills the stage cleanly from `1.00×` up to `1000×` (minimum Y ceiling `2.00×`, minimum X span `6000 ms`).
   - Renders grid lines, axis labels, filled area under curve, curve stroke, rocket head marker, optional horizontal dashed Auto cash-out target line (when enabled), and a cash-out pin marker when the player cashed out before the crash.
   - Uses `role="img"` with an `aria-label` summarizing the **discrete** Round state only (e.g. idle, flying, cashed out at `X.XX×`, crashed at `X.XX×`) — not recomputed on every animation frame. When `idle`, displays empty grid/axes with a starting marker at `(0, 1.00×)`. No charting library.

4. **`src/games/rocket-crash/RocketCrash.tsx`**
   - Props (test seams matching `Mines.tsx`):
     ```ts
     export interface RocketCrashProps {
       createRoundRng?: () => () => number;
       now?: () => number;
       onOpenSettings?: () => void;
     }
     ```
     Defaults: `() => createRng(createRandomSeed())`, `() => performance.now()`, and `useOutletContext<AppShellContext | null>()?.openSettings` for `onOpenSettings`.
   - Round lifecycle & timing:
     - Active Round record stored in both state (for rendering) and a ref (for synchronous settlement inside event handlers, timers, and unmount cleanup): `{ bet, autoCashOut, crashPoint, startTime, cashedOutAt: number | null, settled: boolean }`.
     - **Insufficient balance**: when not running and `balance < bet`, disables `Start round` and renders the hint `"Not enough balance for this bet."` with an `Add money` button (`aria-haspopup="dialog"`) that calls `openSettings?.()` (matching `src/games/mines/Mines.tsx`).
     - **Start Round**: disabled if a Round is running, `balance < bet`, or Auto cash-out input is invalid. Calls `withdraw(bet)`; only proceeds on `'ok'`. Draws `crashPoint = drawCrashPoint(createRoundRng())`. If `crashPoint <= 1` (instant crash), immediately ends the Round as `'crashed'` at `1.00×`, records `1.00` in history, announces instant crash, and does not schedule timers.
     - **Running Round**: uses `requestAnimationFrame` to update displayed elapsed time / Multiplier smoothly, **and** schedules `setTimeout` timers using `Math.ceil(targetTimeMs)` for `timeForMultiplier(autoCashOut)` (when `autoCashOut !== null && autoCashOut < crashPoint`) and `timeForMultiplier(crashPoint)`. Both callbacks evaluate strictly from `elapsedMs = now() - startTime`; if a timer callback wakes up early (`elapsedMs < targetTimeMs`), it reschedules for `Math.ceil(targetTimeMs - elapsedMs)` so fractional millisecond truncation never skips Auto cash-out or lets it fall through to the crash timer.
     - **Auto cash-out**: fires via `resolveAutoCashOut` before checking crash or manual cash-out; sets `cashedOutAt = autoCashOut`, `settled = true`, calls `credit(result.payout)` once, announces `"Auto cashed out at X.XX× for <amount>."`, and **keeps the Round running visually** until `crashPoint`.
     - **Manual Cash out**: checks `elapsedMs = now() - startTime`. First runs `resolveAutoCashOut` (so a throttled late click still honors an earlier Auto cash-out). Next checks `elapsedMs >= crashTimeMs` (already crashed → finalize crash with no payout). Otherwise settles with `multiplierAt(elapsedMs)`, marks `cashedOutAt` and `settled = true`, calls `credit(result.payout)` once, announces `"Cashed out at X.XX× for <amount>."`, and keeps the Round running visually until `crashPoint`.
     - **Crash completion**: cancels timers/rAF; if not yet settled, marks `settled = true` (Bet lost) and announces `"Crashed at X.XX×."`. Appends `crashPoint` to the front of the history list (capped at `HISTORY_LIMIT = 20`). Transitions phase to `'crashed'` so the player can immediately start another Round.
     - **Leaving the route mid-Round (unmount cleanup)**: cancels timers/rAF. If active Round ref exists and `!round.settled`, calls `settleOnLeave(round.bet, round.cashedOutAt, round.autoCashOut, round.crashPoint)`, marks `settled = true`, and credits `result.payout` if `> 0`. Never double-credits if already settled.
   - **UI layout & visual design** (grounded in the repo's dark emerald/gold palette from `src/index.css`):
     - Stage-first layout: compact header row (`<h1>Rocket Crash</h1>` + `Back to Lobby` link), the **Crash point history strip** (last 20 chips, newest first, exact `X.XX×` text + tier class `low` / `mid` / `high` so colour is never the sole indicator; shows quiet `"No crashes yet"` text when 0 Rounds have completed), the **flight stage** housing `CrashChart` and the large centered tabular-numeral live Multiplier readout (with clear text badge for `Cashed out` or `Crashed` state), the **control panel** (Bet preset radios matching Mines, optional Auto cash-out text input with `inputMode="decimal"`, primary action button `Start round` / `Cash out`, and insufficient-balance hint with `Add money` button), an `aria-live="polite"` status line (announcing discrete events only — start, cash-out, crash — never per-frame ticks), and a native `<details>` **How to play** help section.
     - **Help text** explicitly states:
       - Multiplier starts at `1.00×` and rises until a random Crash point (can crash instantly at `1.00×`).
       - Cash out strictly before the Crash point to win `floor(Bet × Multiplier)`; a tie loses.
       - Auto cash-out locks in your target Multiplier automatically when the Crash point is strictly higher.
       - **Leaving this page mid-Round settles the Round immediately**: if you set an Auto cash-out strictly below the Crash point, it still pays out; otherwise your Bet is lost.
     - **Accessibility & responsiveness**:
       - All inputs have explicit `<label>` elements and `aria-invalid` / `aria-describedby` error messaging for invalid Auto cash-out.
       - Buttons/controls meet `>= 44×44px` target size, keep visible `:focus-visible` outlines, and remain usable at 320px viewport width.
       - Respects `prefers-reduced-motion: reduce` for CSS transitions/animations.
       - Live Multiplier readout is outside `aria-live` so screen readers are not flooded every frame.
       - Uses plain CSS in `src/index.css` scoped under `.rocket-crash*` classes.

## Testing Decisions

- **Validation platforms:** `web`
- **Unit / Integration Tests**:
  - Command: `npm test` (`vitest run`)
  - Seams:
    1. Pure math seam (`src/games/rocket-crash/math.test.ts`, prior art: `src/games/mines/math.test.ts`):
       - `drawCrashPoint`: `u = 0` → `1` (instant crash), `u = 0.03` → `1`, `u = 0.5` → `1.94`, high `u` caps at `1000`, `u = 1` guard returns `1000`.
       - `multiplierAt` and `timeForMultiplier`: `t <= 0` → `1`, strictly increasing, inverse round-trip accuracy.
       - `settle`: `m < c` pays `Math.floor(bet * m)`; tie `m === c` loses; `m > c` loses; `null` loses.
       - `resolveAutoCashOut`: fires at exact target even when `elapsedMs` jumps past `timeForMultiplier(target)`; returns `null` when `autoCashOut >= crashPoint` or before target time.
       - `settleOnLeave`: preserves manual cash-out, applies Auto cash-out when `< crashPoint`, loses Bet otherwise.
       - `parseAutoCashOut`: empty → `null`, valid bounds `1.01`..`999.99`, normalizes comma decimals (`2,50` → `2.5`), rejects `1.00`, `1000`, non-numeric, >2 decimals.
       - `classifyCrash`: `< 2`, `2..9.99`, `>= 10`.
       - Monte Carlo RTP test using deterministic `createRng` across at least 200,000 Rounds with `bet = 100` for Auto cash-out targets `[1.5, 2.0, 5.0, 10.0]` (exact integer products `150`, `200`, `500`, `1000` so flooring does not distort theoretical RTP), asserting measured `settle` RTP is within `97% ± 0.5%` for each target. (Also verify the unfloored `m * (crash > target)` distribution check covers non-integer products cleanly.)
    2. Component seam (`src/games/rocket-crash/RocketCrash.test.tsx`, prior art: `src/games/mines/Mines.test.tsx`):
       - Uses `vi.useFakeTimers()` with injected `now` and `createRoundRng` props.
       - Start round deducts Bet and locks Bet / Auto cash-out controls.
       - Insufficient balance disables `Start round`, shows `"Not enough balance for this bet."`, and clicking `Add money` invokes `onOpenSettings`.
       - Manual Cash out before crash credits `floor(bet * m)`, updates status, and keeps the Round running until crash before pushing Crash point into history.
       - Instant crash (`u = 0` → `1.00×`) ends immediately with no payout and logs `1.00×`.
       - Auto cash-out fires at its **exact** target Multiplier even when time jumps far past the target (simulated tab throttling), and reschedules cleanly if a timer wakes slightly early (`elapsedMs < targetTimeMs`).
       - Unmounting mid-Round settles: credits Auto cash-out when `< crashPoint`, loses Bet otherwise, never double-credits after manual cash-out.
       - History shows `"No crashes yet"` when empty, keeps at most 20 Crash points, newest first.
       - Help `<details>` documents the leaving-mid-Round rule.
    3. Router seam (`src/router.test.tsx`):
       - Lobby lists `Rocket Crash` linking to `/games/rocket-crash`.
       - Direct navigation to `/games/rocket-crash` lazy-loads `<h1>Rocket Crash</h1>` inside `AppShell`.
- **Local Deployment Check**: `npm run build`, `npm run lint`, `npm run format:check`, and `npm run preview` (or `npm run dev`) serving `/` and `/games/rocket-crash` with zero console errors.
- **Web / HTTP Gateway Verification (`playwright-cli`)**:
  - Open `/` and verify `Rocket Crash` card appears in the Lobby; click it to reach `/games/rocket-crash`.
  - Verify live Multiplier, SVG curve chart, Bet controls, optional Auto cash-out input, history strip, and `<details>` help explaining the leaving-mid-Round rule.
  - Play a Round: start, verify Balance drops by Bet, click Cash out (or trigger Auto cash-out) and verify payout / crash history update.
  - Navigate back to `/` mid-Round and verify no console errors and Balance reflects settlement.
  - Check mobile viewport (375×812) has no horizontal overflow and keyboard focus is visible.
- **Mobile App Flow Verification (`maestro`)**: `n/a (not selected)`
- **Hyper-V Lab Verification (`hyperv-lab`)**: `n/a (not selected)`
- **Manual Verification**: Inspect visual polish of the SVG curve chart, live Multiplier readability, colour contrast of `low` / `mid` / `high` history chips, and reduced-motion behavior.

## Out of Scope

- Multiplayer shared rounds, chat, or fake player bet lists.
- Persisting unfinished Rocket Crash Rounds across hard page reloads (leaving the route mid-Round settles immediately per issue #20).
- Persisting Crash point history across sessions / `localStorage`.
- Provably fair server seed / client seed / hash verification UI.
- Sound effects or canvas/WebGL/PixiJS animations (inline SVG + CSS per ADR 0001).

## Further Notes

- Decided: Keep `drawCrashPoint` unrounded float (clamped to `[1, 1000]`) and format only for display -> preserves exact `P(crash > T) = 0.97 / T` so the Monte Carlo RTP test hits 97.0% across every Auto cash-out target including `1.50×` and `2.00×`.
- Decided: Cap Auto cash-out input at `999.99` (strictly below `MAX_CRASH = 1000`) -> because a tie at the Crash point loses, a target of `1000.00×` could never win.
- Decided: Use `GROWTH_RATE = 0.00012` ms⁻¹ with `m(t) = exp(k * t)` -> smooth exponential feel (`2×` in ~5.8 s, `10×` in ~19.2 s, `1000×` in ~57.6 s) and exact closed-form inverse `ln(m) / k`.
- Decided: Keep Crash point history in React component state (last 20 entries, newest first) -> matches issue #20 without adding unnecessary `localStorage` persistence.
- Decided: Render the rising curve with inline SVG in `CrashChart.tsx` instead of adding a charting dependency -> matches ADR 0001 (minimal dependencies, easy to test in jsdom).
- Decided: Settle Auto cash-out and Crash completion using both `requestAnimationFrame` and `setTimeout` computed strictly from `now() - startTime` -> satisfies the tab-throttling acceptance criterion without relying on frame counts.
- Decided: Inject `createRoundRng` and `now` as optional props on `RocketCrash` (prior art: `MinesProps.createPickRng` in `src/games/mines/Mines.tsx`) -> enables deterministic fake-timer testing of instant crash, throttling jumps, and unmount settlement at the component seam.
- Decided: Use `payout(bet, m) = Math.floor(bet * m)` without rounding `m` -> matches `GLOSSARY.md` ("The Multiplier is not rounded; the payout is floored to a whole number") and guarantees integer Wallet credits.
- Glossary: Bet -> updated to note that in Rocket Crash the Bet is taken from the Balance when the Round starts.
- Glossary: Round -> updated to define a Rocket Crash Round (runs until Crash point; cashing out locks in the win while the Round continues).
- Glossary: Multiplier -> updated to cover Rocket Crash's elapsed-time Multiplier alongside Mines.
- Glossary: Cash out -> updated to cover Rocket Crash's strict before-the-crash rule alongside Mines.
- Glossary: Crash point -> added definition for Rocket Crash's predetermined ending Multiplier (can be 1.00× instant crash).
- Glossary: Auto cash-out -> added definition for Rocket Crash's optional target Multiplier that cashes out automatically when strictly below the Crash point.
