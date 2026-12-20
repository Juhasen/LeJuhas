# Session history and stats across all games

Issue: #22

## Problem Statement

The player cannot see how they are doing. Every Game settles a Spin or Round and then forgets it, so there is no record of wins, losses or favourite Games. v1 left this out of scope.

## Solution

Add one shared **Round history**: an append-only, capped, persisted log of settled rounds. A single helper `recordRound` next to the Wallet appends an entry. This ticket ships the helper and wires only the Slot Machine; later Game tickets add their own call. Pure functions aggregate the log into totals and per-game stats. A new `/history` page (linked from the top bar) shows a filterable table (list at 320 px) with totals, and each Lobby card shows a per-game stats line. "Reset wallet" clears the log.

## User Stories

1. **As a player**, I want every settled round recorded so that I can look back at what I played.
2. **As a player**, I want a History page with filters by Game and date so that I can find specific rounds.
3. **As a player**, I want totals (rounds, wagered, won, net, biggest win) so that I know how I am doing.
4. **As a player**, I want a stats line on each Lobby card so that I can see my favourite Games at a glance.
5. **As a player on a phone**, I want History to be readable at 320 px so that I do not scroll sideways.
6. **As a player**, I want "Reset wallet" to also clear my history so that I can start fresh.
7. **As a developer adding a Game**, I want one helper to call when a round settles so that integration is one line.

## Repo facts

- **Build / test / lint / format:** `npm run build`, `npm test` (vitest run), `npx vitest run src/games/<game>` while iterating, `npm run lint`, `npm run format:check` / `npm run format`, `npm run check` runs all. A fresh worktree needs `npm ci`.
- **Start / redeploy / health check:** `npm run dev` (Vite, default `http://localhost:5173`); `npm run preview` after build. No env vars, no backend.
- **Relevant files and interfaces:**
  - `src/wallet/walletStore.ts`: Zustand `persist` store `lejuhas-wallet` (version 1). `isValidPersisted` + `merge` + `onRehydrateStorage` is the corrupt-storage pattern to copy. `reset()` sets only the balance to `DEFAULT_BALANCE`.
  - `src/shell/SettingsDialog.tsx`: "Reset wallet" button calls `reset()` then `showStatus('Wallet reset')`. There is NO confirmation today (`.changes/wallet-settings-modal/spec.md` decided "no confirmation"; test in `SettingsDialog.test.tsx`).
  - `src/shell/TopBar.tsx`: `Link` title, balance `<output>`, Settings icon button.
  - `src/router.tsx`: `routes` children: index Lobby, `games/<slug>` from `GAMES`, `*` NotFound. `src/router.test.tsx` renders routes.
  - `src/views/Lobby.tsx`: cards from `GAMES` (`src/games/registry.ts`, `GameDefinition { slug, name, description, lazy }`).
  - `src/lib/formatBalance.ts`: `formatBalance(amount, currency)`, `useWallet((s) => s.currency)` gives the currency.
  - `src/games/slot-machine/SlotMachine.tsx`: `handleSpin` withdraws the Bet, computes `result` (`spin(bet, rng)`, `result.totalPayout`, `result.wins`), and settles in a `setTimeout`, where `credit(pendingPayoutRef.current)` runs. The unmount cleanup also credits a pending payout. `PAYLINE_LABEL_MAP` names paylines. Slug is `slot-machine`.
  - Global styles `src/index.css` (`.game-grid`, `.game-card`, `.top-bar`); game styles live beside each game, not in `index.css`. History page and Lobby stats are shell, so their CSS goes in `index.css`.
- **Decisions already made:** ADR 0001 (Vite/React/TS, Zustand, plain CSS, Vitest + RTL, `Intl.NumberFormat` currency). `GLOSSARY.md` terms Round, Spin, Bet, Balance, Wallet, Lobby, Game. `CODING_STANDARDS.md`: format amounts with `formatBalance`, round payouts down, stable effect callbacks, give an `aria-label` that does not update per frame.
- **Stack packages:** `frontend-design`, `web-quality-skills:accessibility` (web frontend core). Loaded as guidance for the table-to-list layout, filter labels and live regions.

## Implementation Decisions

**Data model** (`src/wallet/historyStore.ts`)
- `HistoryEntry = { id: string; gameSlug: string; timestamp: number; bet: number; payout: number; summary: string }`. `timestamp` is epoch ms. `id` is `crypto.randomUUID()` when it exists, otherwise `` `${timestamp}-${random}` `` (`crypto.randomUUID` is secure-context only and is undefined on a phone opening the dev server over `http://<LAN-ip>`). `bet` and `payout` are whole numbers >= 0. `payout` is the computed payout of the round, so net = payout - bet; it is not what the Wallet received, because `credit` clamps the Balance at `MAX_BALANCE` and history ignores that clamp.
- Zustand `persist` store `useHistory`, localStorage key `lejuhas-history`, `version: 1`, state `{ entries: HistoryEntry[] }` (oldest first), actions `append(entry)`, `clear()`.
- `HISTORY_CAP = 5000`. `append` pushes and, when over the cap, drops the oldest entries (`slice(-HISTORY_CAP)`).
- Corrupt storage: same pattern as the Wallet. `merge` validates the whole `entries` array (array, every entry has string `id`/`gameSlug`/`summary`, finite `timestamp`, integer `bet`/`payout` >= 0, and length <= cap); any invalid entry gives `entries: []` and never keeps part of a bad payload. A valid payload longer than the cap is not a corruption: it is truncated to the newest `HISTORY_CAP` entries, so lowering the cap later never erases data (the `length <= cap` check is dropped). `onRehydrateStorage` error (unparseable JSON) restores the empty log via `queueMicrotask`, as the Wallet does.
- Helper `recordRound({ gameSlug, bet, payout, summary })` exported from the same file: fills `id` and `timestamp`, ignores calls with a non-integer or negative `bet`/`payout`, and calls `append`. It is not a hook, so games call it from timers and cleanups (`useHistory.getState()`). It must never throw into a game: the id generation, `append` and the localStorage write (quota or access errors) run inside one `try/catch` that swallows the error, so a failed history write never blocks a Spin from settling.

**Aggregation** (`src/wallet/historyStats.ts`, pure, no store access)
- `summarize(entries): { rounds, wagered, won, net, biggestWin }`. `net = won - wagered`. `biggestWin` = max of `payout - bet` over entries, floored at 0 (0 when there is no profitable round).
- `statsByGame(entries): Map<string, { rounds, net }>` (slug to rounds and net) for the Lobby.
- `filterEntries(entries, { gameSlug?, from?, to? })`: `from`/`to` are `YYYY-MM-DD` strings from `<input type="date">`; the range is inclusive and uses local time (`from` = start of that local day, `to` = end of that local day). Empty or undefined means no bound. An inverted range returns no rows.
- `formatNet(net, currency)` in `src/lib/formatBalance.ts`: `formatBalance`, with a leading `+` for `net > 0`; zero and negatives unsigned/negative as `Intl` prints them.

**Slot Machine integration**
- Add refs `pendingBetRef` and `pendingSummaryRef`, set in `handleSpin` next to `pendingPayoutRef`. The unmount cleanup sees only refs, never `bet` state or the local `result`.
- Settle timer: call `recordRound({ gameSlug: 'slot-machine', bet: pendingBetRef.current, payout: pendingPayoutRef.current, summary: pendingSummaryRef.current })` right where `credit` runs, before `setGrid`/`setIsSpinning` and outside the `payout > 0` guard, so a losing Spin is recorded (payout 0).
- Unmount cleanup, in this order: read `const pending = settleTimerRef.current !== null`; clear the timer and the ref; if `pending`, call `recordRound` with the refs (also for payout 0), then credit when payout > 0 (existing behavior). `recordRound` is called outside the `payout > 0` guard. The timer callback never runs after cleanup, so each Spin records exactly once.
- `summary`: `No win` when `result.wins` is empty, otherwise `Win: <payline names>` using the existing `PAYLINE_LABEL_MAP`.
- No change to payout math or timing.

**Reset**
- `SettingsDialog` "Reset wallet" also calls `useHistory.getState().clear()`. Status text stays `Wallet reset`. `walletStore.reset()` itself is unchanged (no store-to-store coupling).

**History page** (`src/views/History.tsx`, route `history` under `AppShell`, placed before the `*` route)
- `<h1>History</h1>`. Top bar gets a `NavLink` "History" (text, `aria-current="page"` when active) between the title and the balance. At 320 px the top bar must not overflow horizontally: `.top-bar` gets `flex-wrap: wrap` with a small gap, so if title, link, balance and Settings do not fit on one line, the actions wrap to a second row. The 320 px check covers the top bar too (no horizontal scroll, Settings button reachable).
- Filters: `<select>` labelled "Game" (All games + `GAMES` names), two `<input type="date">` labelled "From" and "To", and a "Clear filters" button when any filter is set. Filter state is local component state (not in the URL).
- Totals block (a `<dl>`), computed with `summarize(filtered)`: Rounds played, Total wagered, Total won, Net result, Biggest win. Amounts use `formatBalance` with the wallet currency; Net uses `formatNet`.
- Rows: newest first. Columns Time, Game (name from `GAMES`, falling back to the slug), Bet, Payout, Net, Summary. Time is formatted with one module-level `new Intl.DateTimeFormat('pl-PL', { dateStyle: 'short', timeStyle: 'medium' })` in the browser's local time zone, independent of the wallet currency locale; tests assert the output of the same formatter on the seeded timestamp (not a hard-coded string).
- First 100 rows render; a "Show more" button adds 100 more until all show. Changing a filter resets to 100.
- Empty log: `No rounds yet. Play a game and it shows up here.` Filters matching nothing: `No rounds match these filters.`
- 320 px: a semantic `<table>` on wide screens; below `40rem` CSS turns each row into a stacked block (`display: block` on `tr`/`td`, cell label from `data-label` via `td::before`), so the table becomes a list with no horizontal scroll. Totals wrap into one column. The `<table>` keeps its roles on desktop; the stacked variant is CSS only.
- Accessibility: every control has a visible label; the totals are real text; no per-update live region (results change on user input and are read from the DOM).

**Lobby stats**
- In each card, under the description: `"<n> rounds · net <formatNet>"` (singular `1 round`), from `statsByGame(entries)`; `No rounds yet` when the Game has none. The line is part of the card link's accessible description (add it to `aria-describedby`). Unfiltered, all-time.

**Docs**
- `GLOSSARY.md` gets **Round history**. ADR 0001 gets a Consequences bullet for the second persisted key and the cap.

## Testing Decisions

- **Validation platforms:** web
- **Shared resources:** none
- **Unit / Integration Tests:** `npm test`; iterate with `npx vitest run src/wallet src/games/slot-machine src/views src/shell`. Seams (highest that shows the behavior):
  - Pure aggregation, `src/wallet/historyStats.test.ts` (prior art `src/lib/formatBalance.test.ts`, `src/games/*/math.test.ts`): empty log, mixed wins/losses totals, net, biggest win ignores losses and is 0 with no wins, `statsByGame`, `filterEntries` by game, by date range (inclusive edges, inverted range), `formatNet` sign.
  - Store, `src/wallet/historyStore.test.ts` (prior art `src/wallet/walletStore.test.ts`, with `vi.resetModules()` and `localStorage`): first visit writes nothing; unparseable JSON, wrong shape, one bad entry, and over-cap payload all give an empty log; `recordRound` fills id/timestamp and persists; invalid amounts are ignored; appending past 5000 drops the oldest; `clear`.
  - Slot Machine, `SlotMachine.test.tsx` (existing seeded `createSpinRng` and fake timers): one Spin adds exactly one entry only after it settles, with right bet/payout/summary; unmounting mid-spin records once; a lost Spin records payout 0.
  - History page, `src/views/History.test.tsx` (prior art `src/router.test.tsx`, `SettingsDialog.test.tsx`): seed the store; totals, newest-first order, Game filter, date filter, "Show more", both empty messages, currency formatting follows the Wallet currency.
  - Lobby/router: stats line text with and without rounds (in `src/router.test.tsx` or a `Lobby.test.tsx`); `/history` route and the top-bar link render.
  - Settings: Reset wallet clears history (extend `SettingsDialog.test.tsx`).
  - Failure modes (in `historyStore.test.ts` and `SlotMachine.test.tsx`): with `crypto.randomUUID` stubbed to `undefined`, `recordRound` still stores an entry with a non-empty unique id; with `Storage.prototype.setItem` throwing, `recordRound` does not throw and a Spin still settles (grid shown, not stuck spinning, payout credited); a losing Spin unmounted mid-spin records exactly one entry with payout 0; a winning Spin unmounted mid-spin records one entry and credits once; a stored payload of 5 001 valid entries loads as the newest 5 000.
- **Local Deployment Check:** `npm run build` then `npm run preview`, `GET /history` loads (SPA fallback) and the Lobby renders at `/`.
- **Web / HTTP Gateway Verification (`playwright-cli`):** (1) Fresh storage: Lobby cards show `No rounds yet`; History shows the empty message. (2) Play 3 Slot Machine spins; Lobby card shows `3 rounds · net ...`; History lists 3 rows newest first and totals match the visible rows; filter by Game and by today's date. (3) Reload: history persists. (4) Set `localStorage['lejuhas-history']='{bad'`, reload: no crash, empty log. (5) Switch currency in Settings: History amounts change format. (6) Viewport 320 px on History: no horizontal scroll (top bar wraps if needed), rows stack as a list. (7) Settings, Reset wallet: History empty, Lobby back to `No rounds yet`. Save screenshots under `validation/`.
- **Mobile App Flow Verification (`maestro`):** n/a (not selected)
- **Hyper-V Lab Verification (`hyperv-lab`):** n/a (not selected)
- **Manual Verification:** Keyboard-tab the History filters and top-bar link; check focus rings and that the stacked list is readable at 320 px.

## Out of Scope

- History writes for every Game other than the Slot Machine (each v2 Game ticket adds its own `recordRound` call). Timber Rush, Gold Vault, Crown Cascade, Lucky Wheel Show, Blackjack, Mines, Rocket Crash and Roulette are untouched.
- Free spins or bonus sub-rounds as separate entries, charts, export or import of history, sync across devices, per-entry detail views, deleting single entries.
- A new confirmation dialog for Reset wallet.
- Recovery of unfinished Rounds (Mines) into history.

## Further Notes

- Decided: Reset wallet has no confirmation today, although the issue says "after the existing confirmation" -> keep it without confirmation and clear history in the same click (wallet-settings-modal spec explicitly excluded confirmation; adding one is a separate UX change; the log is play-money data).
- Decided: where history clearing lives -> `SettingsDialog` calls `useHistory.getState().clear()` beside `reset()` (keeps `walletStore` free of a dependency on the history store).
- Decided: entry amounts -> `bet` is the stake taken and `payout` the total returned, net = payout - bet (matches "totals" and "biggest win" wording; free-spin style rounds with bet 0 stay valid for later Games).
- Decided: "biggest win" -> largest positive `payout - bet` (profit), 0 when none (a refund of the Bet is not a win).
- Decided: totals on the History page follow the active filters; Lobby stats are unfiltered all-time (the issue wants "totals" for a filterable table and "per-game stats" for the Lobby).
- Decided: date filter is local-time, inclusive, `from`/`to` day pickers (`<input type="date">`, native, no library).
- Decided: filters are local component state, not URL params (YAGNI; add when linking to a filtered view is needed).
- Decided: render the first 100 rows with "Show more" -> 5 000 rows in the DOM would slow the page at the cap.
- Decided: history entries are written when the round settles, including the unmount-while-pending path, because the Bet is taken and the payout credited there; otherwise a reload-free navigation away would lose a settled round.
- Decided: `id` via `crypto.randomUUID()` with a `${timestamp}-${random}` fallback, `timestamp` as epoch ms number (randomUUID is secure-context only, so LAN-IP dev access on a phone needs the fallback).
- Decided: `recordRound` swallows all errors (id, append, storage quota) -> a history write must never stick a Spin in "spinning" with the Bet already taken; losing a history entry is the lesser harm.
- Decided: `payout` records the computed payout, not the clamped Wallet credit -> the cap at `MAX_BALANCE` is a Wallet rule, history stays a log of game results.
- Decided: a valid payload over the cap is truncated to the newest entries on load instead of wiped -> a future cap decrease must not erase data; only invalid entries trigger the empty fallback.
- Decided: top bar wraps (`flex-wrap`) at narrow widths rather than hiding or iconising the History link.
- Decided: whole-payload validation on load, any invalid entry gives an empty log -> same as the Wallet ("never keep half of a bad payload"); this is intended and applies to invalid entries only, not to length.
- Decided: no new ADR; append a Consequences bullet to ADR 0001 (the issue allows either; the decision is easy to reverse).
- Decided: top bar navigation is a plain "History" link, not an icon -> clearer at 320 px with text and satisfies accessibility without extra labels.
- Glossary: Round history -> The append-only, capped log of every settled Spin or Round across all Games, persisted in the browser and cleared by Reset wallet; one entry per settled round holds Game, time, Bet, payout and a short summary.
- ADR: docs/adr/0001-v1-frontend-stack.md (Consequences note: a second persisted key `lejuhas-history`, capped at 5 000 entries, alongside the Wallet).
- Unprobed: none; no external services.
