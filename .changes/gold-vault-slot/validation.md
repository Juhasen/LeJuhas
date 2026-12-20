# Validation Report: Gold Vault: Hold-and-Win Slot (#15)

## Summary

**Result: `pass`**

Round 2 web validation passed against the production preview build (`vite preview --port 4173`) after applying all four round 1 fixes (`66eb729`, `f7a7d02`, `7e95d2d`, `35d4f78`). All CI checks (`format:check`, `lint`, `test` — 10/10 files, 130/130 tests, and `build`) exited `0`. The Paytable `<dialog>` fits at `320px` with zero horizontal overflow (`scrollWidth: 280 === clientWidth: 280`) and all column headers (`"At bet 10"`, `"3×"`, `"4×"`, `"5×"`) fully visible. Zero console or page errors occurred (the `/favicon.ico` 404 is resolved).

## Environment

- Worktree: `C:/Users/Krystian/orca/workspaces/LeJuhas/gold-vault-slot`
- Branch: `feat/gold-vault-slot` (base: `main`, HEAD at validation: `35d4f78`)
- Issue: #15 (sub-issue of parent #12)
- Validation platforms: `web`
- Local server command: `npx vite preview --port 4173 --strictPort --host 127.0.0.1` (production build)
- Browser session: `playwright-cli -s=gold-vault-slot`
- Tool versions: Node `v24.11.0`, npm `11.4.1`, playwright-cli `0.1.24`

## CI checks

Source: `.github/workflows/ci.yml`. These commands ran locally and passed; CI logs their output, so no files are saved for them.

| Job | Working directory | Command | Exit code |
|---|---|---|---|
| check | `.` | `npm run format:check` | 0 |
| check | `.` | `npm run lint` | 0 |
| check | `.` | `npm test` | 0 |
| check | `.` | `npm run build` | 0 |

Round 2 test summary: `Test Files 10 passed (10)`, `Tests 130 passed (130)`, total duration `57.88s` (`src/games/gold-vault/GoldVault.test.tsx` passed in `17.11s`).
Monte Carlo test output observed inside `npm test`:
`[Gold Vault Monte Carlo] rounds=1000000 RTP=94.30% bonusRate=0.6770% (1 in 147.7 Spins) grandHits=63`
*(Note: `npm ci` passed in round 1 with exit `0`; `package.json` and `package-lock.json` did not change between round 1 and round 2.)*

## Checks

| Check | Method | Expected | Actual | Result |
|---|---|---|---|---|
| Local preview server serves `/` and `/games/gold-vault` | `curl.exe -s -o NUL -w "%{http_code}"` | HTTP 200 on both routes | `/=200`, `/games/gold-vault=200` | pass |
| Lobby card and lazy load `/games/gold-vault` | `playwright-cli` on `/` -> click `Gold Vault` card | Lobby shows `Gold Vault` card; chunk not loaded before click; clicking navigates to `/games/gold-vault`, loads `GoldVault` chunk, renders `<h1>Gold Vault</h1>` | `cardText: "Gold Vault5×3 hold-and-win · 20 paylines · 4 fixed jackpotsPlay"`, `loadedBefore: false`, loaded `http://127.0.0.1:4173/assets/GoldVault-BMky7Bip.js`, `h1Text: "Gold Vault"` | pass |
| Jackpot ladder currency and bet updates | `playwright-cli` select Bet `50`, open Settings, switch currency to `EUR` | Mini/Minor/Major/Grand displayed above reels, scale linearly with Bet, reformat in selected currency | Bet 10 PLN: `Grand 10 000,00 zł / Major 2 500,00 zł / Minor 500,00 zł / Mini 200,00 zł`; Bet 50 PLN: `50 000,00 zł / 12 500,00 zł / 2 500,00 zł / 1 000,00 zł`; Bet 50 EUR: `€50,000.00 / €12,500.00 / €2,500.00 / €1,000.00` | pass |
| Base spins (click + keyboard) and wallet debit/credit | `playwright-cli` click Spin and press `Enter` on focused Spin | Balance updates per spin; status live region announces each outcome with changing sequence prefix | `b0: "1 000,00 zł"` -> `b1: "990,00 zł"` (`"Spin 1: No win. Try again."`) -> `b2: "1 060,00 zł"` (`"Spin 2: Won 80,00 zł on 1 payline! Winning paylines: V."`, 4× Cash Stack with polyline stopping at col 3) | pass |
| Paytable dialog open, content, and close | `playwright-cli` open Paytable at `1280×800`, inspect sections, close | Dialog opens with Fixed Jackpots, regular symbols, Vault Bonus rules, 20 paylines; no overflow at 1280px; closes cleanly | `hasJackpots: true`, `hasBonusRules: true`, `has20Paylines: true`, `svgCount: 1`, `docScroll/Client: 1280/1280`, `dlgScroll/Client: 542/542`; closed cleanly | pass |
| Paytable dialog at `320px` (round 1 fix `f7a7d02`) | `playwright-cli` resize to `320×568` with dialog open; assert `scrollWidth <= clientWidth` and header bounds | Zero horizontal overflow on document and open `<dialog>`; `"At bet 10"` and `"5×"` readable and unclipped | `docScroll/Client: 320/320`, `dlgScroll/Client: 280/280`, `overflows: false`, both tables `256/256`; every `<th>` (`Jackpot`, `Multiplier`, `At bet 10`, `Symbol`, `3×`, `4×`, `5×`) has `clipped: false` (`right: 288 <= dlgRight: 301`) | pass |
| Responsive layout at `320px`, `375px`, `1280px` | `playwright-cli` resize & `scrollWidth <= clientWidth` check | No horizontal overflow at all 3 widths | Document: `320/320`, `375/375`, `1280/1280` (zero overflow) | pass |
| Reduced motion preference | `playwright-cli` `emulateMedia({ reducedMotion: 'reduce' })` + spin | Spin completes quickly with reduced motion enabled | `rmActive: true`, `rmElapsedMs: 221` | pass |
| Insufficient balance disables Spin and opens Settings | Set persisted wallet balance to `5`, reload `/games/gold-vault`, click `Add money` | Spin disabled, `Not enough balance for this bet.` displayed, `Add money` opens Settings dialog | `spinDisabled: true`, `insufficientMsg: "Not enough balance for this bet."`, `settingsHeading: "Settings"` | pass |
| Console/page errors (round 1 fix `7e95d2d`) | `playwright-cli console` + `pageerror` / `console` listeners | Zero console errors (no `/favicon.ico` 404) and zero page errors | `pageErrors: []`, `consoleErrors: []`, `playwright-cli console`: `Total messages: 0 (Errors: 0, Warnings: 0)` | pass |
| Mobile app flow verification | `maestro` | Not selected in spec | n/a | n/a (not selected) |
| Hyper-V lab verification | `hyperv-lab` | Not selected in spec | n/a | n/a (not selected) |

## Evidence

### 01 — Lobby with Gold Vault card
![Lobby showing Slot Machine and Gold Vault cards](validation/screenshots/01-lobby.png)

### 02 — Gold Vault initial 5×3 grid (lazy-loaded)
![Gold Vault initial state at 1280x800 in PLN](validation/screenshots/02-gold-vault-initial.png)

### 03 — Jackpot ladder updated for Bet 50 and EUR currency
![Gold Vault with Bet 50 and EUR jackpot ladder](validation/screenshots/03-jackpots-bet50-eur.png)

### 04 — After base spins (click + keyboard Enter, 4× Cash Stack V payline win)
![Gold Vault after two spins with 80,00 zł win and balance 1 060,00 zł](validation/screenshots/04-after-spins.png)

### 05 — Paytable dialog at 1280×800
![Paytable dialog at 1280px](validation/screenshots/05-paytable-desktop.png)

### 06 — Paytable dialog at 320×568 (zero overflow, all columns readable)
![Paytable dialog cleanly fitted at 320px width](validation/screenshots/06-paytable-320.png)

### 07 — Responsive layout at 320×568 (closed dialog)
![Gold Vault at 320x568 with no document overflow](validation/screenshots/07-responsive-320.png)

### 08 — Responsive layout at 375×812
![Gold Vault at 375x812 with no document overflow](validation/screenshots/08-responsive-375.png)

### 09 — Insufficient balance state (5,00 zł vs Bet 10)
![Insufficient balance prompt and Add money button](validation/screenshots/09-insufficient-balance.png)

### 10 — Settings dialog opened via Add money
![Settings dialog opened from Add money](validation/screenshots/10-settings-from-add-money.png)

## Issues found

None. All round 1 defects are resolved:
1. `npm test` now exits `0` cleanly across all 10 files / 130 tests (`66eb729`, `35d4f78`).
2. Paytable `<dialog>` fits at `320px` with zero horizontal overflow and no clipped columns (`f7a7d02`).
3. Inline SVG favicon eliminated the `/favicon.ico` 404 console error (`7e95d2d`).

## Not verified

- None for the `web` platform (all planned web checks executed).
- Note: The Vault Bonus UI flow itself (6+ Coins trigger, Respin reset, Grand jackpot end summary) was not forced deterministically via the browser because no test RNG seam is exposed in the production bundle; those paths are covered by `src/games/gold-vault/GoldVault.test.tsx` (all passed).
