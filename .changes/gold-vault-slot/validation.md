# Validation Report: Gold Vault: Hold-and-Win Slot (#15)

## Summary

**Result: `fail`**

Web validation completed against the production preview build (`vite preview --port 4173`). Core Gold Vault gameplay flows, lazy loading, Jackpot ladder bet/currency updates, base spins (click and keyboard), reduced motion, insufficient-balance handling + Settings integration, and document-level responsive layouts at `320px`/`375px`/`1280px` all worked as expected.

Validation **failed** due to:
1. **`npm test` exited `1`** on two consecutive local runs (3 `findByRole` 1000ms timeouts while React lazy-loaded game routes in parallel under Vitest worker contention).
2. **Paytable `<dialog>` horizontal overflow at `320px`** (`scrollWidth: 319 > clientWidth: 280`, 39px overflow), clipping the `"At bet 10"` column header and the `"5×"` payout column.

## Environment

- Worktree: `C:/Users/Krystian/orca/workspaces/LeJuhas/gold-vault-slot`
- Branch: `feat/gold-vault-slot` (base: `main`)
- Issue: #15 (sub-issue of parent #12)
- Validation platforms: `web`
- Local server command: `npx vite preview --port 4173 --strictPort --host 127.0.0.1` (production build)
- Browser session: `playwright-cli -s=gold-vault-slot`
- Tool versions: Node `v24.11.0`, npm `11.4.1`, playwright-cli `0.1.24`

## CI checks

Source: `.github/workflows/ci.yml`. These commands ran locally; CI logs their output, so no files are saved for them.

| Job | Working directory | Command | Exit code |
|---|---|---|---|
| check | `.` | `npm ci` | 0 |
| check | `.` | `npm run format:check` | 0 |
| check | `.` | `npm run lint` | 0 |
| check | `.` | `npm test` | 1 |
| check | `.` | `npm run build` | 0 |

Monte Carlo test output observed inside `npm test` (passed in both runs):
`[Gold Vault Monte Carlo] rounds=1000000 RTP=94.30% bonusRate=0.6770% (1 in 147.7 Spins) grandHits=63`

## Checks

| Check | Method | Expected | Actual | Result |
|---|---|---|---|---|
| Local preview server serves `/` and `/games/gold-vault` | `curl.exe -s -o NUL -w "%{http_code}"` | HTTP 200 on both routes | `/=200`, `/games/gold-vault=200` | pass |
| Lobby card and lazy load `/games/gold-vault` | `playwright-cli` on `/` -> click `Gold Vault` card | Lobby shows `Gold Vault` card; chunk not loaded before click; clicking navigates to `/games/gold-vault`, loads `GoldVault` chunk, renders `<h1>Gold Vault</h1>` and 15 cells | `cardText: "Gold Vault5×3 hold-and-win · 20 paylines · 4 fixed jackpotsPlay"`, `goldVaultChunkLoadedBeforeClick: false`, loaded `GoldVault-SXbcufhw.js` (HTTP 200/304), `gridCells: 15` | pass |
| Jackpot ladder currency and bet updates | `playwright-cli` select Bet `50`, open Settings, switch currency to `EUR` | Mini/Minor/Major/Grand displayed above reels, scale linearly with Bet, reformat in selected currency | Bet 10 PLN: `Grand10 000,00 zł / Major2 500,00 zł / Minor500,00 zł / Mini200,00 zł`; Bet 50 PLN: `50 000,00 zł / 12 500,00 zł / 2 500,00 zł / 1 000,00 zł`; Bet 50 EUR: `€50,000.00 / €12,500.00 / €2,500.00 / €1,000.00` | pass |
| Base spins (click + keyboard) and wallet debit | `playwright-cli` click Spin and press `Enter` on focused Spin | Balance debits per spin; status live region announces each outcome with changing sequence prefix | `b0: "1 000,00 zł"` -> `b1: "990,00 zł"` (`"Spin 1: No win. Try again."`) -> `b2: "980,00 zł"` (`"Spin 2: No win. Try again."`) | pass |
| Paytable dialog open, content, and close | `playwright-cli` open Paytable, check sections, close | Dialog opens with Fixed Jackpots, regular symbols, Vault Bonus rules, 20 paylines; closes cleanly | `hasJackpots: true`, `hasBonusRules: true`, `has20Paylines: true`, `svgCount: 1`, `overflow1280: doc 1280/1280, dlg 542/542`; closed cleanly | pass |
| Responsive layout at 320px, 375px, 1280px | `playwright-cli` resize & `scrollWidth <= clientWidth` check | No horizontal overflow on document or open Paytable dialog at all 3 widths | Document: 320/320, 375/375, 1280/1280 (no overflow). Open Paytable dialog at 320px: **`dlgScroll: 319 > dlgClient: 280`** (39px overflow; `"At bet 10"` and `"5×"` clipped) | fail |
| Reduced motion preference | `playwright-cli` `emulateMedia({ reducedMotion: 'reduce' })` + spin | Spin completes quickly with reduced motion enabled | `reducedMotionActive: true`, `rmElapsedMs: 240` | pass |
| Insufficient balance disables Spin and opens Settings | Set persisted wallet balance to `5`, reload `/games/gold-vault`, click `Add money` | Spin disabled, `Not enough balance for this bet.` displayed, `Add money` opens Settings dialog | `spinDisabled: true`, `insufficientMsg: "Not enough balance for this bet."`, `settingsHeading: "Settings"` | pass |
| Console/page errors | `playwright-cli console` + `pageerror` listener | Zero console or page errors | 0 JS/page errors; 1 console 404 error for missing `/favicon.ico` on initial load | fail |
| Mobile app flow verification | `maestro` | Not selected in spec | n/a | n/a (not selected) |
| Hyper-V lab verification | `hyperv-lab` | Not selected in spec | n/a | n/a (not selected) |

## Evidence

### 01 — Lobby with Gold Vault card
![Lobby showing Slot Machine and Gold Vault cards](validation/screenshots/01-lobby.png)

### 02 — Gold Vault initial 5×3 grid (lazy-loaded)
![Gold Vault initial state at 1280x800 in PLN](validation/screenshots/02-gold-vault-initial.png)

### 03 — Jackpot ladder updated for Bet 50 and EUR currency
![Gold Vault with Bet 50 and EUR jackpot ladder](validation/screenshots/03-jackpots-bet50-eur.png)

### 04 — After base spins (click + keyboard Enter)
![Gold Vault after two losing spins with balance 980,00 zł](validation/screenshots/04-after-spins.png)

### 05 — Paytable dialog at 1280×800
*(Captured mid open-transition; shows dialog structure at desktop width.)*
![Paytable dialog at 1280px](validation/screenshots/05-paytable-desktop.png)

### 06 — Paytable dialog at 320×568 (horizontal overflow defect)
![Paytable dialog clipped at 320px width](validation/screenshots/06-paytable-320.png)

### 07 — Responsive layout at 320×568 (closed dialog)
![Gold Vault at 320x568 with no document overflow](validation/screenshots/07-responsive-320.png)

### 08 — Responsive layout at 375×812
![Gold Vault at 375x812 with no document overflow](validation/screenshots/08-responsive-375.png)

### 09 — Insufficient balance state (5,00 zł vs Bet 10)
![Insufficient balance prompt and Add money button](validation/screenshots/09-insufficient-balance.png)

### 10 — Settings dialog opened via Add money
*(Captured mid open-transition.)*
![Settings dialog opened from Add money](validation/screenshots/10-settings-from-add-money.png)

## Issues found

1. **CI test failure — `npm test` exited `1` (reproduced twice):**
   - Run 1 (127 passed, 3 failed):
     - `src/router.test.tsx > routes > lazy-loads Slot Machine inside AppShell when clicking its Lobby card` (`Unable to find role="heading" and name "Slot Machine"`, stuck on `Loading game…` past RTL default 1000ms timeout)
     - `src/games/gold-vault/GoldVault.test.tsx > GoldVault > handles insufficient balance and opens Settings via Add money` (`Unable to find role="button" and name "Spin"`, stuck on `Loading game…`)
     - `src/games/slot-machine/SlotMachine.test.tsx > SlotMachine > opens Settings from Add money inside AppShell and re-enables Spin after topping up` (`Unable to find role="button" and name "Spin"`, stuck on `Loading game…`)
   - Run 2 (127 passed, 3 failed):
     - Same `router.test.tsx` and `SlotMachine.test.tsx` failures, plus `src/games/gold-vault/GoldVault.test.tsx > GoldVault > renders 5x3 reel grid, jackpot ladder in active currency, and updates jackpots on bet/currency change`.
   - Root cause appears to be React.lazy module loading exceeding React Testing Library's default 1000ms `findBy*` timeout under parallel Vitest worker load (`environment 62–65%`).
2. **Paytable dialog horizontal overflow at `320px`:**
   - At `320×568`, the open `<dialog>` has `scrollWidth: 319` vs `clientWidth: 280` (39px horizontal overflow). As visible in `06-paytable-320.png`, the `"At bet 10"` header truncates to `"At b"` and the `"5×"` column in `Regular symbols` is clipped past the right edge.
3. **Missing `/favicon.ico` console error (404):**
   - Browser logs `[ERROR] Failed to load resource: the server responded with a status of 404 (Not Found) @ http://127.0.0.1:4173/favicon.ico:1` on initial load of `/`. Zero JS runtime errors or `pageerror` events occurred.

## Not verified

- None for the `web` platform (all planned web checks executed).
- Note: The Vault Bonus UI flow itself (6+ Coins trigger, Respin reset, Grand jackpot end summary) was not forced deterministically via the browser because no test RNG seam is exposed in the production bundle; those paths are covered by `src/games/gold-vault/GoldVault.test.tsx` unit/integration tests (all bonus tests passed in both `npm test` runs).
