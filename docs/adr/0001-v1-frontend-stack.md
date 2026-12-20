# 1. v1 frontend stack

## Status

Accepted

## Context

LeJuhas v1 is a play-money casino that runs entirely in the browser. It needs a Lobby, a Wallet with a persisted Balance, and a set of Games, starting with a Slot Machine. There is no server-side requirement: no accounts, no real money, no shared state between players. The stack must be quick to scaffold, easy for humans and agents to test, and leave room for richer slot visuals later.

## Decision

- **Frontend only.** A Vite + React + TypeScript single-page app. No backend.
- **Routing:** React Router v8 in data mode (`createBrowserRouter`, `RouterProvider` from `react-router/dom`). Games get lazy routes from a game registry (#4).
- **State:** Zustand, with the Wallet persisted to `localStorage` (planned in #3).
- **Styling:** plain global CSS with custom properties. No CSS framework.
- **Testing:** Vitest with jsdom and React Testing Library. Pure Game math is unit tested in Vitest.
- **Quality:** ESLint (flat config with `eslint-config-prettier`) and Prettier.
- **Tooling:** npm with a committed lockfile, Node 24 (`.nvmrc`).
- **CI:** GitHub Actions on pull requests runs format check, lint, tests and build.
- **Currency formatting:** `Intl.NumberFormat` with `style: 'currency'` and `useGrouping: 'always'`, using locale `pl-PL` for PLN, `en-IE` for EUR and `en-US` for USD. `useGrouping: 'always'` is needed because Polish CLDR data otherwise prints `1000,00 zł` instead of `1 000,00 zł`.

## Consequences

- No backend means all state, including the Balance, lives in one browser. Clearing site data resets the Wallet, and progress does not follow the player across devices.
- Plain CSS keeps the shell simple and dependency-free, but limits how rich the slot reel visuals can get.
- Round history (#22) adds a second persisted `localStorage` key, `lejuhas-history`, capped at 5 000 entries (oldest dropped) and cleared by Reset wallet. It follows the Wallet's corrupt-storage fallback. Both keys live in one browser and are lost together when site data is cleared.
- When the Slot Machine visuals in #5 outgrow CSS and Framer Motion, the expected upgrade is PixiJS (or a styling framework for the wider UI). That choice gets its own ADR.

## Alternatives considered

- **A backend (for example FastAPI) with server-side wallets:** rejected for v1. Play money needs no server, and a backend adds deployment and auth work with no player benefit.
- **Next.js or another SSR framework:** rejected. There is no SEO or server rendering need, and a static SPA is simpler to build and host.
- **Redux Toolkit or React context for state:** rejected. Zustand covers one small persisted store with less code.
- **Tailwind or CSS Modules:** rejected for now. Plain CSS with custom properties is enough for a static shell.
- **Jest:** rejected. Vitest shares Vite's config and transform pipeline.
- **PixiJS from the start:** deferred until the slot visuals need it.
