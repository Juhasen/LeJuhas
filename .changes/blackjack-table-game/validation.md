# Validation Report: Blackjack: single-player table game (#18)

## Summary

Pass. All CI commands exit 0 (147 tests, format, lint, build). The preview server answers 200, the Lobby lists `Slot Machine` and `Blackjack`, and Vite emits a separate `Blackjack` chunk. The 1,000,000-round basic-strategy simulation measured an RTP of 0.99567, inside the 0.985-0.998 band. The `playwright-cli` flow passed: after every settled round the TopBar Balance equals the Balance before the round plus the shown `Round net`. Double and Split are disabled when the Balance cannot cover them. The empty state, `Rebet` and `Rebet x2`, reload behaviour, the `beforeunload` prompt, reduced motion and the 320 px layout all behaved as the spec says. The random Shoe never offered Split or Insurance in the browser run. The spec marks those as covered by Vitest, and they pass there.

## Environment

- Worktree: `C:/Users/Krystian/orca/workspaces/LeJuhas/blackjack-table-game`, branch `feat/blackjack-table-game` (base `main`).
- Server: `npm run preview -- --port 4173 --strictPort` after `npm run build`, `http://localhost:4173/`. Stopped at the end of the run.
- Browser: `playwright-cli` 0.1.24, Chromium, session `v` (one extra session `w` for a screenshot re-capture). `localStorage` cleared at the start.
- Platform: Windows 11, Node >= 24. Cluster Lock: not taken (`cluster_lock.py` is not part of this repo checkout, and the run touched no cluster).

## CI checks

Source: `.github/workflows/ci.yml` (job `check`). These commands ran locally and passed; CI logs their output, so no files are saved for them.

| Job | Working directory | Command | Exit code |
|---|---|---|---|
| check | `.` | `npm ci` | 0 |
| check | `.` | `npm run format:check` | 0 |
| check | `.` | `npm run lint` | 0 |
| check | `.` | `npm test` | 0 |
| check | `.` | `npm run build` | 0 |

## Checks

| Check | Method | Expected | Actual | Result |
|---|---|---|---|---|
| Baseline: startup and health | `npm run build`, `npm run preview`, `curl` | `/` returns 200 | 200 ([log](validation/logs/01-local-deploy-health.txt)) | pass |
| Separate Blackjack chunk | `vite build` output | own chunk for the view | `Blackjack-DfU5hOk_.js` 10.46 kB | pass |
| Unit and integration suite | `npm test` | all pass | 12 files, 147 tests passed | pass |
| RTP simulation | `rtp.test.ts`, 1,000,000 rounds | 0.985 <= RTP <= 0.998 | 0.99567 ([log](validation/logs/02-rtp-simulation.txt)) | pass |
| 1. Lobby and navigation | `playwright-cli` | both cards, URL `/games/blackjack`, no horizontal scroll at 1280, 375, 320 | cards present, URL `/games/blackjack`, scrollWidth == clientWidth at all three widths | pass |
| 2. Chips 25 + 10, Deal | `playwright-cli` | Bet 35, Balance drops 35, cards and totals appear | Bet 35, drop 35, cards and totals shown | pass |
| 3. Round loop invariant | `playwright-cli`, 6 rounds, buttons and h/s keys, one Double | Balance after = before + Round net each round; Hit, Stand, banner seen | all 6 rounds equal, hit 6, stand 2, 6 banners, 1 Double, 3 key presses | pass |
| 3b. Split / Insurance prompts | `playwright-cli` | exercised only if the random Shoe offers them | never offered | n/a (see Not verified) |
| 4. Low balance | all-in Bet of the whole Balance | Double and Split disabled after Deal; empty-state text and disabled chips at Balance 0 | both disabled; text shown; 6 chips and Deal disabled | pass |
| 4b. Shortcuts scoped to table | keys `h`, `s` with Settings dialog open | ignored | hands unchanged | pass |
| 5. Rebet and Rebet x2 | `playwright-cli` | previous Bet and doubled Bet | 25 then 50 | pass |
| 6a. Reload persistence | reload after settled round | Balance persists | 975 before, 975 after | pass |
| 6b. beforeunload mid-round | cancelable `beforeunload` event and real navigation | prompt | `defaultPrevented` true; browser raised a `beforeunload` dialog | pass |
| 6c. Reduced motion | `emulateMedia` reduce | no deal animation | `animation-name` `deal-in` -> `none` | pass |
| Console errors | `playwright-cli console` | none | 0 errors, 0 warnings | pass |
| Manual: hole card, 3:2 note | screenshots | hole card face-down while the dealer waits, note visible | face-down card in screenshot 11, note in every table screenshot | pass |
| Mobile (`maestro`) | n/a | n/a | n/a | n/a (not selected) |
| Hyper-V lab | n/a | n/a | n/a | n/a (not selected) |

Full text output of the browser flow: [03-browser-round-invariant.txt](validation/logs/03-browser-round-invariant.txt).

## Evidence

![Lobby with both games](validation/screenshots/01-lobby-1280.png)
![Empty table, 1280 px](validation/screenshots/02-table-1280.png)
![Empty table, 375 px](validation/screenshots/03-table-375.png)
![Empty table, 320 px](validation/screenshots/04-table-320.png)
![After Deal with Bet 35](validation/screenshots/05-after-deal.png)
![Settled round with Win banner and Round net](validation/screenshots/06-settled-round.png)
![All-in Bet, Double and Split disabled](validation/screenshots/07-allin-double-split-disabled.png)
![Empty state at Balance 0](validation/screenshots/08-empty-state.png)
![Rebet x2 sets the pending Bet to 50](validation/screenshots/09-rebet-x2.png)
![Dealt round at 375 px](validation/screenshots/10-dealt-375.png)
![Dealt round at 320 px, hole card face-down](validation/screenshots/11-dealt-320.png)

Logs: [01-local-deploy-health.txt](validation/logs/01-local-deploy-health.txt), [02-rtp-simulation.txt](validation/logs/02-rtp-simulation.txt), [03-browser-round-invariant.txt](validation/logs/03-browser-round-invariant.txt).

## Issues found

- None in the app. Console had no errors or warnings.
- Evidence note: screenshots 05, 07, 08 and 09 were taken straight after an action, so some cards are caught mid `deal-in` animation (faded or not yet visible). The assertions behind them are text based and passed. Screenshot 06 was re-captured after the animation ended.
- Evidence note: the Balance in the first browser round (665) is not 1000 because an earlier exploratory run of the same flow had already played some rounds in the same session. The per-round invariant is unaffected.

## Not verified

- Split, Insurance and Double outcomes in the browser: the random production Shoe offered no Split or Insurance in the bounded loop (a Double was exercised and won). The spec assigns those outcomes to the deterministic Vitest tests, which pass.
- Cluster Lock: not applicable, no cluster or lab was used, and the lock script is not in this repository.
