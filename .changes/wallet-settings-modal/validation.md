# Validation Report: Wallet persistence, currency formatting, and Settings modal

## Summary

**Result: pass.**

All 5 CI steps exit 0. Vitest ran 49 tests in 4 files and all passed.
The production preview serves `1 000,00 zł`. On the dev server, Playwright ran all 10 steps of the spec's flow and they passed:

- First-visit defaults with no stored key.
- The dialog opens with focus inside, with no horizontal scroll at 375px and 320px.
- EUR formatting and its persisted payload.
- The preset add survives a reload.
- Invalid custom amounts are rejected.
- A custom add works.
- Reset wallet works.
- Esc clears the dialog and returns focus to the Gear button.
- Focus is trapped in the dialog and each control shows a focus ring.
- Corrupted storage falls back to the defaults.

The manual checks also passed: reduced motion, backdrop clicks, clicks 2px inside the panel edge, and the instant close.

## Environment

- Worktree: `C:/Users/Krystian/orca/workspaces/LeJuhas/wallet-settings-modal`, branch `feat/wallet-settings-modal` (HEAD `c61d84c`).
- Node `v24.11.0`, playwright-cli `0.1.24` (Chromium, headless).
- Preview: `npm run preview -- --port 4173 --strictPort` at `http://localhost:4173/` (after `npm run build`). It returned HTTP 200.
- Dev: `npm run dev -- --port 5173 --strictPort` at `http://localhost:5173/`. It returned HTTP 200.
- Both servers ran detached and were stopped by PID at the end.
- Browser session: `playwright-cli -s=wsm`. `localStorage` was cleared before step 1.
- No backend, no cluster and no Hyper-V lab are involved. The Cluster Lock was `free` for the whole run.

## CI checks

Source: `.github/workflows/ci.yml` (job `check`, on `pull_request`).

| Job | Working directory | Command | Exit code |
|---|---|---|---|
| check | `.` | `npm ci` | 0 |
| check | `.` | `npm run format:check` | 0 |
| check | `.` | `npm run lint` | 0 |
| check | `.` | `npm test` | 0 |
| check | `.` | `npm run build` | 0 |

`npm test`: `Test Files  4 passed (4)`, `Tests  49 passed (49)`.

## Checks

| Check | Method | Expected | Actual | Result |
|---|---|---|---|---|
| 01 Local deployment (preview) | `curl` + playwright at :4173 | 200, top bar `1 000,00 zł` | 200, `"1 000,00 zł"` | pass |
| 02 Step 1: first visit | playwright at :5173, cleared storage | `1 000,00 zł`, no `lejuhas-wallet` key | `1 000,00 zł`, key `null` | pass |
| 03 Step 2: dialog opens, focus inside, 1280/375/320 | playwright | dialog `Settings` open, focus inside, no h-scroll at 375/320 | `open: true`, focus on `Close settings`. 375: scrollWidth 375 = clientWidth 375, dialog right edge at 356. 320: scrollWidth 320 = clientWidth 320, right edge at 301 | pass |
| 04 Step 3: EUR | playwright | top bar and modal `€1,000.00`, LS `{state:{balance:1000,currency:'EUR'},version:1}` | both `€1,000.00`, LS `{"state":{"balance":1000,"currency":"EUR"},"version":1}` | pass |
| 05 Step 4: `+1 000` and reload | playwright | `€2,000.00` persists with EUR | `€2,000.00`, status `Added €1,000.00`. After the reload: `€2,000.00`, LS `{"state":{"balance":2000,"currency":"EUR"},"version":1}` | pass |
| 06 Step 5: invalid `0`, `-5`, `abc` | playwright | error shown, Balance unchanged | each value: `Enter a whole amount from 1 to 1 000 000.`, `aria-invalid="true"`, `aria-describedby="custom-amount-error"`, the typed value kept, Balance `€2,000.00` | pass |
| 07 Step 6: custom `250` | playwright | `€2,250.00` | `€2,250.00`, input empty, error removed, `aria-invalid` removed, status `Added €250.00` | pass |
| 08 Step 7: Reset wallet | playwright | `€1,000.00` and `Wallet reset` | `€1,000.00`, status `Wallet reset`, currency still EUR | pass |
| 09 Step 8: Esc with `abc` typed | playwright | dialog closed, focus on `Settings`, reopened dialog clean | `closed: true`, focus `aria-label="Settings"`. On reopen: input `""`, no error element, no `aria-invalid`, status `""` | pass |
| 10 Step 9: Tab trap and focus ring | playwright, 20× Tab | Tab cycles only through dialog controls, each with a visible ring | The cycle is Close, EUR (checked radio), +100, +500, +1 000, Custom amount, Add, Reset wallet, then one stop on `BODY`, then back to Close. Each control matches `:focus-visible` with `solid 2px rgb(230, 181, 74)`. No control behind the dialog got focus (see Issues found) | pass |
| 11 Step 10: corrupted storage | playwright, set LS and reload | `1 000,00 zł`, no console error that breaks rendering | `'{not json'` gave `1 000,00 zł` with 0 console errors. `{"state":{"balance":-5,"currency":"GBP"},"version":1}` gave `1 000,00 zł` with 0 console errors. The Gear button was visible both times | pass |
| 12 Manual: reduced motion | `page.emulateMedia({reducedMotion:'reduce'})` | fade without scale | Reduced: transition `opacity 0.2s`, start `transform: none`, running transitions `opacity` only. Default: transitions `opacity, transform 0.2s`, start `matrix(0.95…)`, end `none` | pass |
| 13 Manual: backdrop click | playwright `mouse.click` | closes | The far corner (10,790), 2px outside the left edge and 2px outside the top edge each closed the dialog. Focus went back to `Settings` | pass |
| 14 Manual: click inside the panel, 2px inside the edge | playwright `mouse.click` | stays open | center, 2px inside the left/top/right/bottom edge, 0.5px (on the border), 1.5px and the (4,4) and (6,6) corner points all stayed open. `elementFromPoint` returned `settings__panel` for each | pass |
| 15 Manual: no exit animation | playwright | instant close | right after Esc: `display: none`, `document.getAnimations().length === 0` | pass |
| Mobile (maestro) | - | - | - | n/a (not selected) |
| Hyper-V lab | - | - | - | n/a (not selected) |

## Evidence

![Production preview top bar shows 1 000,00 zł](validation/screenshots/01-preview-topbar.png)

![Settings dialog at 1280px, focus on Close](validation/screenshots/02-dialog-1280.png)

![Settings dialog at 375px, no horizontal scroll](validation/screenshots/03-dialog-375.png)

![Settings dialog at 320px, presets wrap, no horizontal scroll](validation/screenshots/04-dialog-320.png)

![EUR selected, top bar and modal show €1,000.00](validation/screenshots/05-eur.png)

![After +1 000 and a reload, €2,000.00 persists](validation/screenshots/06-reload-persist.png)

![Custom amount abc rejected with the error text and a red input](validation/screenshots/07-invalid-abc.png)

![Custom 250 added, €2,250.00, status Added €250.00](validation/screenshots/08-add-250.png)

![Reset wallet gives €1,000.00, status Wallet reset](validation/screenshots/09-reset.png)

![Keyboard focus ring on the +1 000 preset](validation/screenshots/10-focus-ring.png)

![Corrupted storage falls back to 1 000,00 zł (both payloads render identically; one image kept)](validation/screenshots/11-corrupt-storage.png)

![Dialog opened with prefers-reduced-motion: reduce](validation/screenshots/12-reduced-motion-open.png)

## Issues found

- Tab from `Reset wallet` stops once on `BODY` before it wraps to `Close settings`. This is Chromium's native `showModal()` behavior: focus leaves to the document or browser chrome, and in headed Chrome it reaches the address bar. No inert page control behind the dialog received focus. This is not a defect of the Delivery.
- A click at (2,2) from the dialog's top-left corner closes the dialog. That point lies outside the 12px border radius (14.1px from the radius center), so it is visually the backdrop. Clicks 2px inside the straight edges and inside the rounded corner, at (4,4) and (6,6), keep it open.
- The preview server logs a `404` for `/favicon.ico`. This was not introduced by this Delivery. There were no other console errors. On the dev server the only console entry was the React DevTools info message.

## Not verified

None.
