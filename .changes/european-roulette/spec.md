# European Roulette: single-zero table with animated wheel

Issue: #19

## Problem Statement

LeJuhas has slots, a money wheel (`Lucky Wheel Show`), `Blackjack`, and `Mines`, but lacks a classic single-zero European Roulette table game. Players need an authentic 37-pocket wheel with standard inside and outside bets, full chip controls (select, place by click or keyboard, undo, clear, rebet), a per-Round table limit, an animated wheel and ball that land accurately on the drawn winning Pocket, recent number history, and session hot/cold statistics.

## Solution

Add a self-contained Game module under `src/games/roulette/` registered in `src/games/registry.ts` at `/games/roulette` (lazy-loaded inside `AppShell` and listed in the Lobby):

- **Pure math & data-driven bets (`src/games/roulette/math.ts`)**: Define all 151 European Roulette bet spots as typed data (`id`, `kind`, `label`, `numbers`, `payoutOdds`) covering straight (including `0`), split, street, corner, six line, dozen, column, red/black, even/odd, and 1–18/19–36. Provide one pure `settleBets(bets, winningNumber)` function returning total payout and per-spot results, plus pure `computeHotCold(history)` and `drawPocket(rng)` helpers.
- **Pure wheel geometry (`src/games/roulette/wheelGeometry.ts`)**: Mirror `src/games/lucky-wheel/wheelGeometry.ts` with exact clockwise wheel angles and counter-rotating ball target calculations for the standard 37-pocket European wheel sequence so the visual landing Pocket always matches the math result.
- **Pure board / chip stack helpers (`src/games/roulette/bets.ts`)**: Mirror `src/games/lucky-wheel/bets.ts` with an immutable undo stack of placements, `placeChip`, `undoLast`, `clearBets`, `canRebet`, `rebet`, `toBets`, and `totalPlaced`, enforcing both `Balance` and `TABLE_LIMIT`.
- **UI components (`Roulette.tsx`, `RouletteWheel.tsx`, `BettingTable.tsx`)**: Reuse LeJuhas dark emerald/gold CSS custom properties in `src/index.css`. Render the SVG wheel + orbiting ball, chip selector, Undo/Clear/Rebet/Spin Round controls, horizontally scrollable 3×12 betting grid usable down to 320 px, last-20 history strip with colour plus text/accessible labels, and session hot/cold summary. Every bet spot is a native `<button type="button">` with a unique accessible name (e.g., `"Split 17/20"`). Respect `prefers-reduced-motion: reduce`.

## User Stories

1. **As a player**, I want to open **European Roulette** from the Lobby or navigate directly to `/games/roulette` so that the Game loads lazily inside the app shell.
2. **As a player**, I want to select a chip value and place Bets on any inside bet (straight, split, street, corner, six line) or outside bet (dozen, column, red/black, odd/even, 1–18/19–36) using click, touch, or keyboard so that I can build any standard roulette wager.
3. **As a player**, I want to undo the last chip, clear all placed chips, or **Rebet** my previous Round's Bets while respecting my Balance and the per-Round table limit so that I can adjust my stake quickly and safely.
4. **As a player**, I want to start the Round and watch the wheel and ball animate until they land cleanly on the winning Pocket, with my payout credited to the Wallet and announced accessibly, so that the result feels authentic and trustworthy.
5. **As a player**, I want to see the last 20 winning numbers with red/black/green colours (plus non-colour labels) and hot/cold numbers over the current session so that I can follow recent outcomes.
6. **As a mobile player on a 320 px screen**, I want the betting table to remain usable via horizontal scrolling with clear focus rings and readable accessible names so that I can place any Bet without overlap or clipping.

## Repo facts

- **Build / test / lint / format:** `npm run build` (`tsc -b && vite build`), `npm test` (`vitest run`), `npm run lint` (`eslint .`), `npm run format:check` (`prettier --check .`), `npm run format` (`prettier --write .`).
- **Start / redeploy / health check:** `npm run dev` (`http://localhost:5173/`), `npm run preview` (`http://localhost:4173/`). Requires Node `>= 24` (`.nvmrc`).
- **Relevant files and interfaces:**
  - `src/games/registry.ts` — `GameDefinition` (`slug`, `name`, `description`, `lazy`) and `GAMES` array.
  - `src/router.tsx` — auto-registers `games/${game.slug}` as a lazy route under `AppShell`.
  - `src/router.test.tsx` — asserts all Lobby links and lazy route loads.
  - `src/views/Lobby.tsx` — renders `GAMES` cards linking to `/games/${game.slug}`.
  - `src/wallet/walletStore.ts` — `useWallet` Zustand store (`balance`, `currency`, `withdraw(amount)`, `credit(amount)`).
  - `src/lib/rng.ts` — `createRng(seed)` (Mulberry32) and `createRandomSeed()` (`crypto.getRandomValues`).
  - `src/lib/formatBalance.ts` — `formatBalance(amount, currency)`.
  - `src/games/lucky-wheel/Wheel.tsx`, `wheelGeometry.ts`, `bets.ts`, `LuckyWheel.tsx` — prior art for SVG wheel animation, rotation math, chip undo stack, reduced motion, and Wallet integration.
  - `src/games/blackjack/game.ts` — prior art for `CHIPS` (`[1, 5, 10, 25, 50, 100]`) and `MAX_BET` (`10_000`).
  - `src/index.css` — global styles and `:root` tokens (`--bg`, `--surface`, `--border`, `--accent`, `--text`, `--text-muted`, `--danger`).
  - `src/test/setup.ts` — Vitest + Testing Library setup; resets `useWallet` and `localStorage` after each test.
- **Decisions already made:** `docs/adr/0001-v1-frontend-stack.md` (Vite + React 19 + TypeScript + React Router v8 + Zustand + plain global CSS + Vitest/jsdom/RTL). `GLOSSARY.md` defines `Lobby`, `Game`, `Wallet`, `Balance`, `Bet`, `Round`, `Pocket`, `Rebet` (`Spin` belongs to slot Games; use `Round` for Roulette).
- **Stack packages:** `frontend-design`, `accessibility`.

## Implementation Decisions

### 1. Module layout & registration
Create `src/games/roulette/`:
- `index.ts` — exports `rouletteGame: GameDefinition` (`slug: 'roulette'`, `name: 'European Roulette'`, `description: 'Single zero · 37 pockets · standard payouts'`, lazy import of `./Roulette.tsx`).
- `math.ts` — wheel order, pocket colours, bet spot catalog, `drawPocket`, `settleBets`, `computeHotCold`.
- `wheelGeometry.ts` — angular math for the 37-pocket wheel and ball landing position.
- `bets.ts` — immutable chip placement stack and table-limit guards.
- `RouletteWheel.tsx` — SVG wheel rotor + orbiting ball + pointer/pocket highlight.
- `BettingTable.tsx` — responsive 3×12 betting grid + outside bet strips + zero cell + overlay intersection buttons for split, corner, street, and six line spots.
- `Roulette.tsx` — Game view with props `{ createRoundRng?: () => () => number; spinDurationMs?: number; onOpenSettings?: () => void }` matching `LuckyWheel` testability seams.
- Tests: `math.test.ts`, `wheelGeometry.test.ts`, `bets.test.ts`, `Roulette.test.tsx`.

Register `rouletteGame` in `src/games/registry.ts` and add assertions for `European Roulette` / `/games/roulette` in `src/router.test.tsx`. Append roulette styles to `src/index.css` scoped under `.roulette__*`.

### 2. Wheel data, colours & payout math (`math.ts`)
- Standard European single-zero clockwise wheel order starting at 12 o'clock:
  `WHEEL_ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26]` (length `37`).
- `RED_NUMBERS`: `Set` of `{1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36}`; `pocketColor(n: number): 'green' | 'red' | 'black'` (`0` is `'green'`).
- `BetKind`: `'straight' | 'split' | 'street' | 'corner' | 'sixLine' | 'dozen' | 'column' | 'red' | 'black' | 'even' | 'odd' | 'low' | 'high'`.
- `BetSpot`: `{ readonly id: string; readonly kind: BetKind; readonly label: string; readonly numbers: readonly number[]; readonly payoutOdds: number }`.
  - Every spot satisfies `numbers.length * (payoutOdds + 1) === 36`:
    - `straight` (37 spots, `0..36`): `k = 1`, `payoutOdds = 35`, label `"Straight <n>"`.
    - `split` (57 spots: 24 vertical within a column + 33 horizontal across adjacent columns): `k = 2`, `payoutOdds = 17`, label `"Split <a>/<b>"` (ascending).
    - `street` (12 spots, `1–3` .. `34–36`): `k = 3`, `payoutOdds = 11`, label `"Street <a>–<b>"`.
    - `corner` (22 spots, e.g. `1/2/4/5`): `k = 4`, `payoutOdds = 8`, label `"Corner <a>/<b>/<c>/<d>"` (ascending).
    - `sixLine` (11 spots, `1–6` .. `31–36`): `k = 6`, `payoutOdds = 5`, label `"Six line <a>–<b>"`.
    - `dozen` (3 spots): `k = 12`, `payoutOdds = 2`, labels `"1st 12 (1–12)"`, `"2nd 12 (13–24)"`, `"3rd 12 (25–36)"`.
    - `column` (3 spots): `k = 12`, `payoutOdds = 2`, labels `"Column 1"`, `"Column 2"`, `"Column 3"`.
    - `red` / `black` / `even` / `odd` / `low` / `high` (6 spots): `k = 18`, `payoutOdds = 1`, labels `"Red"`, `"Black"`, `"Even"`, `"Odd"`, `"1–18"`, `"19–36"`.
  - Export `BET_SPOTS: readonly BetSpot[]` (151 entries) and `BET_SPOT_BY_ID: ReadonlyMap<string, BetSpot>`.
- `settleBets(bets: Bets, winningNumber: number): Settlement`:
  - `Bets` is `Readonly<Record<string, number>>` (spotId → staked integer amount).
  - Pure function: ignores zero/missing entries; for each staked spot where `spot.numbers.includes(winningNumber)`, gross return is `amount * (spot.payoutOdds + 1)`.
  - Returns `{ winningNumber, totalStaked, totalReturn, net, winningSpotIds }`.
  - Zero (`0`) wins only `straight-0` and loses every other spot (including even-money bets, dozens, columns).
  - Exact RTP invariant: for every `spot` in `BET_SPOTS`, `sum_{n=0..36} settleBets({ [spot.id]: 1 }, n).totalReturn === 36`, giving theoretical RTP exactly `36 / 37` with no floating-point drift.
- `drawPocket(rng: () => number): number` — returns `Math.floor(rng() * 37)` clamped to `[0, 36]`.
- `computeHotCold(history: readonly number[], count = 4): { hot: PocketStat[]; cold: PocketStat[] }`:
  - Tallies occurrences across the entire session `history` for pockets `0..36`.
  - `hot`: pockets with `count > 0` sorted by descending count, then ascending pocket number, sliced to at most `count` entries (may have fewer than `count` early in a session).
  - `cold`: pockets not in `hot`, sorted by ascending count, then ascending pocket number, sliced to at most `count` entries. `hot` and `cold` are always disjoint.

### 3. Wheel geometry & animation (`wheelGeometry.ts`, `RouletteWheel.tsx`)
- `POCKET_ANGLE = 360 / 37`.
- `pocketIndex(number: number): number` looks up the index in `WHEEL_ORDER`.
- `pocketAtRotation(rotationDeg: number): number` returns the pocket number at 12 o'clock for a clockwise wheel rotation (matching `lucky-wheel/wheelGeometry.ts`).
- `computeTargetRotation(currentDeg: number, winningNumber: number, extraTurns = 5): number` computes the smallest angle `>= currentDeg + extraTurns * 360` that places `winningNumber` under 12 o'clock.
- `computeBallTargetRotation(currentBallDeg: number, extraBallTurns = 5): number` computes the largest angle `<= currentBallDeg - extraBallTurns * 360` that is `0 deg mod 360` (counter-rotating to 12 o'clock, directly over the winning pocket).
- `RouletteWheel` renders `<svg viewBox="-100 -100 200 200" aria-hidden="true">` with:
  - Rotating wheel rotor (`wheelRotation` deg, CSS transition `transform ${spinMs}ms cubic-bezier(0.15, 0.85, 0.25, 1)`). Each pocket wedge `<path>` carries `data-pocket={pocket}`, and the settled winning pocket `<path>` carries `data-winning="true"` (only when `winningNumber !== null`).
  - Counter-rotating ball `<g>` (`ballRotation` deg, same transition curve/duration) holding the ball `<circle>` whose radial position transitions from outer rim `cy = -88` (`BALL_TRACK_RADIUS`) during the spin to pocket center `cy = -68` (`BALL_POCKET_RADIUS`) at rest, so the settled ball always rests inside the winning pocket at 12 o'clock.
  - `spinMs: number | null`: when `null` (`prefers-reduced-motion: reduce`), updates rotor transform, ball transform, and ball `cy` immediately with no transition.
  - Default `spinDurationMs = 3600` (and `0` under reduced motion).

### 4. Bets, chips, table limit & Round flow (`bets.ts`, `Roulette.tsx`)
- `CHIP_VALUES = [1, 5, 10, 25, 50, 100] as const`, `DEFAULT_CHIP = 5`, `TABLE_LIMIT = 10_000`, `HISTORY_LIMIT = 20`.
- `Placement = { readonly spotId: string; readonly amount: number }`, `Board = readonly Placement[]` (undo stack).
- `placeChip(board, spotId, chip, balance, limit = TABLE_LIMIT)`: rejects (returns same `board`) if `chip <= 0`, spotId unknown, or `totalPlaced(board) + chip > Math.min(balance, limit)`.
- `undoLast(board)`, `clearBets()`, `canRebet(lastBets, balance, limit = TABLE_LIMIT)`, `rebet(lastBets, balance, limit = TABLE_LIMIT)`.
- Round phases: `'betting' | 'spinning' | 'result'` (no auto-timer). The player explicitly starts a Round via the `"Spin wheel"` button.
  - `"Spin wheel"` is disabled when `totalPlaced(board) === 0` or `phase === 'spinning'` (no spectator Round; prevents calling `withdraw(0)`, which returns `'invalid'`).
  - Placing a chip, clicking `Undo`, clicking `Clear`, or clicking `Rebet` while in `'result'` clears the winning pocket/spot highlights and transitions immediately back to `'betting'`.
  - A rejected `placeChip` leaves `board` unchanged and announces the reason in the `aria-live="polite"` status region: `"Bet exceeds table limit of <limit>."` when over `TABLE_LIMIT`, or `"Insufficient balance for that chip."` when over `Balance`.
  - When `phase !== 'spinning'` and `balance < CHIP_VALUES[0]`, display an `"Add money"` button wired to `onOpenSettings ?? outletContext?.openSettings` (matching `LuckyWheel.tsx`).
- Wallet safety (matching `Blackjack.tsx` and `LuckyWheel.tsx`):
  - Bets are deducted via `useWallet.getState().withdraw(total)` only when the player clicks `"Spin wheel"`. If `withdraw` fails (e.g., Balance changed in Settings), the Round does not start and the status region explains why.
  - Immediately after `withdraw(total)` succeeds and `settlement` is computed, store `pendingReturnRef.current = settlement.totalReturn`.
  - When `spinMs === null` (reduced motion) or `spinDurationMs === 0`, settle synchronously inside the `"Spin wheel"` click handler (no `setTimeout`): credit `pendingReturnRef.current` if `> 0`, reset the ref to `0`, append the winning number to session history, save `lastBets`, clear the active `board`, highlight the winning pocket/spots, and announce pocket number, colour, and payout/net in the `aria-live="polite"` region.
  - When animated (`spinDurationMs > 0` and not reduced motion), schedule settlement with `window.setTimeout`. On unmount, clear the pending timeout and skip React state updates, **but** if `pendingReturnRef.current > 0`, call `useWallet.getState().credit(pendingReturnRef.current)` and reset `pendingReturnRef.current = 0` so leaving mid-spin never drops a winning payout.
  - Controls are disabled during `'spinning'`.

### 5. Betting table layout, 320 px responsiveness & accessibility (`BettingTable.tsx`)
- Horizontal table inside `<div className="roulette__table-scroll" role="region" aria-label="Roulette betting table">` with `overflow-x: auto` and `-webkit-overflow-scrolling: touch`.
- Fixed logical table dimensions inside the scroll container so every target strictly meets WCAG 2.2 SC 2.5.8 (`>= 24×24px`) with zero overlap between overlay buttons:
  - Container inner width: `min-width: 960px` (`64px` zero column + `12 × 70px` number columns + `56px` column-bet column).
  - Number row height: `60px` (`3 × 60px = 180px` total grid height).
  - Straight cells (`70×60px`, `z-index: 1`) keep a `46×36px` unobstructed center after corner/split overlays.
  - Overlay split, corner, street, and six-line buttons are strictly `24×24px`:
    - Vertical/horizontal **split** buttons (`z-index: 2`): centered on the shared edge between adjacent straight cells.
    - **Corner** buttons (`z-index: 3`): centered on the 4-way intersection (minimum center-to-center distance to any adjacent split: `30px` vertically, `35px` horizontally — zero overlap).
    - **Street** buttons (`z-index: 2`): centered on the bottom edge of each number column.
    - **Six line** buttons (`z-index: 3`): centered on the bottom boundary between adjacent number columns (minimum center-to-center distance to adjacent street: `35px` — zero overlap).
  - Outside bet buttons (dozens, columns, even-money row) are full cell width and `>= 44px` tall.
- Every bet spot is a native `<button type="button">` with exact `aria-label` convention:
  - Unstaked: `aria-label={spot.label}` (e.g., `"Straight 17"`, `"Split 17/20"`, `"Street 1–3"`, `"Corner 1/2/4/5"`, `"Six line 1–6"`, `"Red"`).
  - Staked: `aria-label={`${spot.label}, ${stake} staked`}` (prefix always matches `spot.label`, so screen readers announce the exact stake and tests can query `/Split 17\/20/`).
  - Visible chip badge inside the spot when staked (`>= 1`).
  - Distinct `:focus-visible` outline (`2px solid var(--accent)`) and `scroll-margin` so keyboard users panning across the scrollable table never lose focus off-screen.
- History strip shows the last 20 winning numbers (most recent first), each badge carrying colour class (`green`/`red`/`black`) plus `aria-label` like `"17 Red"` or `"0 Green"` (never colour alone).
- Hot/Cold panel renders once at least 1 Round finishes, showing top 4 Hot and bottom 4 Cold numbers with counts and accessible colour labels.
- Visual design follows LeJuhas dark emerald felt & brass/gold palette (`--bg: #0b1410`, `--surface: #14231c`, `--border: #22362c`, `--accent: #e6b54a`, `--text: #f2efe6`), adding restrained crimson (`#b3362f`), charcoal pocket (`#1f2522`), and emerald zero (`#1f7a4c`) tokens with `>= 4.5:1` contrast for white pocket numbers.

## Testing Decisions

- **Validation platforms:** web
- **Unit / Integration Tests**:
  - Run `npm test` (`vitest run`).
  - `src/games/roulette/math.test.ts` (prior art: `src/games/lucky-wheel/math.test.ts`): verify `WHEEL_ORDER` has all 37 unique numbers `0..36`, 18 red / 18 black / 1 green; verify every bet type (straight including `0`, split, street, corner, six line, dozen, column, red/black, even/odd, 1–18/19–36) settles correctly on winning, losing, and `0` outcomes; verify `settleBets` with multi-spot combinations; assert exact theoretical RTP `36 / 37` for every single spot in `BET_SPOTS` (`sumOver37 === 36 * stake`); verify `computeHotCold` excludes `count === 0` from `hot`, keeps `hot` and `cold` disjoint, and applies ascending tie-breaks.
  - `src/games/roulette/wheelGeometry.test.ts` (prior art: `src/games/lucky-wheel/wheelGeometry.test.ts`): verify `pocketAtRotation(computeTargetRotation(current, target)) === target` for every pocket `0..36` from multiple starting angles, and verify `computeBallTargetRotation` ends at `0 deg mod 360` counter-clockwise.
  - `src/games/roulette/bets.test.ts` (prior art: `src/games/lucky-wheel/bets.test.ts`): verify `placeChip` respects `Balance` and `TABLE_LIMIT`, `undoLast` pops in LIFO order, `clearBets` empties, and `rebet` respects `Balance` and `TABLE_LIMIT`.
  - `src/games/roulette/Roulette.test.tsx` (prior art: `src/games/lucky-wheel/LuckyWheel.test.tsx`): test through the rendered `<Roulette createRoundRng={...} spinDurationMs={0} />` seam — select chip, click/keyboard place bets (including `"Split 17/20"` and staked `aria-label` updates), `"Spin wheel"` disabled at zero stake, undo, clear, rebet, `'result'` → `'betting'` transition on next action, table limit / insufficient balance notices, low-balance `"Add money"` button, synchronous settle at `spinDurationMs={0}`, unmount mid-spin still credits `pendingReturnRef`, Wallet updated accurately, recent history capped at 20, disjoint hot/cold updates after rounds.
  - `src/router.test.tsx`: assert Lobby link for `European Roulette` (`/games/roulette`) and direct lazy route load.
- **Local Deployment Check**:
  - `npm run format:check`, `npm run lint`, and `npm run build` succeed cleanly.
  - `npm run preview` serves `http://localhost:4173/` and `/games/roulette` returns HTTP 200 (SPA route renders cleanly in browser).
- **Web / HTTP Gateway Verification (`playwright-cli`)**:
  - Open `/`, click `European Roulette` Lobby card, confirm `/games/roulette` renders heading `European Roulette`.
  - Select a chip, place a straight and a split bet (`Split 17/20`), test Undo/Clear/Rebet, start a Round, confirm wheel animation ends on the announced winning Pocket and Balance updates.
  - Resize viewport to `320×568` (mobile narrow check), confirm no page-level horizontal overflow outside the scrollable table container, scroll/focus a bet spot, and confirm accessible names and contrast visually via screenshot.
- **Mobile App Flow Verification (`maestro`)**: `n/a (not selected)`
- **Hyper-V Lab Verification (`hyperv-lab`)**: `n/a (not selected)`
- **Manual Verification**:
  - Spot-check wheel + ball motion smoothness on desktop and `prefers-reduced-motion: reduce` instant landing.
  - Verify red/black/green pocket contrast and keyboard Tab navigation across inside and outside bets.

## Out of Scope

- Trio (`0/1/2`, `0/2/3`), Basket (`0/1/2/3`), and 0-adjacent splits (`0/1`, `0/2`, `0/3`).
- American double-zero (`00`) wheel, French call bets (Voisins, Tiers, Orphelins, racetrack), La Partage / En Prison rules.
- Persisting Roulette history or table state across page reloads (session-only, per issue).
- Multiplayer, backend API, sound effects, or PixiJS rendering (per ADR 0001).
- Rebet x2 shortcut (issue specifies undo, clear, rebet).

## Further Notes

- Glossary: `Bet` -> sharpened to cover table Games where chips are staked on table spots before play starts.
- Glossary: `Round` -> sharpened to include European Roulette (placing Bets, spinning the wheel, settling on the winning Pocket), keeping `Spin` reserved for slot Games.
- Glossary: `Pocket` -> one of the 37 numbered compartments on the European Roulette wheel: green `0`, plus 18 red and 18 black numbers from `1` to `36`.
- Decided: Exclude 0-splits, trio (`0/1/2`, `0/2/3`), and basket (`0/1/2/3`) -> implement the 5 inside bet types named in the issue (`straight`, `split`, `street`, `corner`, `sixLine`) plus the outside bet types (`dozen`, `column`, `red`, `black`, `even`, `odd`, `low`, `high`; 12 outside spots) so every spot follows the exact `3×12` grid layout with zero ambiguity.
- Decided: Use `TABLE_LIMIT = 10_000` and `CHIP_VALUES = [1, 5, 10, 25, 50, 100]` with `DEFAULT_CHIP = 5` -> matches existing `Blackjack` (`MAX_BET = 10_000`, `CHIPS`) and `Lucky Wheel Show` (`DEFAULT_CHIP = 5`) conventions in this repo.
- Decided: Horizontal scroll container at 320 px (`overflow-x: auto`) instead of zooming/shrinking cells -> preserves readable labels, accessible hit areas, and keyboard focusability without unreadable micro-text on narrow screens.
- Decided: Use the same SVG + CSS transform wheel pattern as `src/games/lucky-wheel/Wheel.tsx` -> zero new dependencies, respects `prefers-reduced-motion: reduce`, and keeps exact geometric coupling between `drawPocket` and the landed Pocket.
- Decided: Player-triggered Rounds (no auto-betting countdown timer) -> matches `Blackjack` and the issue's undo/clear/rebet flow without forcing time pressure on keyboard or screen-reader users.
- Decided: Compute hot/cold numbers over the full in-memory session history with disjoint sets (`hot`: up to 4 pockets with `count > 0` sorted descending; `cold`: up to 4 remaining pockets sorted ascending, tie-break ascending pocket number) while displaying the last 20 results in the history strip -> matches the issue ("last 20" recent history, "hot/cold numbers over the session") and prevents early-session overlap.
- Decided: Test through the existing `<Roulette createRoundRng={...} spinDurationMs={0} />` seam plus pure unit tests for `math.ts`, `wheelGeometry.ts`, and `bets.ts` -> mirrors `src/games/lucky-wheel/` test seams with zero new test harness infrastructure.
- Decided: Label the primary action button `"Spin wheel"` while using **Round** for domain copy -> unambiguous to players without violating the glossary rule reserving `Spin` for slot Games.
