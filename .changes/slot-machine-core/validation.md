# Validation Report: Game registry, Lobby launcher, and playable Slot Machine core

## Summary

**PASS.** All 5 CI checks from `.github/workflows/ci.yml` exited with code `0` (90/90 Vitest tests passed, `vite build` emitted a separate lazy JS chunk for `SlotMachine`), and all web UI, responsive layout, wallet persistence, unknown-route fallback, keyboard accessibility, reduced-motion, and console checks passed against the local `npm run preview` server at `http://localhost:4173/`.

## Environment

- Worktree: `C:/Users/Krystian/orca/workspaces/LeJuhas/slot-machine-core`
- Branch: `feat/slot-machine-core` (base: `main`)
- Local server command: `npm run preview -- --port 4173 --strictPort` (`http://localhost:4173/`)
- Browser session: `-s=slot-machine-core`
- Tool versions: Node `v24.11.0`, npm `11.4.1`, `playwright-cli` `0.1.24`

## CI checks

Source: `.github/workflows/ci.yml`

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
| Local preview health & lazy chunk | `npm run preview` + `curl.exe` + `vite build` output | HTTP 200 at `http://localhost:4173/` and separate lazy JS chunk for `SlotMachine` | HTTP `200` at `http://localhost:4173/`; `vite build` emitted `dist/assets/SlotMachine-BDOogpxF.js` (`3.78 kB` / `1.67 kB` gzip) separate from `dist/assets/index-BBxJk1OK.js` (`325.63 kB`) | pass |
| Lobby renders Slot Machine card without placeholders | `playwright-cli` at 1280px and 375px with cleared `localStorage` | `Slot Machine` card visible, no "Coming soon" text | `h1="Lobby"`, 1 card (`Slot Machine`, `3×3 classic reels · 5 paylines`, `href="/games/slot-machine"`), `hasComingSoon=false` | pass |
| Launch Slot Machine & responsive layout | `playwright-cli` click card; inspect at 1280px, 375px, 320px | URL `/games/slot-machine`, TopBar `1 000,00 zł`, 3×3 grid (9 cells), bet presets `1/5/10/25/50`, `Spin` button, no horizontal scroll at 375px and 320px | URL `http://localhost:4173/games/slot-machine`, TopBar `LeJuhas 1 000,00 zł`, `cellCount=9`, bets `1,5,10(checked),25,50`, `spinDisabled=false`, `scrollWidth===innerWidth` at 1280px, 375px (`375<=375`), and 320px (`320<=320`) | pass |
| Bet 25, Spin, Balance update & reload persistence | `playwright-cli` select bet `25`, click `Spin`, reload | Status updates, Balance reflects `-25 + payout`, reload preserves updated Balance | After spin: `betChecked="25"`, `statusText="Spin 1: No win. Try again."`, TopBar `975,00 zł`, `localStorage['lejuhas-wallet']` `balance=975`. After reload: TopBar `975,00 zł`, `balance=975` preserved | pass |
| Unknown game route (`/games/unknown`) | `playwright-cli` `goto /games/unknown` | `Not found` heading and `Back to Lobby` link render with TopBar intact | `h1="Not found"`, `backLinkText="Back to Lobby"`, `backLinkHref="/"`, `topBarVisible=true` | pass |
| Keyboard navigation & focus rings | `playwright-cli` Tab/Enter on `/`, Tab/Arrow keys/Tab on `/games/slot-machine` | Enter launches game, Arrow keys move across bet presets with visible focus rings, Tab reaches `Spin` | Lobby card focused (`outline: rgb(230, 181, 74) solid 2px`), Enter opened `/games/slot-machine`; Tab focused bet `10`, `ArrowRight` → `25` → `50` with `outline: rgb(230, 181, 74) solid 2px`; next Tab focused `BUTTON.slot__spin` (`Spin`) with `outline: rgb(230, 181, 74) solid 2px` | pass |
| Reduced motion (`prefers-reduced-motion: reduce`) | `playwright-cli` `set-reduced-motion reduce` + computed style check | Button/card press scale transitions disabled | `matchMedia('(prefers-reduced-motion: reduce)').matches=true`, `.slot__spin` computed `transition="none"`, active `@media (prefers-reduced-motion: reduce)` rule sets `transition: none` and `transform: none` on `.game-card` and `.slot__spin` | pass |
| Browser console errors | `playwright-cli console` | Zero console errors | `Total messages: 0 (Errors: 0, Warnings: 0)` | pass |
| Mobile App Flow Verification (`maestro`) | `maestro-cli` | Not selected for this Delivery | n/a (not selected) | n/a (not selected) |
| Hyper-V Lab Verification (`hyperv-lab`) | `hyperv-lab` | Not selected for this Delivery | n/a (not selected) | n/a (not selected) |

## Evidence

### Build output (lazy chunk verification)

```text
dist/index.html                        0.44 kB │ gzip:   0.27 kB
dist/assets/index-BAyxdEms.css         7.72 kB │ gzip:   1.95 kB
dist/assets/SlotMachine-BDOogpxF.js    3.78 kB │ gzip:   1.67 kB
dist/assets/index-BBxJk1OK.js        325.63 kB │ gzip: 103.17 kB
```

### Browser assertion outputs (`playwright-cli -s=slot-machine-core`)

```json
{
  "lobby": {
    "url": "http://localhost:4173/",
    "h1": "Lobby",
    "cards": [{ "title": "Slot Machine", "desc": "3×3 classic reels · 5 paylines", "href": "/games/slot-machine" }],
    "hasComingSoon": false
  },
  "slot1280": {
    "url": "http://localhost:4173/games/slot-machine",
    "h1": "Slot Machine",
    "topBarVisible": true,
    "balanceText": "LeJuhas 1 000,00 zł",
    "cellCount": 9,
    "bets": [
      { "value": "1", "checked": false },
      { "value": "5", "checked": false },
      { "value": "10", "checked": true },
      { "value": "25", "checked": false },
      { "value": "50", "checked": false }
    ],
    "spinDisabled": false,
    "statusText": "Select a bet and press Spin.",
    "overflow1280": false
  },
  "responsive": {
    "375": { "innerWidth": 375, "scrollWidth": 375, "noHorizontalScroll": true },
    "320": { "innerWidth": 320, "scrollWidth": 320, "noHorizontalScroll": true }
  },
  "spin": {
    "betChecked": "25",
    "statusText": "Spin 1: No win. Try again.",
    "balanceText": "LeJuhas 975,00 zł",
    "walletStorage": "{\"state\":{\"balance\":975,\"currency\":\"PLN\"},\"version\":1}"
  },
  "reload": {
    "url": "http://localhost:4173/games/slot-machine",
    "statusText": "Select a bet and press Spin.",
    "balanceText": "LeJuhas 975,00 zł",
    "walletStorage": "{\"state\":{\"balance\":975,\"currency\":\"PLN\"},\"version\":1}"
  },
  "unknown": {
    "url": "http://localhost:4173/games/unknown",
    "h1": "Not found",
    "backLinkText": "Back to Lobby",
    "backLinkHref": "/",
    "topBarVisible": true
  },
  "keyboard": {
    "lobbyCardFocused": true,
    "lobbyCardOutline": "rgb(230, 181, 74) solid 2px",
    "navigatedUrl": "http://localhost:4173/games/slot-machine",
    "betFocusedInitial": { "value": "10", "labelOutline": "rgb(230, 181, 74) solid 2px" },
    "betAfterArrowRight": { "value": "25", "checked": true, "labelOutline": "rgb(230, 181, 74) solid 2px" },
    "betAfterSecondArrowRight": { "value": "50", "checked": true, "labelOutline": "rgb(230, 181, 74) solid 2px" },
    "spinAfterTab": { "tag": "BUTTON", "className": "slot__spin", "text": "Spin", "outline": "rgb(230, 181, 74) solid 2px" }
  },
  "reducedMotion": {
    "prefersReducedMotion": true,
    "spinTransition": "none"
  },
  "console": "Total messages: 0 (Errors: 0, Warnings: 0)"
}
```

### Screenshots

![Lobby at 1280px](validation/screenshots/01-lobby-1280.png)

![Lobby at 375px](validation/screenshots/02-lobby-375.png)

![Slot Machine at 1280px](validation/screenshots/03-slot-machine-1280.png)

![Slot Machine at 375px](validation/screenshots/04-slot-machine-375.png)

![Slot Machine at 320px](validation/screenshots/05-slot-machine-320.png)

![Slot Machine after bet 25 spin](validation/screenshots/06-slot-machine-after-spin.png)

![Slot Machine after reload with persisted balance](validation/screenshots/07-slot-machine-after-reload.png)

![Unknown game route Not found](validation/screenshots/08-unknown-game.png)

![Keyboard focus ring on Bet 50](validation/screenshots/09-keyboard-focus.png)

## Issues found

None.

## Not verified

None.
