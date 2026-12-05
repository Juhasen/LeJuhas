# Validation Report: App scaffold, shell, routing, and domain docs

## Summary

**Result: pass.** This is a re-validation at HEAD `fcc5c1c`, which changed only `.github/workflows/ci.yml` (`actions/checkout@v5` to `@v7`) after the earlier pass at `8110504`. Every check below was run again. All five CI steps from `.github/workflows/ci.yml` exit 0 locally (9/9 Vitest tests pass). The production preview (`:4173`) and dev server (`:5173`) both return 200 and render the shell. Every `playwright-cli` check from the spec's Testing Decisions passes: the top bar shows `LeJuhas`, `1 000,00 zł` and a Settings button over the Lobby, unknown game slugs and paths show "Not found", "Back to Lobby" returns to `/`, there is no horizontal scroll at 375 px (nor at 320 px), and Tab reaches the title link and then the Settings button, each with a visible 2 px gold focus ring. The manual doc checks also pass for `GLOSSARY.md`, the ADR and the CI trigger. One small cosmetic issue is noted below. It does not block.

## Environment

- Worktree: `C:/Users/Krystian/orca/workspaces/LeJuhas/deliver-2`, branch `feat/app-scaffold-shell-routing` (HEAD `fcc5c1c`).
- Node v24.11.0, npm 11.4.1, Vitest 5.1.2, playwright-cli 0.1.24 (Chromium, session `lejuhas2v`).
- Production preview: `npm run preview -- --port 4173 --strictPort` (after `npm run build`), `http://localhost:4173/`.
- Dev server: `npm run dev -- --port 5173 --strictPort`, `http://localhost:5173/`.
- Both servers were started detached and stopped by PID at the end of the run.
- Cluster Lock: not taken. This Delivery runs no deploy, `kubectl` or Hyper-V lab command, so the lock does not apply. On the re-validation run the lock was still held by another worktree (`RUSiW/hyperv-scripts-quality-review`) and was left untouched.

## CI checks

Source: `.github/workflows/ci.yml` (job `check`; `actions/checkout` and `actions/setup-node` skipped, local Node 24 used).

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
| 01 Local deploy: preview serves the shell | `npm run build`, `npm run preview`, `curl` and playwright `eval` on `http://localhost:4173/` | 200, shell rendered | 200; header text `LeJuhas` / `1 000,00 zł`, h1 `Lobby` | pass |
| 01b Dev server starts | `npm run dev`, `curl http://localhost:5173/` | 200 | 200 | pass |
| 01c Unit/integration tests | `npx vitest run --reporter=verbose` | All router and formatBalance cases from the spec pass | 9/9 pass (5 formatBalance, 4 router) | pass |
| 02 `/` top bar and Lobby at 1280 px | playwright `eval` on dev server | Title `LeJuhas` linking to `/`, Balance `1 000,00 zł`, Settings button, h1 `Lobby` | `{"title":"LeJuhas","href":"/","balance":"1 000,00 zł","settings":true,"h1":"Lobby"}` | pass |
| 03 No horizontal scroll at 375 px | `resize 375 800`, then `eval` of `scrollWidth`/`clientWidth` | scrollWidth equals clientWidth | `{"scrollW":375,"clientW":375}`; also `{"scrollW":320,"clientW":320}` at 320 px | pass |
| 04 `/games/unknown` shows Not found | `goto`, then `eval` | h1 `Not found`, Back to Lobby link to `/`, top bar still rendered | `{"h1":"Not found","back":"/","header":true}` | pass |
| 05 Back to Lobby navigates home | `click` "Back to Lobby", then `eval` | URL `/`, h1 `Lobby` | `{"path":"/","h1":"Lobby"}` | pass |
| 06 `/nope` shows Not found | `goto`, then `eval` | h1 `Not found` | `{"path":"/nope","h1":"Not found"}` | pass |
| 07 Tab 1 focuses title link with ring | `press Tab` from page load, then `eval` on `document.activeElement` | `A` "LeJuhas", focus-visible, outline shown | `{"tag":"A","text":"LeJuhas","fv":true,"outline":"solid 2px rgb(230, 181, 74)"}` | pass |
| 08 Tab 2 focuses Settings with ring | `press Tab`, then `eval` | `BUTTON` "Settings", focus-visible, outline shown | `{"tag":"BUTTON","label":"Settings","fv":true,"outline":"solid 2px rgb(230, 181, 74)"}` | pass |
| 09 Console errors | `playwright-cli console` | No errors | 3 messages, 0 errors, 0 warnings (React DevTools info only) | pass |
| 10 Glossary terms | Search `GLOSSARY.md` | Lobby, Game, Wallet, Balance, Spin, Bet, Payline defined | All 7 present | pass |
| 11 ADR content | Read `docs/adr/0001-v1-frontend-stack.md` | Status Accepted, Context, Decision, Consequences, Alternatives; trade-offs; PixiJS upgrade path | All sections present. Status is `Accepted`. Trade-offs cover no backend (per-browser state) and plain CSS limits. PixiJS is named for #5 under its own ADR. | pass |
| 12 CI trigger | Read `.github/workflows/ci.yml` | `on: pull_request` only | `on: pull_request`; checkout step is `actions/checkout@v7` | pass |
| Mobile (Maestro) | n/a | n/a | n/a | n/a (not selected) |
| Hyper-V lab | n/a | n/a | n/a | n/a (not selected) |

## Evidence

Lobby at 1280 px, dev server (check 02). The preview render in check 01 was byte-identical, so it was not attached a second time:

![Lobby at 1280 px](validation/screenshots/02-lobby-1280.png)

Lobby at 375 px (check 03):

![Lobby at 375 px](validation/screenshots/03-lobby-375.png)

`/games/unknown` Not found view (check 04). The `/nope` render in check 06 was byte-identical, and the Lobby after "Back to Lobby" in check 05 matched check 02, so those duplicates were removed:

![Not found for /games/unknown](validation/screenshots/04-games-unknown.png)

Focus ring on the title link after the first Tab (check 07):

![Focus ring on title link](validation/screenshots/07-focus-title.png)

Focus ring on the Settings button after the second Tab (check 08):

![Focus ring on Settings button](validation/screenshots/08-focus-settings.png)

Vitest verbose output:

```text
 ✓ src/lib/formatBalance.test.ts > formatBalance > formats 1000 PLN as 1 000,00 zł
 ✓ src/lib/formatBalance.test.ts > formatBalance > formats 1000 EUR as €1,000.00
 ✓ src/lib/formatBalance.test.ts > formatBalance > formats 1000 USD as $1,000.00
 ✓ src/lib/formatBalance.test.ts > formatBalance > formats 999 PLN as 999,00 zł
 ✓ src/lib/formatBalance.test.ts > formatBalance > formats 1234567.5 PLN as 1 234 567,50 zł
 ✓ src/router.test.tsx > routes > renders the Lobby under the top bar at /
 ✓ src/router.test.tsx > routes > renders Not found for an unknown game slug, keeping the top bar
 ✓ src/router.test.tsx > routes > renders Not found for an unknown path
 ✓ src/router.test.tsx > routes > navigates back to the Lobby from Not found

 Test Files  2 passed (2)
      Tests  9 passed (9)
```

No API calls exist in this Delivery (there is no backend), so there are no `.http` files.

## Issues found

- Cosmetic, non-blocking: when the Settings button has keyboard focus, its 2 px outline with a 2 px offset touches the trailing "ł" of the Balance text (see screenshot 08). A small gap between the Balance and the Gear button would fix it.
- No console errors.

## Not verified

- The CI run on the Delivery PR: no PR exists yet because the push is not part of this stage. The same `run:` steps pass locally. The `uses:` steps, including the new `actions/checkout@v7` with SHA-256 repository support, run only in GitHub Actions and were not exercised here.
