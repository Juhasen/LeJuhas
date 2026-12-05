# App scaffold, shell, routing, and domain docs

Issue: #2

## Problem Statement

The LeJuhas repository holds only agent configuration. No runnable app exists, so the later v1 slices (#3 Wallet and Settings, #4 Game registry and Lobby, #5 Slot Machine) have nothing to build on. The repo also has no domain glossary, no record of the v1 stack choice, and no automated quality checks on pull requests.

## Solution

Scaffold a Vite + React + TypeScript single-page app with React Router (data mode), Zustand (installed only), Vitest, React Testing Library, ESLint, and Prettier. Add a dark casino-themed shell: a persistent top bar with the app title as a Lobby link, a formatted Balance placeholder, and a Gear (Settings) button, above an outlet. The outlet renders the Lobby at `/`, and a "Not found" view for `/games/<anything>` and every other unknown path. Add the root `GLOSSARY.md`, the first ADR in `docs/adr/`, and a GitHub Actions CI workflow that runs on pull requests.

## User Stories

1. **As a player**, I want to open the app and see the Lobby under a top bar showing my Balance so that I know where I am and what I can spend.
2. **As a player**, I want an unknown address or game slug to show a "Not found" view with a link back to the Lobby so that I never land on a blank page.
3. **As a player**, I want a Gear button in the top bar so that Settings will be one click away once #3 wires it.
4. **As a contributor (human or agent)**, I want a glossary and a stack ADR so that later issues use the same terms and do not reopen the stack choice.
5. **As a contributor**, I want CI to run format, lint, test, and build on every pull request so that broken code does not reach `main`.

## Repo facts

- **Build / test / lint / format (after this change):** `npm ci`, `npm run dev`, `npm run build`, `npm run lint`, `npm test` (`vitest run`), `npm run format` (`prettier --write .`), `npm run format:check` (`prettier --check .`). Before this change: none documented (repo has no code).
- **Start / redeploy / health check:** `npm run dev` serves on Vite's default `http://localhost:5173/`; `npm run build && npm run preview` serves the build on `http://localhost:4173/`. No env vars. No backend.
- **Local toolchain:** Node v24.11.0, npm 11.4.1.
- **Resolved versions (npm registry, checked 2026-12-06):** create-vite 9.4.0, Vite 8.4.x, React 19.3.x, React Router 8.5.x (peer `react >=19.2.7`), Vitest 5.1.x (peer `vite ^6.4.0 || ^7.0.0 || ^8.0.0`, so Vite 8 is compatible), @testing-library/react 16.3.x, TypeScript ~6.0, ESLint 10.
- **Current repo contents:** `AGENTS.md`, `CLAUDE.md` (`@AGENTS.md`), `docs/agents/{domain,issue-tracker,triage-labels}.md`. No `src/`, no `package.json`.
- **Relevant files and interfaces (new):** `src/main.tsx`, `src/router.tsx` (exports `routes: RouteObject[]`), `src/shell/AppShell.tsx`, `src/shell/TopBar.tsx`, `src/views/Lobby.tsx`, `src/views/NotFound.tsx`, `src/lib/formatBalance.ts`, `src/index.css`, `src/test/setup.ts`, `src/router.test.tsx`, `GLOSSARY.md`, `docs/adr/0001-v1-frontend-stack.md`, `.github/workflows/ci.yml`, `.nvmrc`, `.prettierrc.json`, `.prettierignore`.
- **React Router:** v8, import from `react-router`; `RouterProvider` from `react-router/dom`. Data mode: `createBrowserRouter` in the app, `createMemoryRouter` in tests.
- **Decisions already made:** Issue #1 sets the v1 direction: Vite + React + TS, React Router with a lazy game registry (#4), Zustand persisted to `localStorage` (#3), `Intl.NumberFormat` with `PLN` default, Vitest for pure game math, English UI, dark casino theme. `docs/agents/domain.md` sets the glossary at repo root `GLOSSARY.md` and ADRs in `docs/adr/`. The human chose the root path over the issue's `docs/GLOSSARY.md`.
- **Issue tracker:** GitHub Issues `Juhasen/LeJuhas` via `gh`.
- **Stack packages:** Web Frontend core loaded: `emil:emil-design-eng`, `impeccable:impeccable`, `web-quality-skills:accessibility`. No specialized skills (no motion or layout work beyond a static shell).

## Implementation Decisions

**Scaffold**
- The repo root is not empty, so do not scaffold into it directly. Run `npx create-vite@9.4.0 .scaffold --template react-ts --eslint --no-devtools --no-immediate --no-interactive`. This creates a new `.scaffold/` directory with no prompts. `--eslint` is required: create-vite 9 defaults React templates to Oxlint. Move every file from `.scaffold/` to the repo root except `README.md`, including the dotfile `.gitignore`, then delete `.scaffold/`. Set `package.json` `name` to `lejuhas`. Then delete the template demo content (counter, logos, `App.css`, `public/vite.svg`, `src/assets/`). Keep the template's ESLint flat config and `tsconfig*` files.
- Dependencies: `react`, `react-dom`, `react-router`, `zustand`. Dev dependencies on top of the template: `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `prettier`, `eslint-config-prettier`. Use npm and commit `package-lock.json`.
- Zustand is installed but not imported anywhere. #3 adds the wallet store.
- `.nvmrc` contains `24`. `package.json` `engines.node` is `>=24`.
- Vitest config goes in `vite.config.ts` under `test`: `environment: 'jsdom'`, `setupFiles: './src/test/setup.ts'` (imports `@testing-library/jest-dom/vitest`), `globals: false`. Add `vitest/config` typing as needed so `tsc -b` passes.
- Prettier: `.prettierrc.json` holds `{ "singleQuote": true }`. All other options stay default. `.prettierignore` lists `dist`, `coverage`, `package-lock.json`, `.changes`. Add `eslint-config-prettier` last in the ESLint config so stylistic rules do not conflict.
- `index.html`: `<html lang="en">`, `<title>LeJuhas</title>`, `<meta name="color-scheme" content="dark">`.

**Routing (`src/router.tsx`)**
- Export `routes: RouteObject[]` so tests can build a memory router from the same tree:
  - `/` uses the `AppShell` component, with children:
    - `index`: `Lobby`
    - `games/:slug`: `NotFound` (no registry exists yet; #4 replaces this element with a registry lookup that falls back to `NotFound`)
    - `*`: `NotFound`
- `src/main.tsx` creates `createBrowserRouter(routes)` once at module level and renders `<RouterProvider router={router} />` inside `StrictMode`.
- No loaders, no lazy routes, no error boundary beyond the router default (#4 adds lazy game routes).

**Shell**
- `AppShell` renders `<TopBar />`, then `<main id="main"><Outlet /></main>`.
- `TopBar` renders a `<header>` containing:
  - `<Link to="/">LeJuhas</Link>` as the app title and Lobby link.
  - The Balance: exactly `<output aria-label="Balance">{formatBalance(PLACEHOLDER_BALANCE, 'PLN')}</output>`. `output` has the `status` role, which permits `aria-label`. It shows `formatBalance(1000, 'PLN')` = `1 000,00 zł`. The `1000` is a named constant `PLACEHOLDER_BALANCE` in `TopBar.tsx`, marked with a comment that #3 replaces it with the wallet store.
  - `<button type="button" aria-label="Settings">` with an inline SVG gear (`aria-hidden="true"`). It has no click handler; #3 wires the Settings modal.
  - Nothing else in the top bar.
- `formatBalance(amount: number, currency: 'PLN' | 'EUR' | 'USD'): string` in `src/lib/formatBalance.ts` uses `Intl.NumberFormat` with locale `pl-PL` for PLN, `en-IE` for EUR (gives `€1,000.00`, matching issue #1's example; the human's choice), `en-US` for USD, with `style: 'currency'` and `useGrouping: 'always'`. #3 reuses it. `useGrouping: 'always'` is required: Polish CLDR sets minimum grouping digits to 2, so default `pl-PL` output is `1000,00 zł` (checked on Node 24), while issue #1 expects `1 000,00 zł`. Note: `pl-PL` output uses a non-breaking space (U+00A0) as the group and currency separator. Tests must compare against the `Intl` output or normalize whitespace, not a literal ASCII space.
- `Lobby` renders `<h1>Lobby</h1>` and `<p>No games available yet.</p>`. It has no cards and no placeholders.
- `NotFound` renders `<h1>Not found</h1>`, one sentence ("This page or game does not exist."), and `<Link to="/">Back to Lobby</Link>`.

**Styling (`src/index.css`, plain CSS)**
- Plain global CSS with custom properties on `:root`. No CSS framework, no CSS Modules.
- Tokens: a near-black green-tinted background, a raised surface for the top bar, a gold accent for the title and focus ring, a primary text color and a muted text color. Choose the hex values at implementation time. Text must meet 4.5:1 contrast against its background. The focus ring must meet 3:1.
- Global focus ring: `a:focus-visible, button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }`. It covers the title link, the "Back to Lobby" link, and the Gear button. The accent must reach 3:1 against both the top-bar surface and the page background.
- Top bar: full-width flex row, title left, Balance and Gear right, sticky at top. Balance uses `font-variant-numeric: tabular-nums`.
- Gear button: at least 44×44 px hit area, uses the global focus ring, `:active { transform: scale(0.97) }` with `transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1)`. Gate any hover style behind `@media (hover: hover) and (pointer: fine)`.
- Include a `prefers-reduced-motion: reduce` block that removes the press transform transition.
- System font stack. No web fonts.
- Layout works at 320 px width with no horizontal scroll.

**Docs**
- `GLOSSARY.md` at repo root defines `Lobby`, `Game`, `Wallet`, `Balance`, `Spin`, `Bet`, `Payline`, one short paragraph each, consistent with issue #1's meanings:
  - Wallet holds the Balance and currency.
  - Balance is a number with no currency conversion.
  - A Game is a self-contained module with a route slug.
  - A Bet is the fixed amount staked per Spin.
  - A Payline is a reel-position line evaluated for wins.
- `docs/adr/0001-v1-frontend-stack.md` covers Status (Accepted), Context, Decision, Consequences, and Alternatives considered. Content:
  - Records: frontend-only Vite + React + TS, React Router v8 data mode, Zustand with `localStorage` persistence (planned in #3), plain CSS with custom properties, Vitest + Testing Library, ESLint + Prettier, npm, Node 24, GitHub Actions CI on pull requests, and currency formatting via `Intl.NumberFormat` (`pl-PL` for PLN, `en-IE` for EUR, `en-US` for USD, `useGrouping: 'always'`).
  - Trade-offs: no backend means state is per-browser only; plain CSS limits slot visuals.
  - Names PixiJS (or a styling framework) as the expected upgrade when slot reel visuals in #5 outgrow CSS / Framer Motion, to be decided in its own ADR.

**CI (`.github/workflows/ci.yml`)**
- Trigger: `on: pull_request` only. No push trigger.
- Top-level `permissions: contents: read`.
- `concurrency: { group: ci-${{ github.event.pull_request.number }}, cancel-in-progress: true }`.
- One job on `ubuntu-latest`: `actions/checkout`, then `actions/setup-node` with `node-version-file: .nvmrc` and `cache: npm`.
- Then run, in order: `npm ci`, `npm run format:check`, `npm run lint`, `npm test`, `npm run build`.

## Testing Decisions

- **Validation platforms:** web
- **Unit / Integration Tests:** `npm test` (Vitest, jsdom). `src/router.test.tsx` renders `createMemoryRouter(routes, { initialEntries: [path] })` and asserts:
  - `/`: heading "Lobby" is shown; the top bar has the "LeJuhas" link to `/`, `getByLabelText('Balance')` with text content equal to `formatBalance(1000, 'PLN')`, and a button named "Settings".
  - `/games/unknown`: heading "Not found" and a "Back to Lobby" link with `href="/"`; the top bar is still rendered.
  - `/does-not-exist`: heading "Not found".
  - Clicking "Back to Lobby" from `/games/unknown` shows heading "Lobby".
  - `src/lib/formatBalance.test.ts`: PLN 1000 normalizes (U+00A0 to space) to `1 000,00 zł`, EUR 1000 to `€1,000.00`, USD 1000 to `$1,000.00`, PLN 999 to `999,00 zł`, PLN 1234567.5 to `1 234 567,50 zł`.
  - Also must pass: `npm run format:check`, `npm run lint`, `npm run build` (includes `tsc -b`).
- **Local Deployment Check:** `npm ci && npm run build && npm run preview`, then `http://localhost:4173/` returns 200 and renders the shell. `npm run dev` serves `http://localhost:5173/`.
- **Web / HTTP Gateway Verification (`playwright-cli`):** against the dev server:
  1. Open `/`. Assert the top bar shows "LeJuhas", `1 000,00 zł`, and a "Settings" button, and the "Lobby" heading is visible. Screenshot at 1280 px and 375 px width. Assert no horizontal scroll at 375 px.
  2. Open `/games/unknown`. Assert the "Not found" heading. Click "Back to Lobby". Assert URL `/` and the "Lobby" heading.
  3. Open `/nope`. Assert the "Not found" heading.
  4. Keyboard: Tab from page load reaches the title link, then the Settings button, each with a visible focus ring.
- **Mobile App Flow Verification (`maestro`):** n/a (not selected)
- **Hyper-V Lab Verification (`hyperv-lab`):** n/a (not selected)
- **Manual Verification:** Inspect `GLOSSARY.md` for all seven terms and `docs/adr/0001-v1-frontend-stack.md` for rationale and trade-offs. Confirm `.github/workflows/ci.yml` triggers only on `pull_request`. The CI run on the Delivery PR must pass.

## Out of Scope

- Wallet store, `localStorage` persistence, currency switching, Settings modal, Add money, Reset wallet (#3). The Gear button does nothing in this change.
- Game registry, lazy game routes, Lobby game cards (#4).
- Slot Machine, Framer Motion, PixiJS (#5).
- Any styling framework (Tailwind, CSS Modules, etc.).
- CI on push to `main`, Node version matrix, deployment.
- Skip link: the top bar has only two focusable controls before `main`.

## Further Notes

- The glossary lives at root `GLOSSARY.md`, not `docs/GLOSSARY.md` as issue #2 states. The human chose to keep the existing repo convention from `docs/agents/domain.md`, which agent skills read.
- `/games/:slug` is a separate route now, even though it renders the same `NotFound` as `*`. #4 then only swaps the element, without restructuring the tree.
- Hardcoding the Balance placeholder instead of creating a throwaway Zustand store keeps #3 the single owner of wallet state.
- Plain CSS was chosen for speed. The human expects a richer rendering or styling stack for the slots later; the ADR records that as a future decision.
- React Router's current major is 8 (8.5.3), not 7 as issue #1 implies by date. The data-mode imports are unchanged (`react-router`, `react-router/dom`), so the spec targets v8.
- Spec review: findings 1–6 were all accepted. None were rejected.
