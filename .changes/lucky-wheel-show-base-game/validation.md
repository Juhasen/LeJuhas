# Validation Report: Lucky Wheel Show base game

## Summary

Result: **pass**. All five CI commands exited 0 on their final run, and every selected web check (Playwright against the production preview build) passed: Lobby card and lazy route, betting with undo, balance taken once at close, Top Multiplier, wheel landing on the announced segment, repeat and clear, spectator Round, settle on leave, reduced motion, keyboard and no overflow at 320px. One caveat: `npm test` failed on the first two full runs (3, then 4 timeouts in `src/router.test.tsx` and `SlotMachine.test.tsx`, both lazy-import tests), then passed 132/132 on two later runs and on an isolated run. See Issues found.

## Environment

- Worktree: `C:/Users/Krystian/orca/workspaces/LeJuhas/lucky-wheel-show-base-game`, branch `feat/lucky-wheel-show-base-game`, base `main`.
- Node v24.11.0, playwright-cli 0.1.24, Windows 11.
- Server: `npm run build` then `npm run preview -- --port 4173 --strictPort` (http://localhost:4173). Stopped at the end.
- Cluster Lock taken before the run and released at the end.

## CI checks

Source: `.github/workflows/ci.yml` (job `check`; `uses:` steps skipped). These commands ran locally; CI logs their output, so no files are saved for them. `npm test` shows the latest run (see Issues found for the earlier failed runs).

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
| Local deploy and health | build + preview, curl | `/` and `/games/lucky-wheel` return 200 | 200 and 200 | pass |
| 1. Lobby card and lazy route | playwright-cli | "Lucky Wheel Show" card, click opens `/games/lucky-wheel`, no console errors | card present, route opens inside AppShell; console 0 errors after the flows (only a favicon 404 on Lobby) | pass |
| 2. Betting, undo, close | chip 10, 5 x2, 1 x1; Undo | balance unchanged, countdown visible; spot 1 = 0, spot 5 = 20; balance drops by 20 at close | 1 000,00 zł while betting, "Betting closes in 15 s", spot1 0,00, spot5 20,00, 980,00 zł after close | pass |
| 3. Top Multiplier, spin, result | observe a Round | Top Multiplier text, highlighted wedge under pointer equals announced result, balance = before - stake + win | "Top Multiplier: 5 ×3", wedge index 44 (type 10) = "Wheel stopped on 10. You lost 20,00 zł.", balance 980,00 zł | pass |
| 3b. Screenshots / overflow | 1280px, 375px, 320px | no horizontal overflow at 320px | scrollWidth = clientWidth at 375 and 320 | pass |
| 4. Repeat and Clear | next Round | Repeat restores last Bets, Clear empties | board 2=5, 10=5 after Repeat, all 0 after Clear | pass |
| 5. Spectator Round | no Bets | balance unchanged, history gains an entry | 990,00 zł before and after, "No bets this round.", history `2, Bonus` | pass |
| 6. Leave during spin | seeded RNG (seed 1, winner "1"), stake 10, leave mid-spin | balance = 1000 - 10 + 20 | 990,00 zł mid-spin, 1 010,00 zł after leaving, still 1 010,00 zł 8 s later | pass |
| 7. Reduced motion | emulateMedia reduce | no transition, wedge highlighted at spin entry, result at 600 ms | no transition in rotor style, wedge 28 highlighted at spin entry, result 601 ms later | pass |
| 8. Keyboard | Tab, Enter, Space | all controls reachable with visible focus, Enter/Space place a chip | 2px outline on chips, spots, Undo, Clear; Enter and Space each placed a chip (10,00 zł on spot 2) | pass |
| Manual: deceleration feel, pointer inside wedge | not done by a human | n/a | see Not verified | not verified |
| Mobile (maestro) | n/a | n/a | n/a | n/a (not selected) |
| Hyper-V lab | n/a | n/a | n/a | n/a (not selected) |

## Evidence

Logs: [01-local-deploy.txt](validation/logs/01-local-deploy.txt), [02-betting-undo-close-result.txt](validation/logs/02-betting-undo-close-result.txt), [03-repeat-clear-spectator.txt](validation/logs/03-repeat-clear-spectator.txt), [04-leave-mid-spin.txt](validation/logs/04-leave-mid-spin.txt), [05-reduced-motion-keyboard-responsive.txt](validation/logs/05-reduced-motion-keyboard-responsive.txt).

![Bets placed, balance unchanged](validation/screenshots/02-betting-placed.png)
![Mid-spin with Top Multiplier shown](validation/screenshots/03-spinning-1280.png)
![Result, 1280px](validation/screenshots/04-result-1280.png)
![Repeat restored last Bets](validation/screenshots/05-repeat.png)
![Spectator Round result](validation/screenshots/06-spectator-result.png)
![Reduced motion: winning wedge highlighted at pointer](validation/screenshots/07-reduced-motion.png)
![Keyboard focus ring](validation/screenshots/08-keyboard-focus.png)
![375px layout](validation/screenshots/09-375.png)
![320px layout](validation/screenshots/10-320.png)

Some screenshots are cropped at the top by the sticky header because the page had scrolled to the controls; the wheel DOM assertions in the logs are the proof for the pointer and wedge checks.

## Issues found

- **Flaky tests under load.** `npm test` failed on the first two full runs (3 tests, then 4: lazy-load tests in `src/router.test.tsx`, plus a `SlotMachine.test.tsx` test timing out waiting for lazy content, and the new "lazy-loads Lucky Wheel Show" test at 5000 ms). It passed 132/132 on the two next full runs and on an isolated run of both files. Commit `6d792fd` already loosened timeouts for this; some lazy-import tests still intermittently exceed their time limit on a loaded machine, which could fail CI.
- Lobby console shows a `favicon.ico` 404 (no favicon in the repo; not caused by this Delivery).

## Not verified

- Manual verification (deceleration feels natural, pointer never on a wedge border, colour contrast 3:1): needs a human; only automated assertions were run. The pointer sat inside the winning wedge in the checked Rounds (rotation arithmetic matched the segment index).
- Playwright "mid-spin" screenshots at 375px and the result screenshot at 375px were not captured separately; 375px and 320px layouts were captured in the betting phase.
