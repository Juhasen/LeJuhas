# Timber Rush: 5×3 video slot with wilds, scatters and free spins

Issue: #13

## Problem Statement

LeJuhas currently has only one Game: a classic 3×3 Slot Machine with 5 paylines and no bonus mechanics. To grow the casino for v2 (#12), it needs a second slot that introduces modern 5×3 video-slot mechanics—Wild substitution, Scatter pays, and a Free Spins Feature with a progressive multiplier and retriggers—while sharing the seedable RNG cleanly instead of duplicating it.

## Solution

Extract the Mulberry32 PRNG (`createRng`, `createRandomSeed`) from `src/games/slot-machine/math.ts` into `src/lib/rng.ts`, then build a self-contained **Timber Rush** Game under `src/games/timber-rush/` registered in `src/games/registry.ts` at lazy route `/games/timber-rush`:

1. **Pure 5×3 math engine (`src/games/timber-rush/math.ts`):** 5 reels × 3 rows, 10 fixed Paylines paying left-to-right on 3, 4, or 5 matching symbols, 10 symbols (4 wood-carved card lows `J`/`Q`/`K`/`A`, 4 forest highs `Pine Tree`/`Saw`/`Axe`/`Bear`, `Wild`, and `Scatter`), Wild substitution with best-win-per-line and pure-Wild line evaluation, Scatter pays anywhere (max 1 Scatter per reel), and Free Spins (8/12/15 awarded for 3/4/5 Scatters; +5 on 3+ Scatters during Free Spins; progressive multiplier starting at ×1, +1 per Wild landed, cap ×10). Tuned with integer multipliers to land at ~95.1% theoretical RTP (verified inside 94%–97% over 1,000,000 seeded rounds).
2. **Reload-safe Free Spins persistence (`src/games/timber-rush/featureStorage.ts`):** Persist active Free Spins state to `localStorage` (`lejuhas-timber-rush-feature`) immediately when each Free Spin starts and credit accumulated Feature wins to the Wallet once when the Feature finishes, clearing the storage key synchronously. Reloading mid-Feature restores remaining Free Spins and multiplier without losing or duplicating money.
3. **Animated 5-reel UI, paytable, and summary (`src/games/timber-rush/TimberRush.tsx`, `reelAnimation.ts`, `PaytableDialog.tsx`, `src/index.css`):** Reuse the GPU-composited vertical reel-strip pattern from `slot-machine/reelAnimation.ts` across 5 columns with staggered settle timings, SVG `<polyline>` Payline overlays, custom inline SVG forest symbols and wood-carved card tiles, a Free Spins HUD and end-of-Feature `<dialog>` summary, a Paytable `<dialog>` with symbol payouts, 5×3 Payline diagrams, and Free Spins rules, plus the standard insufficient-funds prompt opening `SettingsDialog`.

## User Stories

1. **As a player**, I want to launch Timber Rush from the Lobby or `/games/timber-rush` so that I can play a 5×3 forest-themed video slot with my existing Wallet Balance.
2. **As a player**, I want Wild symbols to substitute for regular symbols (and award the best win per Payline, including all-Wild lines) and Scatter symbols to pay anywhere so that spins have rich win combinations.
3. **As a player**, I want 3, 4, or 5 Scatters to trigger 8, 12, or 15 Free Spins at my triggering Bet with a progressive Wild multiplier (×1 to ×10) and +5 retriggers, ending with a win summary, so that bonus rounds feel rewarding and never charge my Balance.
4. **As a player who reloads the page mid-Free-Spins**, I want my remaining Free Spins, multiplier, and accumulated Feature win to resume cleanly so that no play money is lost or duplicated.
5. **As a player**, I want to inspect a Paytable dialog showing symbol payouts at my current Bet, all 10 Payline diagrams, and Free Spins rules, and be offered Settings when my Balance is below my Bet.
6. **As a keyboard, screen-reader, or reduced-motion user**, I want full keyboard operability, visible focus rings, live-region win announcements, `prefers-reduced-motion` support, and clean 320 / 375 / 1280 px layouts.

## Repo facts

- **Build / test / lint / format:** `npm ci`, `npm run format:check`, `npm run lint`, `npm test` (`vitest run`), `npm run build` (`tsc -b && vite build`), `npm run format`. CI (`.github/workflows/ci.yml`) runs `npm ci`, `format:check`, `lint`, `test`, `build`.
- **Start / redeploy / health check:** `npm run dev` serves `http://localhost:5173/`; `npm run build && npm run preview` serves `http://localhost:4173/`. Frontend-only SPA, no backend or env vars, Node `>= 24` (`.nvmrc`).
- **Compiler & test constraints:** TypeScript `erasableSyntaxOnly: true` (no `enum`, use `as const`), `verbatimModuleSyntax: true`, `allowImportingTsExtensions: true`. ESLint enforces `eslint-plugin-react-refresh` (non-component exports live in `.ts` files). Vitest runs in `jsdom` with `globals: false`; `src/test/setup.ts` polyfills `HTMLDialogElement.prototype.showModal`/`close` and resets `useWallet` + `localStorage` in `afterEach`.
- **Relevant files and interfaces:**
  - `src/games/registry.ts`: `GameDefinition`, `GAMES` array (mapped to lazy routes `/games/<slug>` by `src/router.tsx` and rendered as cards by `src/views/Lobby.tsx`).
  - `src/games/slot-machine/math.ts`: existing `createRng`, `createRandomSeed`, `BET_PRESETS` (`[1, 5, 10, 25, 50]`), `DEFAULT_BET` (`10`).
  - `src/games/slot-machine/reelAnimation.ts` & `SlotMachine.tsx`: prior art for vertical CSS reel strips, `buildReelStrip`, `REDUCED_MOTION_SPIN_MS`, unmount pending-payout safety, `PaytableDialog`, and `useOutletContext<AppShellContext | null>()?.openSettings`.
  - `src/wallet/walletStore.ts`: `useWallet` (`balance`, `currency`, `withdraw`, `credit`). Both `withdraw` and `credit` require positive integers (`>= 1`).
  - `src/lib/formatBalance.ts`: `formatBalance(amount, currency)`.
  - `src/index.css`: dark forest-emerald custom properties (`--bg`, `--surface`, `--border`, `--accent`, `--text`, `--text-muted`, `--danger`), `.visually-hidden`, `<dialog>` transitions, focus-visible and reduced-motion rules.
- **Decisions already made:** ADR `docs/adr/0001-v1-frontend-stack.md` (frontend-only Vite/React/TS, plain global CSS, React Router v8 data mode, Zustand Wallet, Vitest). `GLOSSARY.md` defines `Lobby`, `Game`, `Wallet`, `Balance`, `Spin`, `Bet`, `Payline`, `Wild`, `Scatter`, `Feature`, `Free Spins`.
- **Stack packages:** Web Frontend core (`frontend-design`, `accessibility`).

## Implementation Decisions

**1. Shared RNG extraction (`src/lib/rng.ts`, `src/games/slot-machine/math.ts`)**
- Create `src/lib/rng.ts` exporting `createRng(seed: number): () => number` (Mulberry32) and `createRandomSeed(): number` (`crypto.getRandomValues(new Uint32Array(1))[0]`).
- Update `src/games/slot-machine/math.ts` to import and re-export `createRng` and `createRandomSeed` from `../../lib/rng.ts` so all existing Slot Machine imports and tests stay intact without duplication.

**2. Timber Rush registration (`src/games/timber-rush/index.ts`, `src/games/registry.ts`)**
- Export `timberRushGame: GameDefinition` from `src/games/timber-rush/index.ts`:
  - `slug: 'timber-rush'`
  - `name: 'Timber Rush'`
  - `description: '5×3 forest reels · 10 paylines · Free Spins'`
  - `lazy`: dynamically imports `./TimberRush.tsx` and returns `{ Component: TimberRush }`.
- Append `timberRushGame` to `GAMES` in `src/games/registry.ts`. `src/router.tsx` and `src/views/Lobby.tsx` automatically pick it up.

**3. Pure 5×3 game math (`src/games/timber-rush/math.ts`)**
- Constants:
  - `GRID_ROWS = 3`, `GRID_COLS = 5`
  - `BET_PRESETS = [1, 5, 10, 25, 50] as const`, `DEFAULT_BET = 10`
  - `FREE_SPINS_AWARDED = { 3: 8, 4: 12, 5: 15 } as const`
  - `FREE_SPINS_RETRIGGER_COUNT = 5`
  - `SCATTER_PAYOUTS = { 3: 2, 4: 10, 5: 50 } as const` (multiples of total `Bet`)
  - `MAX_FEATURE_MULTIPLIER = 10`
- Symbols (`SYMBOLS`, total weight `109`; all payout multipliers are positive integers so `bet * multiplier` is always an integer compatible with `Wallet.credit` even at `bet = 1`):
  | `id` | `label` | `tier` | `weight` | `3×` | `4×` | `5×` |
  | --- | --- | --- | ---: | ---: | ---: | ---: |
  | `j` | `J` | `low` | 16 | 1 | 2 | 6 |
  | `q` | `Q` | `low` | 16 | 1 | 2 | 8 |
  | `k` | `K` | `low` | 15 | 1 | 3 | 9 |
  | `a` | `A` | `low` | 15 | 1 | 3 | 10 |
  | `pine` | `Pine Tree` | `high` | 12 | 2 | 6 | 18 |
  | `saw` | `Saw` | `high` | 11 | 2 | 7 | 22 |
  | `axe` | `Axe` | `high` | 9 | 4 | 12 | 35 |
  | `bear` | `Bear` | `high` | 7 | 6 | 18 | 60 |
  | `wild` | `Wild` | `wild` | 4 | 8 | 25 | 100 |
  | `scatter` | `Scatter` | `scatter` | 4 | — | — | — |
- Fixed 10 Paylines (`PAYLINES`, each `positions` is 5 `[row, col]` coordinates for `col = 0..4`):
  1. `middle`: `Middle row` — `[1, 1, 1, 1, 1]`
  2. `top`: `Top row` — `[0, 0, 0, 0, 0]`
  3. `bottom`: `Bottom row` — `[2, 2, 2, 2, 2]`
  4. `v-down`: `V shape` — `[0, 1, 2, 1, 0]`
  5. `v-up`: `Inverted V` — `[2, 1, 0, 1, 2]`
  6. `top-dip`: `Top dip` — `[0, 0, 1, 0, 0]`
  7. `bottom-peak`: `Bottom peak` — `[2, 2, 1, 2, 2]`
  8. `upper-arch`: `Upper arch` — `[1, 0, 0, 0, 1]`
  9. `lower-arch`: `Lower arch` — `[1, 2, 2, 2, 1]`
  10. `wave`: `Wave` — `[1, 0, 1, 2, 1]`
- Grid generation (`pickSymbol(rng, allowScatter = true)`, `generateGrid(rng)`):
  - Sample column-by-column (`c = 0..4`), row-by-row (`r = 0..2`).
  - Enforce **at most 1 Scatter per reel** (once a Scatter lands in column `c`, sample remaining rows in column `c` with `allowScatter = false`). This guarantees `0 <= scatterCount <= 5`.
- Payline evaluation (`evaluatePaylines(grid, bet)`):
  - Validate `bet` is a positive integer (throw `RangeError` otherwise).
  - For each Payline's 5 symbols `[s0, s1, s2, s3, s4]`:
    - If `s0 === 'scatter'`, no Payline win.
    - **Pure-Wild candidate:** count leading `'wild'` symbols (`wildCount`). If `wildCount >= 3`, `wildMultiplier = SYMBOL_MAP.wild.payouts[wildCount]`.
    - **Substituted regular candidate:** find the first non-`'wild'` symbol at index `wildCount`. If `wildCount < 5` and that symbol `target !== 'scatter'`, count consecutive symbols from col 0 equal to `target` or `'wild'` (`matchCount`). If `matchCount >= 3`, `subMultiplier = SYMBOL_MAP[target].payouts[matchCount]`.
    - **Best win per line:** if both candidates exist, award the higher multiplier (on tie, prefer the pure-Wild win). Return `{ paylineId, symbol, count, multiplier, payout: bet * multiplier, positions: payline.positions.slice(0, count) }`.
- Scatter evaluation (`evaluateScatters(grid, bet)`):
  - Count all `'scatter'` cells on the 5×3 grid and collect their `[row, col]` positions.
  - If `count >= 3`, return `{ count, positions, multiplier: SCATTER_PAYOUTS[count], payout: bet * SCATTER_PAYOUTS[count], freeSpinsAwarded: FREE_SPINS_AWARDED[count] }`; else `null`.
- Spin resolution (`spin(bet, rng, options?: { isFreeSpin?: boolean; multiplier?: number })`):
  - Validate `bet` is a positive integer; if `multiplier` is provided, validate integer in `[1, MAX_FEATURE_MULTIPLIER]`.
  - Generate `grid`, count `wildCount` across all 15 cells, evaluate `paylineWins` and `scatterWin`.
  - Base game (`!isFreeSpin`):
    - `appliedMultiplier = 1`
    - `totalPayout = sum(paylineWins.payout) + (scatterWin?.payout ?? 0)`
    - `freeSpinsAwarded = scatterWin?.freeSpinsAwarded ?? 0`
  - Free Spin (`isFreeSpin === true`):
    - `appliedMultiplier = Math.min(MAX_FEATURE_MULTIPLIER, (options.multiplier ?? 1) + wildCount)` (each Wild landing on the grid increments the progressive multiplier by `+1`, capped at `×10`, and applies to this Free Spin's wins and all subsequent Free Spins in the Feature).
    - Every win (Payline wins and Scatter win) is multiplied by `appliedMultiplier`: each returned `PaylineWin.payout` and `ScatterWin.payout` reflects the multiplied payout (or expose both `basePayout` and `totalPayout = basePayout * appliedMultiplier`), with `totalPayout = (paylineBase + scatterBase) * appliedMultiplier`.
    - `freeSpinsAwarded = scatterWin ? FREE_SPINS_RETRIGGER_COUNT : 0` (3, 4, or 5 Scatters during Free Spins add `+5` Free Spins).

**4. Reload-safe Free Spins persistence (`src/games/timber-rush/featureStorage.ts`)**
- Storage key: `'lejuhas-timber-rush-feature'`, schema version `1`.
- Persisted shape `PersistedFeatureState`:
  ```ts
  export interface PersistedFeatureState {
    readonly version: 1;
    readonly bet: number;
    readonly remainingSpins: number;
    readonly totalSpinsAwarded: number;
    readonly spinsCompleted: number;
    readonly multiplier: number;
    readonly totalWin: number;
  }
  ```
- Validation on load (`loadFeatureState()`): parse JSON safely; verify `version === 1`, `bet` is a positive integer, `remainingSpins >= 0`, `totalSpinsAwarded >= 1`, `spinsCompleted >= 0`, `1 <= multiplier <= 10`, `totalWin >= 0` (all integers). On corrupt or invalid payload, remove the key and return `null`.
- Lifecycle & money-safety invariants:
  - **Mount hydration & `<StrictMode>` safety:** `src/main.tsx` wraps the app in React 19 `<StrictMode>`, which runs mount effects twice while preserving state. Perform mount hydration inside a ref-guarded `useEffect` (`if (hydratedRef.current) return; hydratedRef.current = true;`) that calls `loadFeatureState()` directly from storage:
    - If `persisted` is `null`, stay in base-game mode.
    - Sync UI `bet` state to `persisted.bet` so the checked bet radio and `PaytableDialog` live payouts always match the triggering Bet (e.g. `50`, not `DEFAULT_BET`).
    - If `persisted.remainingSpins > 0`, restore `activeFeature = persisted`.
    - If `persisted.remainingSpins === 0` (player reloaded during the final Free Spin animation), synchronously run Feature completion: credit `persisted.totalWin` once (if `> 0`), call `clearFeatureState()`, and open the Free Spins summary dialog. Because both `hydratedRef` and `clearFeatureState()` guard the transition synchronously, a second `<StrictMode>` effect pass can never double-credit.
  - **Base-game Spin:** Deduct `bet` via `withdraw(bet)` at Spin start. Credit base-game `result.totalPayout` on settle (or on unmount via `pendingPayoutRef`, matching `SlotMachine.tsx`). If `result.freeSpinsAwarded > 0`, persist the initial `PersistedFeatureState` (`remainingSpins: result.freeSpinsAwarded`, `totalSpinsAwarded: result.freeSpinsAwarded`, `spinsCompleted: 0`, `multiplier: 1`, `totalWin: 0`, `bet`) as soon as the triggering Spin starts (alongside `pendingPayoutRef`) so reloading or unmounting mid-triggering-spin never loses the triggered Feature.
  - **Free Spin:** Never calls `withdraw`. Immediately on Free Spin start (before the reel animation timer), compute `result = spin(feature.bet, rng, { isFreeSpin: true, multiplier: feature.multiplier })`, compute `nextFeature` (`remainingSpins: feature.remainingSpins - 1 + result.freeSpinsAwarded`, `totalSpinsAwarded: feature.totalSpinsAwarded + result.freeSpinsAwarded`, `spinsCompleted: feature.spinsCompleted + 1`, `multiplier: result.appliedMultiplier`, `totalWin: feature.totalWin + result.totalPayout`), and synchronously call `saveFeatureState(nextFeature)`.
  - **Feature completion:** When the final Free Spin (`nextFeature.remainingSpins === 0`) settles—or during mount hydration when `persisted.remainingSpins === 0`—synchronously:
    1. If `totalWin > 0`, call `credit(totalWin)` on `useWallet`.
    2. Call `clearFeatureState()` (`localStorage.removeItem`).
    3. Open the Free Spins summary dialog showing `spinsCompleted`, peak `multiplier`, and `totalWin`.
  - **Unmount mid-Free-Spin:** Clear the settle timer. Because `nextFeature` was already persisted on Free Spin start and nothing is credited until completion, returning to `/games/timber-rush` either resumes remaining Free Spins or immediately settles & credits a `remainingSpins === 0` Feature—guaranteeing zero lost money and zero duplicated money.

**5. Reel animation & visual presentation (`src/games/timber-rush/reelAnimation.ts`, `TimberRush.tsx`, `SymbolIcon.tsx`, `PaytableDialog.tsx`, `src/index.css`)**
- `src/games/timber-rush/reelAnimation.ts`:
  - `REEL_DURATIONS_MS = [480, 620, 760, 900, 1020] as const`
  - `REEL_FILLER_COUNTS = [6, 8, 10, 12, 14] as const` (strip lengths `12, 14, 16, 18, 20`)
  - `REDUCED_MOTION_SPIN_MS = 150`
  - `buildReelStrip(prevCol, nextCol, fillerCount, rng)` returning `[...nextCol, ...fillers, ...prevCol]` (same pattern as `slot-machine/reelAnimation.ts`).
  - `getPaylineSvgPoints(positions: readonly (readonly [number, number])[]): string`: maps each winning `[row, col]` in `win.positions` (the winning `win.count` prefix of 3, 4, or 5 reels) to `${col * 100 + 50},${row * 100 + 50}` in `viewBox="0 0 500 300"`, so the SVG `<polyline>` spans only the winning cells and matches the cell highlights rather than crossing dimmed non-winning reels.
  - `getWinningCellKeys(paylineWins, scatterWin)`: returns `ReadonlySet<string>` of `"${row}-${col}"` keys for winning Payline positions and winning Scatter positions.
- Visual design (following `frontend-design` & `accessibility`, scoped under `.timber` in `src/index.css`):
  - Grounded in the lumberjack / deep pine forest palette using existing dark emerald shell tokens (`--bg`, `--surface`, `--border`, `--accent`) plus timber-specific custom properties (`--timber-bark: #2a1f17`, `--timber-grain: #4a3525`, `--timber-moss: #234731`, `--timber-amber: #f0a830`).
  - `SymbolIcon.tsx`: renders `aria-hidden="true"` wood-carved card glyphs (`J`, `Q`, `K`, `A`) and crisp custom inline SVGs for `Pine Tree`, `Saw`, `Axe`, `Bear`, `Wild`, and `Scatter`, paired with `<span className="visually-hidden">{symbol.label}</span>` in every cell.
  - 5-column `.timber__grid` (`grid-template-columns: repeat(5, minmax(0, 1fr))`) with locked `aspect-ratio: 1 / 3` per `.timber__reel`, zero-gap `.timber__cell-slot` cells, and 5 named `@keyframes timber-reel-spin-0..4` (`translateY(-9/12)` through `translateY(-17/20)` to `translateY(0)`), plus `prefers-reduced-motion: reduce` opacity crossfade.
  - Free Spins HUD banner (`.timber__feature-bar`): displays remaining Free Spins, current progressive multiplier (`×1`–`×10`), and running Feature win total; hidden in base game with no jarring jump.
  - `PaytableDialog.tsx`: native `<dialog>` with 3 sections—Symbol payouts table (3×, 4×, 5× multipliers and live payouts at current `bet`, plus Scatter table), Free Spins & Wild rules, and 10 miniature 5×3 Payline grid diagrams derived from `PAYLINES`.
  - Free Spins Summary `<dialog>`: native `<dialog>` shown when a Feature finishes, reporting total Free Spins played, final multiplier, and total win (`formatBalance(totalWin, currency)`), with backdrop click-to-close (`event.target === event.currentTarget`), `Escape` support, and a `Continue` button (`<form method="dialog">`). Handle summary state cleanup and focus restoration in the `<dialog>` `onClose` handler (covering `Continue`, `Escape`, and backdrop click): focus `Spin` when enabled, falling back to an enabled control (`Add money` button when `balance < bet`, otherwise the active bet radio) when `Spin` is disabled so focus never drops to `<body>`.
  - Props on `TimberRush`: `createSpinRng?: () => () => number`, `onOpenSettings?: () => void`, `reelDurationsMs?: readonly [number, number, number, number, number]`.
  - Insufficient funds: when `!isSpinning && !activeFeature && balance < bet`, disable `Spin`, show `Not enough balance for this bet.` (`role="status"` on text only) and `Add money` button opening `SettingsDialog`.
  - Layout & a11y: zero horizontal overflow at `320px`, `375px`, and `1280px`; all interactive controls `>= 44px` touch target height; visible `:focus-visible` outlines; `role="status"` announcements include spin counter so consecutive identical outcomes announce cleanly.

## Testing Decisions

- **Validation platforms:** web
- **Unit / Integration Tests:** `npm test`, `npm run format:check`, `npm run lint`, `npm run build`.
  - `src/lib/rng.test.ts` (new; prior art: `src/games/slot-machine/math.test.ts`): deterministic sequence for same seed, divergence for different seeds, `[0, 1)` bounds, valid uint32 from `createRandomSeed`.
  - `src/games/timber-rush/math.test.ts` (new; prior art: `src/games/slot-machine/math.test.ts`):
    - Constants & grid invariants (5×3 grid, 10 symbols, 10 Paylines, max 1 Scatter per column).
    - Deterministic seeded / constructed-grid tests covering: no win, single Payline (3×, 4×, 5×), multi-Payline wins, Wild substitution, "best win per line" rule (e.g. `['wild', 'wild', 'wild', 'j', 'pine']` awards pure 3× Wild `8×` over 4× J `2×`, while `['wild', 'wild', 'wild', 'bear', 'pine']` awards 4× Bear `18×` over 3× Wild `8×`), pure all-Wild line (3×/4×/5×), Wild not substituting for Scatter, Scatter wins anywhere (3/4/5 Scatters paying `2×`/`10×`/`50×` Bet and awarding 8/12/15 Free Spins), Free Spins multiplier growth (+1 per Wild landed, multiple Wilds on one spin, cap at `×10`), Free Spins retrigger (+5 spins on 3+ Scatters, Scatter win multiplied by active multiplier), invalid bet/multiplier `RangeError`.
    - Seeded Monte Carlo RTP test (`1_000_000` base rounds including full simulated Free Spins Features & retriggers with fixed seed `42`): asserts `rtp >= 0.94 && rtp <= 0.97`.
  - `src/games/timber-rush/reelAnimation.test.ts` (new; prior art: `src/games/slot-machine/reelAnimation.test.ts`): `buildReelStrip` start/end columns and length, `getPaylineSvgPoints` produces exact `viewBox="0 0 500 300"` coordinates for 3×, 4×, and 5× `positions` slices, `getWinningCellKeys` combines Payline and Scatter winning coordinates.
  - `src/games/timber-rush/featureStorage.test.ts` (new; prior art: `src/wallet/walletStore.test.ts`): round-trip save/load/clear, corrupt JSON and out-of-range field recovery returns `null` and clears key.
  - `src/games/timber-rush/TimberRush.test.tsx` (new; prior art: `src/games/slot-machine/SlotMachine.test.tsx`):
    - Renders 5×3 grid (15 cells), bet presets, `Paytable` button, `Spin` button.
    - Base-game spin deducts `bet`, locks controls during spin, credits payout on settle, highlights winning Paylines & Scatters.
    - Triggering Free Spins (3 Scatters): enters Free Spins HUD, locks bet presets, `Free Spin` never deducts `bet` (even when `balance === 0`), Wilds increment multiplier up to `×10`, retrigger adds `+5` spins, final Free Spin credits accumulated `totalWin` once and opens the Free Spins summary dialog.
    - Reload mid-Free-Spins (simulated by unmounting and remounting `TimberRush` with persisted `localStorage` state at a non-default bet such as `50`—both mid-Feature with spins remaining and mid-final-Free-Spin with `remainingSpins === 0`, including a `<StrictMode>` mount test): syncs UI `bet` radio and `PaytableDialog` to `50`, credits `totalWin` exactly once under `<StrictMode>`, and clears storage cleanly without losing or duplicating money.
    - Free Spins summary dismissal: closing via `Continue`, `Escape`, or backdrop click restores focus to `Spin` when enabled, and falls back to `Add money` (not `<body>`) when `balance < bet` leaves `Spin` disabled.
    - Reduced-motion (`prefers-reduced-motion: reduce`): settles in `150ms` without rendering multi-symbol reel strips.
    - Paytable dialog: opens, displays symbol payouts at current bet, Free Spins rules, and all 10 Payline labels, closes cleanly.
    - Insufficient-funds flow: disables `Spin` in base game when `balance < bet`, opens `SettingsDialog` via `Add money`, and re-enables `Spin` after top-up.
  - `src/router.test.tsx` (update): verify Timber Rush card in Lobby and lazy-loading `/games/timber-rush`.
- **Local Deployment Check:** run `npm ci && npm run build && npm run preview`. Assert `http://localhost:4173/` and `http://localhost:4173/games/timber-rush` return HTTP 200 and render without console/page errors.
- **Web / HTTP Gateway Verification (`playwright-cli`):** run against `http://localhost:4173/` and `http://localhost:4173/games/timber-rush` with cleared `localStorage`:
  1. **Lobby & lazy route:** Open `/`, assert Timber Rush card is visible, click it, assert `/games/timber-rush` loads the 5×3 grid inside `AppShell`. Capture screenshots at `1280px`, `375px`, and `320px` (assert zero horizontal overflow).
  2. **Spin, Wilds & Win Highlights:** Inject a deterministic `crypto.getRandomValues` seed producing a Payline win with Wild substitution, click `Spin`, assert bet deducted & button disabled (`Spinning…`), wait ~1.1s for settle, assert winning cells highlighted, SVG `<polyline>` overlay rendered, and Balance credited accurately.
  3. **Free Spins trigger, multiplier & reload safety:** Inject a deterministic seed triggering 3 Scatters, spin to enter Free Spins, assert Free Spins HUD (`8 left`, `×1`), play a Free Spin (assert Balance does NOT decrease), reload the page mid-Free-Spins, assert remaining Free Spins, multiplier, and Feature win persist with zero lost/duplicated Balance, finish remaining spins, and assert summary dialog + single Wallet credit.
  4. **Paytable dialog:** Click `Paytable`, assert symbol table, Free Spins rules, and 10 Payline diagrams render at `1280px` and `320px` with no horizontal overflow; press Escape and verify focus returns to `Paytable`.
  5. **Insufficient funds & keyboard/reduced-motion:** Set `localStorage['lejuhas-wallet']` to balance `5`, reload `/games/timber-rush`, assert `Spin` disabled and `Add money` opens Settings; verify keyboard Tab focus rings and `prefers-reduced-motion: reduce` quick settle.
- **Mobile App Flow Verification (`maestro`):** n/a (not selected)
- **Hyper-V Lab Verification (`hyperv-lab`):** n/a (not selected)
- **Manual Verification:** Visually inspect custom SVG forest symbols and wood-carved card tiles at 320px/375px/1280px for contrast, legibility, and zero layout shift during spin and Free Spins transitions.

## Out of Scope

- Backend persistence, accounts, real money, or multiplayer (ADR 0001).
- Sound effects, auto-spin, turbo/quick-stop, buy-bonus button, or session spin history (separate v2 tickets).
- PixiJS or Canvas reel rendering (stays plain CSS + inline SVG per ADR 0001).
- Changes to Slot Machine's existing math, weights, or UI beyond importing `createRng`/`createRandomSeed` from `src/lib/rng.ts`.

## Further Notes

- Glossary: `Wild` -> A special slot symbol that substitutes for any regular paying symbol to complete or extend a winning Payline. It does not substitute for a Scatter.
- Glossary: `Scatter` -> A special slot symbol that pays anywhere on the reels as a multiple of the total Bet, regardless of Paylines, and can trigger a Feature.
- Glossary: `Feature` -> A bonus mode triggered during a Game that plays under special rules—such as multipliers or retriggers—until it finishes.
- Glossary: `Free Spins` -> A Feature of complimentary Spins played at the triggering Bet without deducting from the Balance. Wins earned across Free Spins are paid to the Wallet.
- Decided: Shared RNG extraction -> move `createRng` and `createRandomSeed` to `src/lib/rng.ts` and re-export from `src/games/slot-machine/math.ts` (satisfies #12 no-duplication rule without breaking existing Slot Machine imports).
- Decided: Integer paytable multipliers & weights -> all 3×/4×/5× and Scatter multipliers are positive integers (`>= 1`) with weights totaling 109 (required because `Wallet.credit` enforces integer amounts even at `bet = 1`; verified across 3 seeds × 1,000,000 rounds at 94.54% / 95.14% / 95.62% RTP, centered cleanly in the 94%–97% band with ~24.3% base hit rate and ~1.01% Free Spins trigger rate).
- Decided: Scatter cap per reel -> allow at most 1 Scatter per column during `generateGrid` (standard 5×3 video-slot convention; guarantees Scatter count is strictly `0..5` matching the 3/4/5 Scatter table cleanly).
- Decided: Wild substitution tie-breaker -> on a Payline where both a pure-Wild prefix win and a Wild-substituted regular win exist, award the higher payout, preferring pure-Wild on a tie (implements "best win per line" unambiguously).
- Decided: Progressive multiplier timing in Free Spins -> each Wild landing on the 5×3 grid during a Free Spin increments the multiplier by `+1` (capped at `×10`) and applies to all wins (Payline and Scatter) on that spin and subsequent Free Spins in the Feature (maximizes player clarity and matches "each time a Wild lands").
- Decided: Free Spins retrigger rule -> any 3, 4, or 5 Scatters landing during Free Spins add `+5` Free Spins and still pay the Scatter win multiplied by the active Feature multiplier (handles 4–5 Scatters during Free Spins cleanly instead of ignoring them).
- Decided: Reload mid-Free-Spins policy -> persist active Free Spins state to `localStorage` (`lejuhas-timber-rush-feature`) immediately on Free Spin start and credit accumulated `totalWin` to `Wallet` once when the Feature completes, removing the key synchronously (prevents losing earned Feature wins on reload while guaranteeing zero duplication and zero mid-spin re-roll exploits).
- Decided: Free Spins end summary -> present in a native `<dialog>` modal alongside a `role="status"` live-region update (matches `SettingsDialog` and `PaytableDialog`, handles focus restoration and Escape natively, and prevents accidental base-game spins before seeing the Feature total).
- Decided: Symbol visuals -> inline SVG icons for forest highs, Wild, and Scatter plus wood-carved styled typography for `J`/`Q`/`K`/`A` (distinctive lumberjack identity with zero external asset requests and sharp scaling at 320px–1280px).
- Spec review round 1: all 4 findings accepted and fixed (ref-guarded `<StrictMode>`-safe mount hydration & settlement + `<StrictMode>` unit test; sync UI `bet` and `PaytableDialog` to `PersistedFeatureState.bet` on reload; handle summary `<dialog>` cleanup and focus fallback in `onClose` covering `Continue`, `Escape`, and backdrop click; derive `<polyline points>` dynamically from `win.positions` via `getPaylineSvgPoints` so 3×/4× overlays match highlighted cells); none rejected.
