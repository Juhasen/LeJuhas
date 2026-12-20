# Mines: 5x5 reveal-and-cash-out game

Issue: #21

## Problem Statement

The Lobby has one Game, the Slot Machine. There is no Game where the player makes decisions mid-round. Mines adds one: a 5x5 grid hides Gems and Mines, the player reveals Tiles and chooses when to Cash out.

## Solution

Add a `mines` Game under `src/games/mines/`, registered in `src/games/registry.ts` so it appears in the Lobby and loads lazily at `/games/mines`.

- `math.ts`: pure, seedable Round math (exact Multiplier from combinations, Mine placement, payout).
- `roundStore.ts`: a small Zustand store, persisted to `localStorage` next to the Wallet, holding the one active Round.
- `Mines.tsx`: the view (Bet and Mine count controls, 5x5 grid, Cash out, Pick random tile, live status).

The Bet leaves the Balance through `useWallet.withdraw` when the Round starts. A Cash out pays through `useWallet.credit`. A Mine hit pays nothing.

## User Stories

1. **As a player**, I want to open Mines from the Lobby so that I can play a second Game.
2. **As a player**, I want to pick a Bet and 1 to 24 Mines before the Round so that I control my risk.
3. **As a player**, I want each revealed Gem to show the next Multiplier and the current Cash out value so that I can decide whether to continue.
4. **As a player**, I want to Cash out at any time after the first Gem so that I keep my winnings.
5. **As a player**, I want a Mine hit to reveal the full board so that I see where the Mines were.
6. **As a player**, I want a "Pick random tile" button so that I can play without choosing.
7. **As a player**, I want an unfinished Round to survive a page reload so that I do not lose my Bet by refreshing.
8. **As a keyboard or screen reader user**, I want to play the whole grid with arrow keys and Enter, with results announced, so that the Game is accessible.
9. **As a player**, I want the Game to be fair: Mine positions are fixed at Round start and the RTP is 97% for every Mine count.

## Repo facts

- **Build / test / lint / format:** `npm run build` (`tsc -b && vite build`), `npm test` (`vitest run`), `npm run lint`, `npm run format:check` (`npm run format` to fix). Node 24.
- **Start / redeploy / health check:** `npm run dev` (Vite, default `http://localhost:5173`); `npm run preview` after build. No env vars, no backend. Health: `/` renders the Lobby, `/games/mines` renders the Game.
- **Relevant files and interfaces:**
  - `src/games/registry.ts`: `GameDefinition { slug, name, description, lazy }`, `GAMES` array. `src/games/slot-machine/index.ts` is the pattern (`lazy` dynamic-imports the view and returns `{ Component }`).
  - `src/router.tsx`: builds lazy routes from `GAMES`; unknown slugs fall to `NotFound`. No change needed.
  - `src/views/Lobby.tsx`: renders cards from `GAMES`. No change needed.
  - `src/wallet/walletStore.ts`: `useWallet` with `withdraw(n)` (`'ok' | 'invalid' | 'insufficient'`), `credit(n)`, integer-only amounts, `balance`, `currency`. Persist key `lejuhas-wallet`.
  - `src/games/slot-machine/math.ts`: `createRng(seed)` (Mulberry32) and `createRandomSeed()`. Both move to `src/lib/rng.ts`.
  - `src/games/slot-machine/SlotMachine.tsx`: pattern for header (`Back to Lobby`), bet presets, insufficient-funds prompt with `Add money` calling `onOpenSettings` or the outlet context's `openSettings`, `formatBalance`.
  - `src/shell/shellContext.ts`: `AppShellContext { openSettings }`.
  - `src/index.css`: global CSS with custom properties; slot styles use a `.slot__*` BEM prefix.
  - Tests: `src/games/slot-machine/math.test.ts`, `SlotMachine.test.tsx`, `src/wallet/walletStore.test.ts`, `src/router.test.tsx`.
- **Decisions already made:** `docs/adr/0001-v1-frontend-stack.md` (frontend only, Zustand with `localStorage`, plain CSS, Vitest + RTL, pure Game math unit tested). `GLOSSARY.md` (Game, Wallet, Balance, Bet; this change adds Round, Tile, Gem, Mine, Multiplier, Cash out). Games touch the Balance only through the Wallet. The Wallet holds integers only.
- **Stack packages:** `frontend-design`, `web-quality-skills:accessibility` (Web Frontend core).

## Implementation Decisions

### RNG move

Move `createRng` and `createRandomSeed` from `src/games/slot-machine/math.ts` to new `src/lib/rng.ts`. `slot-machine/math.ts` imports them from `src/lib/rng.ts` and does not re-export them. Update every other importer: `SlotMachine.tsx`, `reelAnimation.test.ts` and `math.test.ts` (grep shows no other users; `reelAnimation.ts` and `PaytableDialog.tsx` do not import them). The `createRng` and `createRandomSeed` tests in `slot-machine/math.test.ts` move to new `src/lib/rng.test.ts`. Behavior is unchanged. This avoids Mines importing slot internals.

### `src/games/mines/math.ts` (pure)

- Constants: `GRID_SIZE = 5`, `TILE_COUNT = 25`, `MIN_MINES = 1`, `MAX_MINES = 24`, `DEFAULT_MINES = 3`, `RTP = 0.97`, `BET_PRESETS = [1, 5, 10, 25, 50]`, `DEFAULT_BET = 10` (deliberately duplicated from `slot-machine/math.ts`; each Game owns its Bet options and may diverge).
- `combinations(n, k): number`. Exact for n ≤ 25 (max C(25,12) = 5,200,300, well inside 2^53).
- `safePickProbability(mines, gems): number` = `C(25 - mines, gems) / C(25, gems)`. Throws `RangeError` for `mines` outside 1..24 or `gems` outside `0..25 - mines`.
- `multiplier(mines, gems): number` = `0.97 / safePickProbability`, computed as `(97 * C(25, gems)) / (100 * C(25 - mines, gems))` (one division, no accumulated float error). Same range checks.
- `payout(bet, mines, gems): number` = `Math.floor((bet * 97 * C(25, gems)) / (100 * C(25 - mines, gems)))`. Integer arithmetic until the final division, so no float drift at the floor. Wallet amounts are integers, so the payout is floored.
- `maxGems(mines) = 25 - mines`.
- `placeMines(mines, rng): number[]`: partial Fisher-Yates over indices 0..24 driven by `rng`, returning the first `mines` indices sorted ascending. Called once, at Round start.
- `isMine(round, index)`, `revealTile(round, index)` pure helpers that return the next Round state (`revealed` gains the index) and the outcome `'gem' | 'mine'`. They never read or move `mines`.

Round shape: `{ bet: number; mines: number; minePositions: readonly number[]; revealed: readonly number[] }`.

### `src/games/mines/roundStore.ts`

- `useMinesRound`: Zustand `persist` store, key `lejuhas-mines-round`, version 1. State: `round: Round | null`; actions `start(round)`, `reveal(index)`, `clear()`. `reveal(index)` is a no-op when there is no Round, the index is outside 0..24, or the Tile is already revealed (double click, Enter plus click, Pick random tile racing a click). It returns `'gem' | 'mine' | 'ignored'`.
- Only the active Round is persisted. A finished Round is cleared and exists only in component state for the final board display.
- `merge` validates the persisted value (bet is a positive integer, mines in 1..24, `minePositions` are `mines` distinct integers in 0..24, `revealed` are distinct integers in 0..24 and none is a Mine, revealed count < `25 - mines`). Anything invalid, or unparseable JSON, resets to `round: null`. Pattern: `walletStore.ts` (`merge` plus `onRehydrateStorage`).

### Round flow (`Mines.tsx`)

- Phases: `idle` (no Round), `playing` (active Round), `won` (Cashed out), `lost` (Mine hit). On `won` and `lost` the component keeps a local snapshot of the finished Round (`bet`, `mines`, `minePositions`, `revealed`, payout) taken just before `clear()`, and renders the full board from it until the player starts a new Round. The snapshot is component state only, not persisted. Reveal, Cash out and Pick random tile do nothing outside `playing`.
- Start: needs Bet ≤ Balance. Call `withdraw(bet)`; only if `'ok'`, draw `placeMines(mines, createRng(createRandomSeed()))` and call `start`. The Mines are decided here and never again.
- Reveal Tile: Gem → `reveal(index)`, status shows both the Multiplier after the Gems revealed so far (what Cash out pays) and the Multiplier after one more Gem (see Status strings). Mine → `clear()`, phase `lost`, full board shown, nothing credited.
- Revealing the last Gem (`25 - mines` revealed) cashes out automatically.
- Cash out: enabled only with ≥ 1 revealed Gem. Compute `payout`, `clear()` first, then `credit(payout)`, so a double click cannot pay twice. Phase `won`, full board shown. `payout ≥ bet` always holds for ≥ 1 Gem because every Multiplier at k ≥ 1 exceeds 1.
- Pick random tile: chooses uniformly among unrevealed Tiles with an injectable RNG (`createPickRng` prop, default `createRng(createRandomSeed())`). It never looks at Mine positions, and then reveals that Tile through the same path as a click.
- Controls (Bet presets, Mine count) are locked while `playing`. Mine count is a number input (`min=1`, `max=24`, `step=1`). On change it parses with `Number`; empty text or `NaN` keeps the current value, decimals are truncated with `Math.trunc`, and the result is clamped to 1..24. It shows the typed text while editing and snaps to the clamped value on blur. Bet uses the same preset radio group as the slot (`BET_PRESETS`).
- Insufficient funds: same prompt and `Add money` button as the Slot Machine (outlet context `openSettings`, or `onOpenSettings` prop).
- Unmounting or reloading mid-Round does nothing to the Wallet. On mount, an active Round in the store resumes as `playing`, with the Cash out and Mine count/Bet display taken from the Round.

### Status strings

With `k` revealed Gems, `m` Mines and Bet `b`, using `fmt(x) = x.toFixed(2)` and `formatBalance` for money:

- Round start: `Round started. Bet {b}, {m} mines.`
- After a Gem, `k < 25 - m` (k ≥ 1): `Gem. Multiplier {fmt(multiplier(m,k))}×, cash out {payout(b,m,k)}. Next gem: {fmt(multiplier(m,k+1))}×.`
- Cash out: `Cashed out {payout}.` Also used for the auto Cash out on the last Gem, which has no "Next gem" part: `Gem. All gems found. Cashed out {payout}.`
- Mine hit: `Mine. You lost {b}.`

The same values are shown visually as three readouts while `playing`: `Multiplier`, `Cash out`, `Next gem`. At k = 0, `Multiplier` and `Cash out` show `–` and `Next gem` shows `multiplier(m,1)`. There is no `Next gem` readout when the last Gem is revealed because the Round ends at once. `Mines.test.tsx` asserts these exact strings.

### Failure modes

- **Two tabs:** the persisted Round is also kept in memory per tab. The store listens for `storage` events on its key and calls `useMinesRound.persist.rehydrate()`, so tab B sees tab A's Cash out (`round: null`) and cannot pay it again. Before `credit`, Cash out re-reads the store (`useMinesRound.getState().round`) and aborts when the Round is gone or has no Gems. The remaining race (two tabs acting in the same millisecond) is accepted: play money, no backend.

### Accessibility

- The grid is `role="grid"` with 5 `role="row"` and 25 `role="gridcell"` containing a `<button>`. Roving tabindex: one Tile has `tabIndex=0`, the rest `-1`. Arrow keys move focus within the grid (stop at edges), Home/End go to row start/end. Tiles are native `<button>`s, so Enter and Space already fire `click`; the grid adds an `onKeyDown` for arrows, Home and End only, and no second Enter/Space handler (that would reveal twice).
- Tile `aria-label` gives position and state: `Row 2, column 3, hidden`, `…, gem`, `…, mine`. Tiles never use the `disabled` attribute (disabled buttons cannot take focus and would break roving tabindex). Revealed Tiles, and every Tile outside `playing`, get `aria-disabled="true"` and the click handler ignores them.
- One `role="status"` `aria-live="polite"` region announces: Round start, each Gem (`Gem. Multiplier 1.23×, cash out 12`), Cash out (`Cashed out 12`), and Mine hit (`Mine. You lost 10`). Not announced twice on reload.
- Gem and Mine are distinguished by glyph plus text, never by colour only. Respect `prefers-reduced-motion` (no flip animation).
- Focus returns to the first Tile when a Round starts.

### Lobby, route, styling

- `src/games/mines/index.ts` exports `minesGame` (`slug: 'mines'`, `name: 'Mines'`, `description: '5×5 grid · reveal gems, cash out any time'`, lazy import of `Mines.tsx`). Add it to `GAMES`.
- Styles go in `src/index.css`, `.mines__*` prefix, custom properties only. Grid must fit at 320px width.

### Edge cases

- `m = 24`: one Gem exists; the only safe Tile auto-cashes out at multiplier 24.25.
- Multiplier at 0 Gems is 0.97 and is shown only in the pure function and in the idle status; Cash out is not offered there.
- Wallet `credit` caps at `MAX_BALANCE`; that is accepted.
- Wallet `Reset` during a Round does not touch the Round.

## Testing Decisions

- **Validation platforms:** web
- **Unit / Integration Tests**: `npm test`, `npm run lint`, `npm run format:check`, `npm run build`. Highest seam is the rendered view with the stores; the pure math seam covers the numeric acceptance criteria.
  - `src/games/mines/math.test.ts` (new; prior art `src/games/slot-machine/math.test.ts`):
    - `multiplier` at k = 0 (0.97), k = 1 (`0.97 * 25 / (25 - m)`), k = max (`25 - m`) for m = 1 and m = 24; m = 24, k = 1 is 24.25.
    - For every m in 1..24 and every k in 0..25-m: `safePickProbability(m, k) * multiplier(m, k)` equals 0.97 within 1e-12, and `safePickProbability` equals the sequential product `∏ (25-m-i)/(25-i)`. This is the exact-RTP assertion (no Monte Carlo).
    - `payout` floors correctly and is ≥ bet for k ≥ 1; `RangeError` on invalid m or k.
    - `placeMines`: same seed gives same positions; `m` distinct indices in 0..24; result does not depend on any reveal input (signature takes only `mines` and `rng`).
    - `revealTile` never changes `minePositions`.
  - `src/test/setup.ts` (update): add `useMinesRound.setState({ round: null })` to the existing `afterEach` reset, before `localStorage.clear()`, so in-memory Rounds do not leak between tests.
  - `src/lib/rng.test.ts` (new): the `createRng` and `createRandomSeed` tests moved from `slot-machine/math.test.ts`.
  - `src/games/mines/roundStore.test.ts` (new; prior art `src/wallet/walletStore.test.ts`): `reveal` ignores revealed Tiles and a missing Round; round trips through `localStorage`; corrupt JSON, duplicate Mines, a revealed Mine, and wrong shape all reset to `null`.
  - `src/games/mines/Mines.test.tsx` (new; prior art `SlotMachine.test.tsx`, with seeded RNG injected via props or by pre-seeding `useMinesRound`):
    - Start deducts the Bet, locks controls; Gem shows next Multiplier and Cash out value; Cash out credits `payout` and reveals the board; Mine hit reveals the board and credits nothing; Cash out disabled at 0 Gems.
    - Last Gem auto-cashes out (m = 24).
    - Pick random tile reveals exactly one unrevealed Tile and works with an injected RNG.
    - Reload: unmount, save the raw `localStorage` value of `lejuhas-mines-round`, call `useMinesRound.setState({ round: null })` (this overwrites storage), write the saved value back, `await useMinesRound.persist.rehydrate()`, remount; state and Cash out value are intact and Cash out still pays.
    - Two-tab guard: Cash out in one render, then a `storage` event for the key rehydrates the other; a second Cash out does not credit again.
    - Double reveal: clicking a Tile twice, or Enter on a focused Tile, reveals once and announces once.
    - Mine count input: empty, `abc`, `2.7` and `99` end as the previous value, `2` and `24`.
    - Keyboard: arrow keys move focus, Enter reveals (via native button click); the live region (`role="status"`) text announces Gem, Cash out, and Mine results.
    - Insufficient funds prompt and `Add money`.
  - `src/router.test.tsx` (update): `/games/mines` renders the Game, and the Lobby lists a Mines card.
  - `src/games/slot-machine/*.test.ts*` must still pass after the RNG move.
- **Local Deployment Check**: `npm run build`, then `npm run preview`; `GET /` and `GET /games/mines` return the app shell with HTTP 200 and no console errors.
- **Web / HTTP Gateway Verification (`playwright-cli`)**:
  - Lobby shows a Mines card; clicking it opens `/games/mines`; the Mines chunk loads on demand (not in the initial load).
  - Start a Round with 3 Mines and Bet 10; Balance drops by 10; reveal with the keyboard (arrows + Enter); the status region shows the Multiplier and Cash out value; Cash out raises Balance by the shown payout and reveals the board.
  - Reload mid-Round: Round resumes with the same revealed Tiles; Cash out works after reload.
  - Hit a Mine (seed a Round in `localStorage` with a known Mine position): full board is revealed, Balance unchanged.
  - Pick random tile reveals one Tile.
  - Screenshot at 1280, 375 and 320 widths.
- **Mobile App Flow Verification (`maestro`)**: n/a (not selected)
- **Hyper-V Lab Verification (`hyperv-lab`)**: n/a (not selected)
- **Manual Verification**: Keyboard-only play through a full Round; screen reader announcement check of the status region if a reader is available.

## Out of Scope

- Server-side or provably fair RNG, seed reveal UI, seed or Round history.
- Auto-play, strategies, sound, custom Bet amounts beyond the presets.
- Moving Round persistence into the Wallet store, or changing Wallet actions.
- Decimal Balances or Wallet changes.
- Changing the Slot Machine beyond the RNG import path.

## Further Notes

- Decided: Mines slug is `mines` -> route `/games/mines` (matches the issue).
- Decided: Multiplier is not rounded, the payout is floored to an integer -> the Wallet holds integers only (`walletStore.ts`). The 97% RTP is asserted on the exact Multiplier; flooring costs the player under 1 unit per Cash out. Integer arithmetic is used in `payout` so the floor is exact.
- Decided: Round persistence is its own store `lejuhas-mines-round` next to the Wallet, not inside the Wallet -> the Wallet stays Game-agnostic (issue allows "next to it").
- Decided: The Bet is withdrawn at Round start and the Mine positions are persisted in `localStorage` -> required to resume a Round after reload. A player can read them in dev tools; accepted for a play-money, no-backend app (ADR 0001).
- Decided: A finished Round is not persisted; after reload the board shows the idle state -> only unfinished Rounds must survive.
- Decided: Cash out is not allowed at 0 Gems -> a 0.97 payout would just be a refund minus 3% with no decision involved.
- Decided: Revealing the last Gem auto-cashes out -> no safe Tiles remain, so there is no decision left.
- Decided: Bet presets 1/5/10/25/50, default Mines 3, default Bet 10 -> consistent with the Slot Machine; the issue does not name values.
- Decided: Status shows both the Multiplier for the Gems revealed so far and the next-Gem Multiplier, with exact strings under Status strings -> satisfies "next multiplier and current cash-out value" unambiguously.
- Decided: Two-tab double payout is guarded by `storage` rehydrate plus a re-read before `credit`; the same-millisecond race is accepted -> play money, no backend.
- Decided: Mines keeps its own `BET_PRESETS`/`DEFAULT_BET` duplicate -> a shared constant would couple Games for five numbers.
- Rejected review finding: reelAnimation.ts and PaytableDialog.tsx import createRng/createRandomSeed (grep of `src` shows only `SlotMachine.tsx`, `math.test.ts` and `reelAnimation.test.ts` do; the other part of the finding is applied).
- Decided: Pick random tile uses an injectable RNG separate from the Mine RNG and ignores Mine positions -> keeps the "never reacts to the player" guarantee and keeps tests deterministic.
- Decided: Move `createRng` and `createRandomSeed` to `src/lib/rng.ts` -> avoids one Game importing another Game's internals.
- Decided: Grid uses `role="grid"` with roving tabindex -> arrow-key navigation is the grid pattern; Enter and Space both reveal.
- Decided: Reload while a Round is unfinished and the Wallet was reset or edited does not change the Round -> the Bet is already spent.
- Decided: No ADR -> nothing here is hard to reverse or surprising beyond ADR 0001.
- Unprobed: none (no external services).
- Glossary: Bet -> amount staked on one play of a Game (a Spin or a Round); sharpened from "each Spin".
- Glossary: Round -> one play of Mines, from Bet to Cash out or Mine hit; persisted while unfinished.
- Glossary: Tile -> one of the 25 grid cells.
- Glossary: Gem -> a safe Tile that raises the Multiplier.
- Glossary: Mine -> a losing Tile, fixed at Round start.
- Glossary: Multiplier -> `0.97 / P(k safe picks)`, unrounded.
- Glossary: Cash out -> end a Round by taking `floor(Bet × Multiplier)`; needs ≥ 1 Gem.
