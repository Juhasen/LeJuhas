# Gold Vault: Hold-and-Win Slot

Issue: #15

## Problem Statement

LeJuhas v1 shipped with only a single 3×3 classic Slot Machine (`src/games/slot-machine/`). As part of the v2 casino expansion (#12), the app needs a second slot game—**Gold Vault**—featuring a 5×3, 20-payline bank-heist base game, a **Hold-and-Win** **Coin** **Respin** bonus (**Vault Bonus**), and four **Fixed Jackpots**, while extracting the seedable RNG into a shared library so games never duplicate RNG code.

## Solution

Add a self-contained **Game** module under `src/games/gold-vault/` registered in `src/games/registry.ts` with a lazy route at `/games/gold-vault` and a Lobby card. Extract `createRng` and `createRandomSeed` from `src/games/slot-machine/math.ts` into `src/lib/rng.ts` (re-exporting from `slot-machine/math.ts` for backwards compatibility). Implement pure, deterministic base-game and **Hold-and-Win** state-machine math (`spin`, `startBonus`, `respin`) tuned to ~95.4% theoretical RTP (inside the 94%–97% band) and ~1 in 144 Spins bonus frequency (inside 1 in 100 to 1 in 200), paired with an accessible, responsive bank-heist UI displaying the **Fixed Jackpot** ladder in the active currency, distinct **Vault Bonus** state, and a bonus end summary.

## User Stories

1. **As a player**, I want to launch Gold Vault from the Lobby (or directly at `/games/gold-vault`) so that I can play a 5×3, 20-payline bank-heist slot without loading its code until needed.
2. **As a player**, I want to see the Mini, Minor, Major, and Grand Fixed Jackpot amounts above the reels in my selected currency and scaled to my current Bet so that I always know what I am playing for.
3. **As a player**, I want landing 6 or more Coins in one Spin to launch the Vault Bonus with locked Coins, 3 Respins that reset to 3 on each new Coin, a running total, and a clear end summary (including the Grand jackpot for filling all 15 cells) so that the bonus feels distinct and rewarding.
4. **As a player**, I want my Balance debited on Spin start, wins credited on resolution, and insufficient-balance prompts to open Settings so that play money stays consistent with the Wallet.
5. **As a keyboard or reduced-motion user**, I want full keyboard operation, visible focus, screen-reader status announcements, reduced-motion support, and clean layouts at 320 / 375 / 1280 px.

## Repo facts

- **Build / test / lint / format:** `npm run build` (`tsc -b && vite build`), `npm test` (`vitest run`), `npm run lint` (`eslint .`), `npm run format:check` (`prettier --check .`), `npm run format` (`prettier --write .`). Node >= 24 (`.nvmrc`).
- **Start / redeploy / health check:** `npm run dev` serves `http://localhost:5173/`; `npm run preview` serves production build at `http://localhost:4173/`. No backend or env vars (ADR 0001).
- **Relevant files and interfaces:**
  - `src/games/registry.ts` (`GameDefinition`, `GAMES`) and `src/router.tsx` (maps `GAMES` to lazy `games/${game.slug}` routes inside `AppShell`).
  - `src/views/Lobby.tsx` (renders `GAMES` cards).
  - `src/wallet/walletStore.ts` (`useWallet`: `balance`, `currency`, `withdraw`, `credit`; requires positive integer amounts).
  - `src/lib/formatBalance.ts` (`formatBalance(amount, currency)` for `PLN`/`EUR`/`USD`).
  - `src/shell/shellContext.ts` (`AppShellContext.openSettings` via `useOutletContext`).
  - `src/games/slot-machine/math.ts` (current home of `createRng`, `createRandomSeed`), `SlotMachine.tsx`, `PaytableDialog.tsx`, `reelAnimation.ts`, `SlotMachine.test.tsx`.
  - `src/index.css` (global CSS custom properties `--bg`, `--surface`, `--border`, `--accent`, `--text`, `--text-muted`, `--danger`, and `.slot*`/`.paytable*` patterns).
- **Decisions already made:** ADR 0001 (frontend-only Vite + React 19 + TS + React Router v8 + Zustand + plain CSS + Vitest/RTL). `GLOSSARY.md` defines Lobby, Game, Wallet, Balance, Spin, Bet, Payline, Coin, Hold-and-Win, Respin, Fixed Jackpot.
- **Stack packages:** Web Frontend (`frontend-design`, `accessibility`).

## Implementation Decisions

### 1. Shared RNG Extraction (`src/lib/rng.ts`)
- Move `createRng(seed: number): () => number` (Mulberry32) and `createRandomSeed(): number` (`crypto.getRandomValues`) from `src/games/slot-machine/math.ts` into `src/lib/rng.ts`.
- Re-export `createRng` and `createRandomSeed` from `src/games/slot-machine/math.ts` so existing `slot-machine` imports and `src/games/slot-machine/math.test.ts` remain green without churn.
- Add `src/lib/rng.test.ts` covering determinism, range `[0, 1)`, seed divergence, and `createRandomSeed` uint32 bounds.

### 2. Game Registration & Lazy Routing (`src/games/gold-vault/index.ts`, `src/games/registry.ts`)
- Export `goldVaultGame: GameDefinition`:
  - `slug: 'gold-vault'`
  - `name: 'Gold Vault'`
  - `description: '5×3 hold-and-win · 20 paylines · 4 fixed jackpots'`
  - `lazy: async () => { const { GoldVault } = await import('./GoldVault.tsx'); return { Component: GoldVault }; }`
- Append `goldVaultGame` to `GAMES` in `src/games/registry.ts`. `src/router.tsx` and `src/views/Lobby.tsx` automatically expose `/games/gold-vault` and the Lobby card.

### 3. Pure Math & State Machine (`src/games/gold-vault/math.ts`)

#### Constants & Types
- Grid: `GRID_ROWS = 3`, `GRID_COLS = 5`, `GRID_CELLS = 15`.
- Bets: `BET_PRESETS = [1, 5, 10, 25, 50] as const`, `DEFAULT_BET = 10` (all positive integers; every payout is an integer multiple of `bet` so `useWallet.credit` always receives a positive integer).
- **Fixed Jackpots** (`JACKPOTS`):
  - `mini`: label `'Mini'`, multiplier `20`
  - `minor`: label `'Minor'`, multiplier `50`
  - `major`: label `'Major'`, multiplier `250`
  - `grand`: label `'Grand'`, multiplier `1000` (awarded exclusively for filling all 15 cells in **Vault Bonus**)
- **Regular Symbols** (8 bank-heist symbols, total regular weight = `105`) + **Coin** (`weight = 15`, total cell weight = `120`, so `P(Coin) = 15/120 = 0.125`):

| ID | Label | Glyph | Weight | 3× | 4× | 5× |
| --- | --- | --- | --- | --- | --- | --- |
| `j` | Jack | `J` | 18 | 1 | 2 | 5 |
| `q` | Queen | `Q` | 17 | 1 | 3 | 6 |
| `k` | King | `K` | 16 | 1 | 4 | 8 |
| `a` | Ace | `A` | 15 | 2 | 5 | 12 |
| `cash` | Cash Stack | `💵` | 13 | 3 | 8 | 20 |
| `key` | Vault Key | `🔑` | 11 | 4 | 12 | 35 |
| `bag` | Loot Bag | `💰` | 9 | 6 | 20 | 60 |
| `diamond` | Vault Diamond | `💎` | 6 | 10 | 40 | 150 |
| `coin` | Gold Coin | `🪙` | 15 | — | — | — |

- **Coin Value Table** (`COIN_VALUES`, total weight = `1000`, mean = `4.595×` Bet):
  - Cash multipliers: `1×` (300), `2×` (260), `3×` (160), `5×` (110), `8×` (65), `10×` (45), `15×` (25), `25×` (12).
  - Jackpot Coins: `mini` `20×` (15), `minor` `50×` (6), `major` `250×` (2).
  - Each `CoinValue` is `{ kind: 'cash'; multiplier: number } | { kind: 'jackpot'; jackpot: 'mini' | 'minor' | 'major'; multiplier: number }`.
- **20 Fixed Paylines** (`PAYLINES`, 5 positions `[row, col]` for `col = 0..4`), standard 5×3 patterns:
  1. Middle `[1,1,1,1,1]`
  2. Top `[0,0,0,0,0]`
  3. Bottom `[2,2,2,2,2]`
  4. V `[0,1,2,1,0]`
  5. Inverted V `[2,1,0,1,2]`
  6. Top-mid step `[0,0,1,2,2]`
  7. Bottom-mid step `[2,2,1,0,0]`
  8. Mid-top-mid `[1,0,0,0,1]`
  9. Mid-bottom-mid `[1,2,2,2,1]`
  10. Top-mid-top `[0,1,0,1,0]`
  11. Bottom-mid-bottom `[2,1,2,1,2]`
  12. Mid-top-bottom `[1,0,1,2,1]`
  13. Mid-bottom-top `[1,2,1,0,1]`
  14. Arch `[1,0,0,1,2]`
  15. Valley `[1,2,2,1,0]`
  16. Crown `[0,1,1,1,0]`
  17. Bowl `[2,1,1,1,2]`
  18. Zigzag down `[0,0,1,0,0]`
  19. Zigzag up `[2,2,1,2,2]`
  20. Bolt `[0,2,1,2,0]`
- **Payline Evaluation** (`evaluatePaylines(grid, bet)`):
  - Left-to-right starting at column 0. If `grid[r0][0]` is a `coin`, that payline has no regular win.
  - Count contiguous matching cells (`count = 1..5`). If `count >= 3`, pay `bet * symbol.payouts[count]` and record `positions` for the `count` winning cells.
- **Trigger & Respin Parameters**:
  - `BONUS_TRIGGER_COINS = 6` -> exact binomial trigger probability `P(X >= 6 | n=15, p=0.125) = 0.6964%` (**1 in 143.6 Spins**).
  - `INITIAL_RESPINS = 3`.
  - `RESPIN_COIN_PROBABILITY = 0.0685` per empty cell per Respin.
  - Analytical expectation: Base game RTP = `58.57%`, Vault Bonus RTP = `36.87%` (average `9.45` locked Coins, `P(Grand | bonus) = 0.95%`), **Total theoretical RTP = `95.44%`** (centered in the 94%–97% band).

#### Pure Functions
- `spin(bet: number, rng: () => number): BaseSpinResult`:
  - Validates `bet` is a positive integer (throws `RangeError` otherwise).
  - Generates 5×3 `Grid` where each cell is `{ kind: 'symbol'; symbol: RegularSymbolId } | { kind: 'coin'; coin: CoinValue }`.
  - Evaluates `wins = evaluatePaylines(grid, bet)`, `basePayout = sum(wins)`, `coinCount`, and `triggersBonus = coinCount >= BONUS_TRIGGER_COINS`.
- `startBonus(grid: Grid, bet: number): BonusState`:
  - Validates `bet` is a positive integer and `grid` contains at least `BONUS_TRIGGER_COINS` Coins (throws `RangeError` if fewer than 6 Coins).
  - Builds a 5×3 `BonusGrid` containing `CoinValue | null` (locked Coins kept in their exact `[row, col]` cells, all regular symbols cleared to `null`).
  - Sets `respinsLeft = 3` unless all 15 cells are already Coins (`filledCount === 15`), in which case `respinsLeft = 0`, `status = 'ended'`, `grandAwarded = true`, and `totalPayout = coinSum + bet * JACKPOTS.grand.multiplier`.
  - Tracks `bet`, `grid`, `respinsLeft`, `filledCount`, `coinPayout`, `grandAwarded`, `totalPayout`, `status: 'active' | 'ended'`, `lastNewCells: readonly (readonly [number, number])[]`, and `respinCount: number`.
- `respin(state: BonusState, rng: () => number): BonusState`:
  - If `state.status === 'ended'`, returns `state` unchanged (idempotent guard).
  - For each `null` cell in row-major order, draws `rng()`; if `< RESPIN_COIN_PROBABILITY`, locks a newly rolled `CoinValue` (drawn via `pickCoinValue(rng)`) in that cell and records its `[row, col]` in `lastNewCells`.
  - Updates `filledCount` and `coinPayout`.
  - Transition rules:
    - If `filledCount === 15`: `status = 'ended'`, `respinsLeft = 0`, `grandAwarded = true`, `totalPayout = coinPayout + bet * JACKPOTS.grand.multiplier`.
    - Else if `lastNewCells.length > 0`: `respinsLeft = 3`, `status = 'active'`, `grandAwarded = false`, `totalPayout = coinPayout`.
    - Else: `respinsLeft = state.respinsLeft - 1`; if `respinsLeft === 0`, `status = 'ended'`, else `status = 'active'`.
- `playFullRound(bet: number, rng: () => number)`: helper used by the Monte Carlo test (runs `spin`, and if `triggersBonus`, loops `respin` from `startBonus` until `status === 'ended'`, returning `{ totalPayout, triggeredBonus, grandAwarded }`).

### 4. Animation & Helpers (`src/games/gold-vault/reelAnimation.ts`)
- Mirror `slot-machine/reelAnimation.ts` for 5 columns:
  - `REEL_DURATIONS_MS = [500, 620, 740, 860, 980] as const`
  - `RESPIN_DURATION_MS = 420`
  - `REDUCED_MOTION_SPIN_MS = 150`
  - `REEL_FILLER_COUNTS = [5, 7, 9, 11, 13] as const`
  - `buildReelStrip`, `getWinningCellKeys`, and `getPaylineSvgPoints(positions: readonly (readonly [number, number])[]): string` (computes SVG `<polyline>` points across `viewBox="0 0 500 300"` with cell centers at `x = col * 100 + 50`, `y = row * 100 + 50` from `win.positions`, so 3×/4× wins highlight only the matching cells and never cross dimmed columns).

### 5. UI Components & Styling (`src/games/gold-vault/GoldVault.tsx`, `PaytableDialog.tsx`, `src/index.css`)
- **Component Props (`GoldVaultProps`)**:
  - `createSpinRng?: () => () => number` (defaults to `() => createRng(createRandomSeed())`; called once per base `Spin` and once per `Respin`)
  - `onOpenSettings?: () => void` (falls back to `useOutletContext<AppShellContext | null>()?.openSettings`)
  - `reelDurationsMs?: readonly [number, number, number, number, number]`
  - `respinDurationMs?: number`
- **Visual Design (`frontend-design` + `accessibility`)**:
  - Header: `Back to Lobby` link, `<h1>Gold Vault</h1>`, `Paytable` button (`aria-haspopup="dialog"`).
  - **Jackpot Ladder** above the reels: `<section aria-label="Fixed jackpots">` displaying `Grand`, `Major`, `Minor`, `Mini` with currency values `formatBalance(bet * mult, currency)` (`tabular-nums`). Responsive 2×2 grid on narrow mobile (`320px`/`375px`), 4 columns on wider viewports (`>= 34rem`). Active tier highlights when won in Vault Bonus.
  - **Coin Cell Presentation (Base Reels & Vault Bonus)**:
    - Coin cells use the same minted gold badge presentation in both base reels and Vault Bonus: displaying either `<multiplier>×` (with accessible formatted value in `.visually-hidden`) or `<MINI|MINOR|MAJOR>` jackpot label. In Vault Bonus, locked Coins add locked frame styling.
  - **Vault Bonus Visual State**:
    - Distinct `.vault--bonus` frame styling (metallic vault border + gold glow accent).
    - Bonus HUD bar above the grid showing `Respins left: <N>`, `Locked Coins: <K>/15`, and `Bonus total: <formatted>`.
    - Empty cells render as recessed dark vault slots containing `<span className="visually-hidden">Empty slot</span>` (no `aria-label` on generic `div`).
    - **Bonus End Summary**: Whenever `bonus.status === 'ended'` is entered (either on an immediate 15-Coin base-spin settle or on a respin settle), credit `bonus.totalPayout` to `useWallet` once, hide the `Respin` button (keeping `Spin` hidden and Bet locked), and render a clear summary panel (`role="region" aria-label="Vault Bonus summary"`) listing locked Coins count (`<K>/15`), Coin subtotal, `Grand Jackpot` line when `grandAwarded`, total bonus win in current currency, and a `Continue` button that clears bonus mode back to base reels.
  - **Wallet & Lifecycle Safety**:
    - Base Spin: `withdraw(bet)` on click; if `!== 'ok'`, abort. Immediately after `spin()` (and `startBonus()` if `triggersBonus`), set `pendingPayoutRef` to `result.basePayout + (initialBonus ? initialBonus.totalPayout : 0)`. On base Spin settle: credit `result.basePayout` (if `> 0`) and subtract it from `pendingPayoutRef`. If `triggersBonus`, enter Vault Bonus: if `initialBonus.status === 'ended'` (immediate 15-Coin trigger), immediately credit `initialBonus.totalPayout` and zero `pendingPayoutRef`; otherwise keep `bet` locked, replace `Spin` with `Respin`, and retain `initialBonus.coinPayout` in `pendingPayoutRef`.
    - Respin: does not call `withdraw`. Calls `createSpinRng()` once and runs `respin(bonus, rng)`, immediately updating `pendingPayoutRef` to `nextBonus.totalPayout`. On respin settle, if `nextBonus.status === 'ended'`, credit `nextBonus.totalPayout` once and zero `pendingPayoutRef`.
    - Unmount safety: `useEffect` cleanup clears active timers and, if `pendingPayoutRef.current > 0`, credits it once and zeroes `pendingPayoutRef`—protecting base payouts, triggering locked Coins, newly rolled mid-respin Coins, and mid-respin/immediate Grand awards without double-crediting.
    - Insufficient funds: disabled `Spin` button + `Not enough balance for this bet.` status + `Add money` button invoking `openSettings` (suppressed while spinning or in Vault Bonus).
  - **Accessibility & Responsive Polish**:
    - Native `<button>`, `<fieldset>`, `<input type="radio">`, `<dialog>`; ≥44×44px interactive targets; visible `:focus-visible` outlines.
    - `role="status"` live region announcing base spin results, Vault Bonus trigger, each Respin outcome (new Coins, Respins remaining, running total), and Vault Bonus end summary, using `.visually-hidden` spin/respin sequence prefix so repeated identical outcomes announce.
    - `@media (prefers-reduced-motion: reduce)` disables strip/pop animations and uses `REDUCED_MOTION_SPIN_MS`.
    - Layout verified at `320px`, `375px`, and `1280px` with zero horizontal overflow (`max-width: 38rem` container, fluid 5-column grid using `minmax(0, 1fr)`).
- **Paytable Dialog (`src/games/gold-vault/PaytableDialog.tsx`)**:
  - Uses native `<dialog>` matching `slot-machine/PaytableDialog.tsx`.
  - Shows: (1) Fixed Jackpots table at current Bet & currency, (2) 8 regular symbols with 3×, 4×, 5× multipliers and payouts at current Bet, (3) Vault Bonus & Coin rules, and (4) 20 payline 5×3 mini-grids.

## Testing Decisions

- **Validation platforms:** web
- **Unit / Integration Tests**:
  - Command: `npm test` (`vitest run`), plus `npm run lint`, `npm run format:check`, and `npm run build`.
  - **Seam 1 — Shared RNG (`src/lib/rng.test.ts`)**: prior art `src/games/slot-machine/math.test.ts`. Verifies `createRng` determinism, `[0, 1)` bounds, seed divergence, and `createRandomSeed` uint32 output.
  - **Seam 2 — Gold Vault Math & State Machine (`src/games/gold-vault/math.test.ts`)**: prior art `src/games/slot-machine/math.test.ts`. Covers:
    - 5×3 grid generation, 20 paylines (3×/4×/5× left-to-right wins, Coins blocking paylines, multi-line sums, linear bet scaling, `RangeError` on invalid bet).
    - `startBonus`: rejects `< 6` Coins, preserves locked Coin positions and clears non-Coins, sets `respinsLeft = 3`, handles immediate 15-Coin full grid paying Grand.
    - `respin`: resets `respinsLeft` to `3` when >= 1 new Coin lands, decrements `respinsLeft` when 0 Coins land, ends bonus at `0` respins with sum of locked Coins (no Grand), ends bonus immediately on 15/15 filled cells and adds Grand (`1000 × bet`), idempotent when called on ended state.
    - **Monte Carlo RTP & Trigger Rate test** (`1_000_000` seeded rounds via `playFullRound`): asserts `0.94 <= rtp <= 0.97`, asserts bonus trigger frequency is between `1/200` (`0.005`) and `1/100` (`0.010`), and logs/reports the observed RTP and trigger rate (e.g. `1 in N Spins`).
  - **Seam 3 — Gold Vault Component (`src/games/gold-vault/GoldVault.test.tsx`)**: prior art `src/games/slot-machine/SlotMachine.test.tsx`. Uses `createSpinRng` prop seam (called once per base Spin and once per Respin) to test:
    - Initial 5×3 grid, base-game Coin badges, Jackpot ladder formatted in current currency and updating with Bet and Currency changes.
    - Base win/loss Wallet debit/credit, spin lock, 3×/4×/5× SVG polyline span matching only winning cells, Paytable dialog, insufficient funds + Settings dialog flow, unmount payout safety (mid-base-spin including triggering spin, mid-bonus, and mid-respin), `prefers-reduced-motion`.
    - Full Vault Bonus UI flow: 6+ Coins enters bonus visual state (locked Coins, Respins counter, running total), landing a Coin resets Respins to 3, 0 Respins hides Respin, shows clear end summary and credits Wallet once, immediate 15-Coin base trigger and 15/15 respin completion both award Grand, hide Respin, credit Wallet once, and show Grand in summary, `Continue` returns to base reels.
  - **Seam 4 — Router & Lobby (`src/router.test.tsx`)**: extend existing router tests to assert Gold Vault appears in Lobby and lazy-loads at `/games/gold-vault` inside `AppShell`.
- **Local Deployment Check**: Start dev server (`npm run dev` on `http://localhost:5173/`) or preview (`npm run preview` on `http://localhost:4173/`), verify HTTP 200 on `/` and `/games/gold-vault` with zero console/page errors.
- **Web / HTTP Gateway Verification (`playwright-cli`)**:
  - Open `/` (Lobby), confirm `Gold Vault` card is visible and click through to `/games/gold-vault` (lazy load verified).
  - Verify Jackpot ladder displays Mini/Minor/Major/Grand in current currency above the 5×3 reels, updates when switching Bet preset and when changing currency in Settings.
  - Play base spins (including keyboard Tab + Enter/Space), open and close Paytable dialog.
  - Trigger/verify responsive layout at `320×568`, `375×812`, and `1280×800` with zero horizontal overflow, visible focus rings, and `prefers-reduced-motion: reduce`.
  - Verify insufficient-balance state disables Spin and opens Settings via `Add money`.
- **Mobile App Flow Verification (`maestro`)**: `n/a (not selected)`
- **Hyper-V Lab Verification (`hyperv-lab`)**: `n/a (not selected)`
- **Manual Verification**: Inspect visual hierarchy of the Jackpot ladder, 5×3 Coin medallions, Vault Bonus locked state, and Bonus End Summary in the browser at mobile and desktop widths; confirm no text truncation or overlapping labels.

## Out of Scope

- Other v2 games from parent #12 (including #13, #14, and #16–#22).
- Progressive/pooled jackpots, backend persistence, user accounts, multiplayer, or real money.
- Sound effects, autoplay/turbo spin modes, or UI languages other than English.
- Wild symbols or free-spin multipliers beyond the Hold-and-Win Vault Bonus.

## Further Notes

- External services: none (frontend-only SPA per ADR 0001).
- Glossary: `Coin` -> A special slot symbol that displays a cash multiplier of the **Bet** or a **Fixed Jackpot** label instead of paying on a **Payline**. Landing enough Coins in a single **Spin** triggers a **Hold-and-Win** bonus.
- Glossary: `Hold-and-Win` -> A slot bonus round where triggering **Coin** symbols lock on an otherwise empty grid for a set number of **Respins**, resetting the counter on each new Coin and paying the sum of all locked values when the round ends.
- Glossary: `Respin` -> A free reel turn inside a bonus round such as **Hold-and-Win** that does not deduct an additional **Bet** from the **Balance**.
- Glossary: `Fixed Jackpot` -> A named top prize equal to a fixed multiple of the current **Bet** (for example Mini, Minor, Major, or Grand), rather than a progressive pool.
- Decided: Where to place shared RNG (`createRng`, `createRandomSeed`) -> extract to `src/lib/rng.ts` and re-export from `src/games/slot-machine/math.ts` (follows #12 shared rule without duplicating RNG or breaking existing Slot Machine imports/tests).
- Decided: Base-game payline payout structure -> 20 fixed left-to-right paylines paying integer multiples of total Bet (1×–150× for 3/4/5 matching regular symbols) with no Wild symbol (guarantees exact integer payouts compatible with `useWallet.credit` at Bet = 1 and keeps math transparent to issue #15).
- Decided: Where the Grand jackpot can be won -> Grand (1 000×) is awarded exclusively for filling all 15 cells in Vault Bonus, while Mini (20×), Minor (50×), and Major (250×) can land directly on Coins (matches issue #15 wording and makes a full grid a distinct milestone).
- Decided: Vault Bonus Respin pacing -> player clicks/activates a `Respin` button for each respin rather than auto-advancing on a timer (keeps pacing under player control, ensures accessible screen-reader announcements, and makes UI tests deterministic).
- Decided: Simultaneous base-game payline wins and 6+ Coins on one Spin -> base-game payline wins credit when the base Spin settles and Vault Bonus credits when the bonus ends (prevents conflating base and bonus totals and keeps unmount settlement unambiguous).
- Decided: Unmount mid-spin, mid-bonus, or mid-respin -> track full unsettled payout in `pendingPayoutRef` across all states (base payout + initial bonus `totalPayout` on a triggering base spin, updated to `nextBonus.totalPayout` immediately when `respin()` runs, reduced/zeroed immediately on credit) and credit any remainder once on unmount without double-crediting (matches `SlotMachine`'s Wallet safety invariant and protects newly rolled Coins and Grand wins).
- Decided: Component test seam -> expose optional `createSpinRng` (invoked once per base Spin and once per Respin), `onOpenSettings`, `reelDurationsMs`, and `respinDurationMs` props on `GoldVault` (reuses `SlotMachineProps` prior art for deterministic multi-step tests without mocking globals).
