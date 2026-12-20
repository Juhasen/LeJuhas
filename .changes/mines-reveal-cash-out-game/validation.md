# Validation Report: Mines: 5x5 reveal-and-cash-out game

## Summary

**Result: pass.** All CI commands exit 0 (format, lint, 141 tests in 11 files, build). The production preview serves `/` and `/games/mines` with HTTP 200. In the browser (web platform) the Lobby lists Mines, the Mines chunk loads only on navigation, and a keyboard-driven Round shows the exact status strings, the Bet leaves the Balance, and Cash out pays the shown amount. A reload mid-Round resumes the same Round. A Mine hit reveals the full board and credits nothing. Pick random tile reveals exactly one Tile. The page has no horizontal overflow at 1280, 375 and 320 px. Mobile and Hyper-V platforms were not selected.

## Environment

- Worktree: `C:/Users/Krystian/orca/workspaces/LeJuhas/mines-reveal-cash-out-game`, branch `feat/mines-reveal-cash-out-game`, base `main`.
- Server: `npm run build`, then `npm run preview -- --port 4173 --strictPort` (`http://localhost:4173`). Stopped at the end.
- Browser: `playwright-cli` 0.1.24, session `val`. Windows 11, Node per `.nvmrc`.
- Cluster Lock acquired for the worktree at start; released at the end.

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
| Unit/integration tests (math, rng, roundStore, Mines view, router, slot) | `npm test` (CI row) | all pass | 141 passed, 11 files | pass |
| Local deployment: `GET /` and `GET /games/mines` | build + preview, curl | HTTP 200, app shell | 200 and 200 ([log](validation/logs/10-local-deployment-and-lazy-chunk.txt)) | pass |
| No console errors | `playwright-cli console` | none | `/favicon.ico` 404 on first Lobby load (no favicon in repo, not Mines related); 0 messages on `/games/mines` | pass (see Issues) |
| Lobby shows Mines card; click opens `/games/mines` | snapshot, click | card "Mines", path `/games/mines` | card present, path `/games/mines` ([01](validation/screenshots/01-lobby-to-mines-idle.png)) | pass |
| Mines chunk lazy | resource list before and after click | `Mines-*.js` absent initially, loaded after click | initial: `index-*.js`, `index-*.css`; after click: `Mines-B9OampgH.js` | pass |
| Start Round (3 Mines, Bet 10): Balance drops by 10, focus on first Tile, start status | click Start round | 990,00 zł; `Round started. Bet 10,00 zł, 3 mines.` | as expected; Balance 990,00 zł | pass |
| Keyboard play (Enter, ArrowRight, Enter) shows Multiplier and Cash out value | `press` | `Gem. Multiplier 1.26×, cash out 12,00 zł. Next gem: 1.45×.`; focus follows to `Row 1, column 2, gem` | exact string and focus as expected ([02](validation/screenshots/02-keyboard-two-gems.png)) | pass |
| Reload mid-Round resumes | `reload` | same revealed Tiles, readouts intact | revealed `[0,1]`, same status, Balance 990,00 zł ([03](validation/screenshots/03-reload-resumed.png)) | pass |
| Pick random tile reveals one Tile | click button | exactly one new Tile | revealed `[0,1]` -> `[0,1,22]` ([04](validation/screenshots/04-pick-random.png)) | pass |
| Cash out after reload pays the shown payout, reveals board | click Cash out | Balance +14; board shown; round cleared | 990 -> 1 004,00 zł; `Cashed out 14,00 zł.`; 3 mines shown; storage round `null` ([05](validation/screenshots/05-cash-out-board.png)) | pass |
| Mine hit with seeded Round | seed `minePositions [4,12,20]`, reload, click Row 1 col 5 | `Mine. You lost 10,00 zł.`; full board; Balance unchanged | exact string; board shows mines 4,12,20; Balance 1 004,00 zł ([06](validation/screenshots/06-mine-hit.png)) | pass |
| Screenshots at 1280, 375, 320; no horizontal overflow | `resize`, `scrollWidth <= clientWidth` | no overflow | 1280<=1280, 375<=375, 320<=320 ([07](validation/screenshots/07-width-1280.png), [08](validation/screenshots/08-width-375.png), [09](validation/screenshots/09-width-320.png)) | pass |
| Mobile App Flow Verification (`maestro`) | n/a | n/a | not selected | n/a (not selected) |
| Hyper-V Lab Verification (`hyperv-lab`) | n/a | n/a | not selected | n/a (not selected) |

## Evidence

Logs: [local deployment and lazy chunk](validation/logs/10-local-deployment-and-lazy-chunk.txt), [Playwright flow values](validation/logs/11-playwright-flow.txt).

Math check for the keyboard step: 3 Mines, 2 Gems: `0.97 * C(25,2) / C(22,2) = 1.2597`, payout `floor(10 * 1.2597) = 12`. After 3 Gems: `1.45×`, payout 14.

![Lobby to Mines, idle](validation/screenshots/01-lobby-to-mines-idle.png)
![Two Gems revealed by keyboard](validation/screenshots/02-keyboard-two-gems.png)
![Round resumed after reload](validation/screenshots/03-reload-resumed.png)
![Pick random tile](validation/screenshots/04-pick-random.png)
![Cashed out, full board](validation/screenshots/05-cash-out-board.png)
![Mine hit, full board](validation/screenshots/06-mine-hit.png)
![1280 px](validation/screenshots/07-width-1280.png)
![375 px](validation/screenshots/08-width-375.png)
![320 px](validation/screenshots/09-width-320.png)

## Issues found

- `GET /favicon.ico` returns 404 on the Lobby (one console error). The repo has no favicon; unrelated to this Delivery.

## Not verified

- Manual Verification (full keyboard-only Round by a human, screen reader announcement check): no screen reader available. Keyboard play and the `role="status"` text were checked through `playwright-cli`, not a reader.
- The 24-Mine auto Cash out, double reveal, two-tab guard and Mine count input cases are covered by `npm test` (CI row) and were not repeated in the browser.
