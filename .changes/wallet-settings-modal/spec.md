# Wallet persistence, currency formatting, and Settings modal

Issue: #3

## Problem Statement

The top bar shows a hardcoded placeholder Balance (`PLACEHOLDER_BALANCE = 1000`, always `PLN`), and the Gear button does nothing. No Wallet store exists. The player cannot change the display currency, add play money, or reset the Wallet. Nothing persists across reloads. Later Games (#4, #5) need one Wallet to read and change the Balance.

## Solution

Add a Zustand Wallet store, persisted to `localStorage` with the `persist` middleware. It holds a whole-number Balance (default `1000`) and a Currency (default `PLN`). Pure validation helpers sit next to the store. A custom `merge` validates the persisted state, so a corrupted or invalid payload falls back to the defaults. The top bar reads the Balance and Currency from the store. The Gear button opens a native `<dialog>` modal (`showModal()`) that contains:

- the live Balance,
- a Currency radio group (`PLN`, `EUR`, `USD`) that applies instantly,
- Add money presets (`+100`, `+500`, `+1 000`),
- a validated custom whole-number amount,
- a Reset wallet button.

Currency changes only the formatting, through the existing `formatBalance`. The Balance is never converted.

## User Stories

1. **As a first-time player**, I want to start with `1 000,00 zł` so that I can play right away.
2. **As a player**, I want my Balance and currency to survive a reload so that I keep my progress.
3. **As a player**, I want to show my Balance in `PLN`, `EUR` or `USD` so that it reads in a familiar format, without the number changing.
4. **As a player**, I want to add play money with one tap or a custom amount so that I can keep playing after losses.
5. **As a player**, I want invalid amounts rejected with a clear message so that I know what to fix.
6. **As a player**, I want to reset my Wallet to `1 000` so that I can start over.
7. **As a player whose stored data is broken**, I want the app to start with the defaults instead of crashing.
8. **As a keyboard or screen-reader user**, I want the Settings modal to trap focus, close on Esc, return focus to the Gear button, and announce changes.
9. **As a Game author (#4, #5)**, I want one Wallet store, separate from the UI, to read and change the Balance through.

## Repo facts

- **Build / test / lint / format:** `npm ci`, `npm run build` (`tsc -b && vite build`), `npm test` (`vitest run`), `npm run lint` (`eslint .`), `npm run format:check` (`prettier --check .`), `npm run format`. CI (`.github/workflows/ci.yml`) runs on pull requests: format check, then lint, test, build.
- **Start / redeploy / health check:** `npm run dev` serves `http://localhost:5173/`. `npm run build && npm run preview` serves `http://localhost:4173/`. No env vars and no backend. Node 24 (`.nvmrc`).
- **Test setup:** Vitest with jsdom. `globals: false`, so import `describe`/`it`/`expect` from `vitest`. `src/test/setup.ts` imports `@testing-library/jest-dom/vitest` and registers `afterEach(cleanup)`. Router tests render `createMemoryRouter(routes, { initialEntries })` from `src/router.tsx`.
- **Relevant files and interfaces:**
  - `src/lib/formatBalance.ts` exports `type Currency = 'PLN' | 'EUR' | 'USD'` and `formatBalance(amount, currency)`. It uses `Intl.NumberFormat` (`pl-PL`/`en-IE`/`en-US`, `style: 'currency'`, `useGrouping: 'always'`). Output contains U+00A0, so tests normalize it or compare against `formatBalance`.
  - `src/shell/TopBar.tsx` contains `PLACEHOLDER_BALANCE`, `<output aria-label="Balance" className="top-bar__balance">`, and `<button type="button" aria-label="Settings" className="icon-button">` with an inline gear SVG and no handler.
  - `src/shell/AppShell.tsx`: `TopBar` + `<main id="main"><Outlet/></main>`.
  - `src/router.test.tsx` asserts the Balance text equals `formatBalance(1000, 'PLN')`.
  - `src/index.css` holds the tokens `--bg`, `--surface`, `--border`, `--accent`, `--text`, `--text-muted`, the global `a:focus-visible, button:focus-visible` ring, the `.icon-button` press scale with `cubic-bezier(0.23, 1, 0.32, 1)`, and a `prefers-reduced-motion` block.
- **Dependencies:** `zustand@^5.1.0` is already installed and not yet imported. No new dependencies.
- **Decisions already made:**
  - ADR `docs/adr/0001-v1-frontend-stack.md`: Zustand Wallet persisted to `localStorage`; plain global CSS with custom properties; `Intl.NumberFormat` locales per currency; no backend.
  - `GLOSSARY.md`: the Wallet holds the Balance and the currency. The Balance is a plain number, and changing the currency only changes formatting, with no conversion. Games change the Balance only through the Wallet.
- **Stack packages:** Web Frontend core: `emil:emil-design-eng`, `impeccable:impeccable` (no PRODUCT.md or DESIGN.md exists, so the incumbent CSS is the design authority for this narrow extension), `web-quality-skills:accessibility`. No specialized skills.

## Implementation Decisions

**Wallet store: `src/wallet/walletStore.ts` (new; no React imports except the Zustand `create` hook)**
- Constants:
  - `DEFAULT_BALANCE = 1000`
  - `DEFAULT_CURRENCY: Currency = 'PLN'`
  - `CURRENCIES = ['PLN', 'EUR', 'USD'] as const`
  - `MAX_ADD = 1_000_000`
  - `MAX_BALANCE = 1_000_000_000`
  - `PRESET_AMOUNTS = [100, 500, 1000]`
- Reuse `Currency` from `src/lib/formatBalance.ts`. Do not redefine it.
- Pure helper `parseAddAmount(raw: string): number | null`:
  - Trim the input, then accept only `/^\d+$/`.
  - Convert it to a number and accept only `1 <= n <= MAX_ADD`.
  - Return `null` for anything else: empty, `0`, negative, decimal, exponent, non-numeric, or over the cap.
- Store `useWallet = create<WalletState>()(persist(...))`. State and actions:
  - `balance: number`, `currency: Currency`.
  - `deposit(amount: number): 'ok' | 'invalid' | 'limit'`:
    - Return `'invalid'` unless `Number.isInteger(amount) && amount >= 1 && amount <= MAX_ADD`.
    - Return `'limit'` if `balance + amount > MAX_BALANCE`.
    - Otherwise add the amount and return `'ok'`.
    - A rejected deposit leaves the state unchanged.
    - Presets and the custom input both go through `deposit`.
  - `setCurrency(currency: Currency)`: changes only `currency`.
  - `reset()`: sets `balance` to `DEFAULT_BALANCE` and keeps `currency`.
  - No withdraw or bet action. #5 adds the one it needs.
- Persist options:
  - `name: 'lejuhas-wallet'`, `version: 1`.
  - `partialize: ({ balance, currency }) => ({ balance, currency })`.
  - The default `createJSONStorage(() => localStorage)`.
  - Custom `merge(persisted, current)`: the persisted state is valid only when it is a non-null object with `Number.isInteger(balance)`, `0 <= balance <= MAX_BALANCE`, and a `currency` in `CURRENCIES`. `persisted` may be `undefined`, and the non-null-object check covers that case.
    - If it is valid, return `{ ...current, balance, currency }`.
    - Otherwise return `{ ...current, balance: DEFAULT_BALANCE, currency: DEFAULT_CURRENCY }`. Never return bare `current`: on `persist.rehydrate()`, `current` is the live state, not the defaults.
    - Validate both fields together: never keep half of a bad payload.
  - Unparseable JSON makes `createJSONStorage` throw inside hydration. Zustand's persist catches the error, and the state stays at the defaults. The tests must prove this works without a crash.
  - No `migrate`. On a stored version other than `1`, Zustand v5 persist logs `console.error("State loaded from storage couldn't be migrated since no migrate function was provided")`, then calls `merge(undefined, current)`, and the defaults apply. This `console.error` is expected.
  - Persist does not write on hydration from empty storage. The `lejuhas-wallet` key first appears after the first state change.

**Top bar: `src/shell/TopBar.tsx`**
- Remove `PLACEHOLDER_BALANCE`.
- Read `balance` and `currency` with `useWallet` selectors. Render `formatBalance(balance, currency)` in the existing `<output aria-label="Balance">`.
- The Gear button gets `aria-haspopup="dialog"` and an `onClick` that calls `dialogRef.current?.showModal()`.
- Render `<SettingsDialog ref={dialogRef} />` inside `TopBar`. `dialogRef` is `useRef<HTMLDialogElement>(null)`.

**Settings modal: `src/shell/SettingsDialog.tsx` (new)**
- Root element: `<dialog ref={ref} aria-labelledby="settings-title" className="settings">`. React 19 passes `ref` as a prop, so no `forwardRef` is needed. Type the prop as `ref: RefObject<HTMLDialogElement | null>`. The component passes the ref straight to `<dialog>` and never reads `.current` itself.
- An inner wrapper `<div className="settings__panel">` holds all the content. `.settings` has `padding: 0`, which overrides the UA `1em`. All padding goes on `.settings__panel`, so the panel covers the whole dialog box.
- Backdrop click: `onClick` on the `<dialog>` checks `event.target === event.currentTarget` and then calls `event.currentTarget.close()`. Because the panel covers the dialog box, only backdrop clicks hit the dialog element itself.
- Esc closes the dialog natively. Focus returns to the Gear button natively.
- Header: `<h2 id="settings-title">Settings</h2>`, then `<output aria-label="Current balance" aria-live="off">{formatBalance(balance, currency)}</output>`. `aria-live="off"` leaves the status line as the single announcement. Then the close button: `<form method="dialog"><button aria-label="Close settings" className="icon-button">` with an × SVG (`aria-hidden`)`</button></form>`. It closes natively with no JS. `showModal()` focuses the first focusable control.
- Clearing: an `onClose` handler on the `<dialog>` resets the custom input value, the error, `aria-invalid` and the status line. Every close path (Esc, close button, backdrop) fires it. Any successful action (preset, custom add, currency change, reset) clears the error and `aria-invalid`. A failed custom add keeps the typed value.
- Currency: `<fieldset><legend>Currency</legend>` with three native `<input type="radio" name="currency">`. Each radio's `<label>` reads `PLN`, `EUR` or `USD`. The radios are checked from the store, and `onChange` calls `setCurrency`. They are styled as a segmented control with visually hidden radios and labels as segments. A focus ring shows on the label via `:has(:focus-visible)`, and the checked segment uses `--accent`. There is no Save button.
- Add money: `<section aria-labelledby="add-money-title">` with `<h3 id="add-money-title">Add money</h3>`.
  - Three preset buttons with the labels `+100`, `+500`, `+1 000`. Format the labels with `Intl.NumberFormat('pl-PL', { useGrouping: 'always' })`, or hardcode them. The labels are currency-agnostic.
  - A `<form>` with `<label for="custom-amount">Custom amount</label>` and a controlled `<input id="custom-amount" type="text" inputMode="numeric" autoComplete="off">`, plus a submit button `Add`.
    - `type="text"` keeps raw strings such as `abc` or `1e3` visible to `parseAddAmount`, which is the only validator.
    - It also avoids browser value sanitization and mouse-wheel changes.
    - No `min`/`max`/`pattern` attributes, so no browser validation bubble appears.
  - On submit, `preventDefault`, then run `parseAddAmount(value)`:
    - If it returns `null`, show `Enter a whole amount from 1 to 1 000 000.`
    - If `deposit` returns `'limit'`, show `Balance limit reached.`
    - In both error cases, set `aria-invalid="true"` on the input and link it to the error `<p id="custom-amount-error">` with `aria-describedby`.
    - On `'ok'`, clear the input and the error.
  - A preset that returns `'limit'` shows `Balance limit reached.` in the status line below.
- Reset: `<button type="button">Reset wallet</button>`. It needs no confirmation. It calls `reset()`.
- Status line: one `<p role="status" className="settings__status">`. It shows `Wallet reset` after a reset, `Added ${formatBalance(amount, currency)}` after a successful add (for example `Added 500,00 zł`), and `Balance limit reached.` after a preset that hits the limit. Clear it on the next action and when the dialog closes.
- The modal stays open after every action.

**Styling: `src/index.css` (append, plain CSS, existing tokens only)**
- Dialog:
  - `.settings`: `--surface` background, `1px solid var(--border)`, 12px radius, `color: var(--text)`.
  - Width `min(28rem, calc(100vw - 2rem))`. Centered with the native dialog positioning.
  - `::backdrop` is a dark translucent scrim (for example `rgb(0 0 0 / 0.6)`).
- Motion: open only, with an instant close.
  - Open with `opacity 0→1` and `transform: scale(0.95)→scale(1)`, 200ms `cubic-bezier(0.23, 1, 0.32, 1)`.
  - Set `transition: opacity 200ms, transform 200ms` on `.settings[open]`, with start values in `@starting-style { .settings[open] { opacity: 0; transform: scale(0.95); } }`.
  - Do not transition `display` or `overlay`, so a closed dialog goes straight to `display: none`.
  - Keep `transform-origin: center`.
  - Backdrop: `.settings[open]::backdrop` transitions `opacity` over 200ms, starting from `@starting-style { .settings[open]::backdrop { opacity: 0; } }`.
  - Under `prefers-reduced-motion: reduce`, keep the opacity fade and drop the scale.
- Buttons: presets, Add and Reset get at least 44px height and reuse the `scale(0.97)` `:active` press with the reduced-motion override. Gate hover styles behind `@media (hover: hover) and (pointer: fine)`. Extend the global focus-ring selector to `input:focus-visible`.
- Errors: the error text must meet 4.5:1 contrast on `--surface`. Add a `--danger` token if no existing token fits. Pair the error with text, not color alone.
- Layout: no horizontal scroll at 320px. Presets wrap.

**Tests that need the store reset**
- In `src/test/setup.ts`, add to `afterEach`, in this order: `useWallet.setState({ balance: DEFAULT_BALANCE, currency: DEFAULT_CURRENCY })`, then `localStorage.clear()`. Persist's `setState` writes to storage, so clearing last leaves storage empty. Existing router tests then still see `1 000,00 zł`.
- If jsdom lacks `HTMLDialogElement.prototype.showModal` or `close`, add a minimal polyfill in `src/test/setup.ts`. It toggles the `open` attribute, and `close` dispatches a `close` event.

## Testing Decisions

- **Validation platforms:** web
- **Unit / Integration Tests:** `npm test`, plus `npm run format:check`, `npm run lint`, `npm run build`.
  - `src/wallet/walletStore.test.ts`:
    - First visit: with empty storage, `vi.resetModules()` and then a fresh `await import('./walletStore.ts')` give `1000`/`PLN`, and the `lejuhas-wallet` key is still absent.
    - `deposit(100)` makes `1100` and returns `'ok'`.
    - `deposit` rejects `0`, `-5`, `12.5`, `NaN` and `MAX_ADD + 1` with `'invalid'`, and the state is unchanged.
    - `deposit` returns `'limit'` when the result would exceed `MAX_BALANCE`, and the state is unchanged. A deposit that lands exactly on `MAX_BALANCE` returns `'ok'`.
    - `setCurrency('EUR')` keeps the Balance number.
    - `reset()` restores `1000` and keeps the currency.
    - Writes persist to `localStorage['lejuhas-wallet']` as `{ state: { balance, currency }, version: 1 }`.
    - A valid stored payload rehydrates through `useWallet.persist.rehydrate()`.
    - Each of these payloads rehydrates to `1000`/`PLN` without throwing: invalid JSON (`'{not json'`), `null` state, string balance, negative balance, non-integer balance, balance over `MAX_BALANCE`, unknown currency `'GBP'`, missing fields, and `version: 0`.
      - Before each rehydrate, first `deposit(500)` and `setCurrency('EUR')`, then write the bad payload. This proves `merge` restores the defaults rather than keeping the live state.
      - The `version: 0` case spies on `console.error` with `vi.spyOn(console, 'error').mockImplementation(() => {})`, asserts that it was called, and restores the spy afterwards.
  - `parseAddAmount`:
    - Accepts `'1'`, `' 250 '` and `'1000000'`.
    - Rejects `''`, `'0'`, `'-5'`, `'12.5'`, `'1e3'`, `'abc'` and `'1000001'`.
  - `src/shell/SettingsDialog.test.tsx`, rendered through `createMemoryRouter(routes)` at `/`:
    - Clicking `Settings` opens a dialog named `Settings`.
    - Choosing `EUR` makes the top bar Balance equal `formatBalance(1000, 'EUR')`.
    - `+500` makes `1500`.
    - A custom `250` plus `Add` makes `1750` and clears the input.
    - A custom `0` shows the error text, sets `aria-invalid="true"` on the input, and leaves the Balance unchanged.
    - A custom `1000001` shows the error.
    - `Reset wallet` makes `1000` and the status `Wallet reset`.
    - `Close settings` closes the dialog.
  - Keep `src/lib/formatBalance.test.ts` unchanged. `src/router.test.tsx` must still pass.
- **Local Deployment Check:** run `npm ci && npm run build && npm run preview`. `http://localhost:4173/` must return 200 and render the top bar with `1 000,00 zł`.
- **Web / HTTP Gateway Verification (`playwright-cli`):** run against the dev server at `http://localhost:5173/`, starting from cleared `localStorage`.
  1. Open `/`. Assert the Balance shows `1 000,00 zł` and the `lejuhas-wallet` key is absent.
  2. Click `Settings`. Assert the `Settings` dialog is open and focus is inside it. Screenshot at 1280px, 375px and 320px width. Assert no horizontal scroll at 375px and 320px.
  3. Choose `EUR`. Assert the top bar and the modal both show `€1,000.00`. Assert `localStorage['lejuhas-wallet']` now holds `{ state: { balance: 1000, currency: 'EUR' }, version: 1 }`.
  4. Click `+1 000`. Assert `€2,000.00`. Reload. Assert `€2,000.00` persists with `EUR`.
  5. Reopen Settings. For each custom value `0`, `-5` and `abc`, click `Add`. Assert the error message and an unchanged Balance.
  6. Enter `250` and click `Add`. Assert `€2,250.00`.
  7. Click `Reset wallet`. Assert `€1,000.00` and `Wallet reset`.
  8. Type `abc` into the custom field without submitting, then press `Escape`. Assert the dialog is closed and focus is on the `Settings` button. Reopen the dialog. Assert the custom field is empty and no error shows.
  9. Keyboard: with the dialog open, Tab cycles only through the dialog controls, and each control shows a visible focus ring.
  10. Set `localStorage['lejuhas-wallet']` to `'{not json'` and reload. Assert `1 000,00 zł` and no console error that breaks rendering. Repeat with `{"state":{"balance":-5,"currency":"GBP"},"version":1}`.
- **Mobile App Flow Verification (`maestro`):** n/a (not selected)
- **Hyper-V Lab Verification (`hyperv-lab`):** n/a (not selected)
- **Manual Verification:** With `prefers-reduced-motion: reduce` emulated, the dialog fades without scaling. A click on the backdrop closes the dialog. A click inside the panel does not close it, including a click 2px inside the panel's edge. Closing has no exit animation.

## Out of Scope

- Withdraw or bet actions, Game integration, and Spin payouts (#4, #5).
- Currency conversion or exchange rates.
- A confirmation step for Reset wallet.
- Decimal amounts.
- Cross-tab sync of the Wallet (the `storage` event).
- Persist migrations: no earlier stored version exists.
- A drawer or side-sheet variant.
- PRODUCT.md or DESIGN.md creation (`impeccable init`).

## Further Notes

- Human decisions taken during grilling:
  - Native centered `<dialog>` modal, not a drawer.
  - Whole numbers only.
  - Each custom add is capped at `1 000 000`, and the Balance ceiling is `1 000 000 000`.
  - Reset needs no confirmation and keeps the currency.
  - The modal stays open after actions and shows the live Balance.
  - The currency radio group applies instantly.
- The Balance ceiling keeps the formatted Balance short enough for the top bar and far below `Number.MAX_SAFE_INTEGER`.
- Validation lives in `merge`, not in a custom `PersistStorage`. That keeps the stock storage and puts the shape check in one place. Unparseable JSON is covered by persist's own hydration error handling.
- Reset keeps the currency because the issue says Reset restores the Balance only. Currency is a display preference, not money.
- `parseAddAmount` is separate from `deposit`. The UI needs a string-to-number check, while `deposit` guards every caller, including future Games.
- Spec review round 1: all 11 findings were accepted and fixed. None were rejected.
