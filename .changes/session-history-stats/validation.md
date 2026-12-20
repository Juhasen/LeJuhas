# Validation Report: Session history and stats across all games

## Summary

Pass. Baseline and CI commands pass (447 tests). All seven web checks from the spec passed on the built app (`vite preview`), including the 320 px layout.

## Environment

- Worktree `C:/Users/Krystian/orca/workspaces/LeJuhas/session-history-stats`, branch `feat/session-history-stats`.
- `npm run build`, then `npx vite preview --port 4173 --strictPort`; playwright-cli 0.1.24, session `session-history-stats`. No shared resources, no lock taken.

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
| Local deployment | build, preview, curl `/` and `/history` | 200 both | 200 and 200 | pass |
| 1 Fresh storage | playwright eval Lobby and History | `No rounds yet` / empty message | as expected | pass |
| 2 Three spins | spin x3, Lobby, History, filters | `3 rounds · net ...`, 3 rows newest first, totals match, Game and date filters work | `3 rounds · net +50,00 zł`; rows 3; Biggest win 30,00 zł; Timber Rush 0 rows; today 3 rows; inverted range 0 rows | pass |
| 3 Reload | reload History | 3 rows persist | 3 rows | pass |
| 4 Corrupt storage | set `{bad`, reload | no crash, empty log | empty message, 0 console errors | pass |
| 5 Currency | switch to USD in Settings | History amounts reformatted | `$10.00`, `-$30.00` | pass |
| 6 320 px | resize 320, assert scrollWidth, check stacked rows | no horizontal scroll, rows stack | 320 <= 320, rows block with labels, Settings reachable | pass |
| 7 Reset wallet | Settings, Reset wallet | History empty, Lobby `No rounds yet` | rows 0, storage entries `[]`, Lobby `No rounds yet` | pass |
| Mobile (maestro) | n/a | n/a | n/a | n/a (not selected) |
| Hyper-V lab | n/a | n/a | n/a | n/a (not selected) |

## Evidence

Text output of every check: [08-local-deployment-and-browser-checks.txt](validation/logs/08-local-deployment-and-browser-checks.txt).

![Empty History](validation/screenshots/01-empty-history.png)
![Three spins in History](validation/screenshots/02-three-spins-history.png)
![Game and date filters](validation/screenshots/03-filters-slot-today.png)
![Corrupt storage](validation/screenshots/04-corrupt-storage.png)
![USD formatting](validation/screenshots/05-currency-usd.png)
![History at 320 px](validation/screenshots/06-history-320px.png)
![Lobby after reset](validation/screenshots/07-after-reset-lobby.png)

## Issues found

None. Console showed 0 errors.

## Not verified

- Manual keyboard-tab pass over the History filters and top-bar link (spec "Manual Verification"): not executed by this automated run.
