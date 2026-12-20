# Blackjack: single-player table game

Issue: #18

## Problem Statement

The Lobby offers only the Slot Machine. There is no table Game, no way to stake chips on a Hand, and no pure, testable card-game engine. Players cannot play blackjack against a dealer.

## Solution

Add `Blackjack` as the second registered Game at `/games/blackjack`, lazy-loaded through the existing registry and shown in the Lobby. The rules live in pure, seedable modules under `src/games/blackjack/`: card and Shoe creation (`shoe.ts`), hand evaluation (`hand.ts`) and the round state machine (`game.ts`, a plain reducer). The React view (`Blackjack.tsx`) only renders the state, dispatches actions and mirrors every chip movement to the Wallet. Rules: 6-deck Shoe with a 75% cut card, dealer stands on soft 17, dealer peeks for blackjack, blackjack pays 3:2, Hit, Stand, Double, one Split and Insurance.

## User Stories

1. **As a player**, I want to open Blackjack from the Lobby so that I can play a table Game.
2. **As a player**, I want to build my Bet from chips (1, 5, 10, 25, 50, 100) before the deal, and use `Rebet` and `Rebet x2`, so that repeat rounds take one click.
3. **As a player**, I want Hit, Stand, Double and Split, plus Insurance when the dealer shows an ace, so that I can play the full basic game.
4. **As a player**, I want to see hand totals (soft totals as `7 / 17`), dealt-card animation and a result banner per Hand so that I always know where I stand.
5. **As a player**, I want only legal actions enabled, and Double and Split disabled when my Balance cannot cover the extra Bet, so that I cannot overdraw the Wallet.
6. **As a keyboard user**, I want H / S / D / P shortcuts so that I can play without the mouse.
7. **As a developer**, I want shoe, dealing, evaluation and the round flow to be pure and seedable so that every rule is tested without a DOM and the Game's RTP can be simulated.

## Repo facts

- **Build / test / lint / format:** `npm ci`, `npm run build` (`tsc -b && vite build`), `npm test` (`vitest run`), `npm run lint`, `npm run format:check`, `npm run format`. CI (`.github/workflows/ci.yml`) runs format check, lint, test, build.
- **Start / redeploy / health check:** `npm run dev` serves `http://localhost:5173/`. `npm run build && npm run preview` serves `http://localhost:4173/`. Frontend-only SPA, no backend or env vars. Node 24.
- **Compiler and test constraints:** TypeScript `erasableSyntaxOnly` (no `enum`, use `as const`), `verbatimModuleSyntax`, `allowImportingTsExtensions` (import with `.ts` / `.tsx`). `eslint-plugin-react-refresh`: keep non-component exports in `.ts` files. Vitest uses jsdom, `globals: false`; `src/test/setup.ts` resets `useWallet` and `localStorage` after each test.
- **Relevant files and interfaces:**
  - `src/games/registry.ts`: `GameDefinition { slug, name, description, lazy }`, `GAMES` array. `src/games/slot-machine/index.ts` is the pattern for a Game entry (dynamic `import()` of the view).
  - `src/router.tsx` generates `games/<slug>` lazy routes from `GAMES`; `src/views/Lobby.tsx` renders a card per `GAMES` entry. Neither needs a change.
  - `src/wallet/walletStore.ts`: `useWallet` with `balance`, `currency`, `withdraw(n)` (`'ok' | 'invalid' | 'insufficient'`), `credit(n)` (`'ok' | 'invalid'`, clamps at `MAX_BALANCE`). Balance is an integer.
  - `src/games/slot-machine/math.ts` exports `createRng(seed)` (Mulberry32) and `createRandomSeed()`; importers: `math.test.ts`, `reelAnimation.test.ts`, `SlotMachine.tsx`.
  - `src/games/slot-machine/SlotMachine.tsx` (+ `.test.tsx`): prior art for a Game view with an injectable RNG prop, live-region status, `formatBalance` display and `.visually-hidden`.
  - `src/index.css`: tokens `--bg --surface --border --accent --text --text-muted --danger`, press scale `160ms cubic-bezier(0.23, 1, 0.32, 1)`, `prefers-reduced-motion` block.
- **Decisions already made:** ADR `docs/adr/0001-v1-frontend-stack.md` (React, Zustand Wallet, plain CSS, Vitest for pure Game math, no new dependencies). `GLOSSARY.md`: Game, Wallet, Balance, Bet, now also Hand, Shoe, Push. Games change the Balance only through the Wallet.
- **Stack packages:** Web Frontend core: `frontend-design`, `accessibility` (`web-quality-skills:accessibility`). No `PRODUCT.md` or `DESIGN.md`; `src/index.css` is the design authority.

## Implementation Decisions

**Shared RNG: `src/lib/rng.ts` (new)**
- Move `createRng` and `createRandomSeed` out of `slot-machine/math.ts` into `src/lib/rng.ts`. Update the four importers (`slot-machine/math.ts` if it uses them, `math.test.ts`, `reelAnimation.test.ts`, `SlotMachine.tsx`) to import from `../../lib/rng.ts`. No re-export shim is left behind (no outside consumer needs one).

**Cards and Shoe: `src/games/blackjack/shoe.ts` (new, pure)**
- `Rank` = `'A' | '2'..'10' | 'J' | 'Q' | 'K'`, `Suit` = `'S' | 'H' | 'D' | 'C'` (`as const` arrays), `interface Card { rank: Rank; suit: Suit }`.
- `DECKS = 6`, `CUT_CARD = 234` (75% of 312 cards; the Shoe is replaced before the next round once `dealt >= CUT_CARD`).
- `createShoe(rng: () => number): Card[]`: 312 cards, Fisher-Yates shuffled with `rng`. Same seed gives the same Shoe.
- `needsReshuffle(dealt: number): boolean`: `dealt >= CUT_CARD`.

**Hand evaluation: `src/games/blackjack/hand.ts` (new, pure)**
- `cardValue(card)`: A = 1, 2-10 face value, J/Q/K = 10.
- `evaluate(cards): { hard: number; total: number; soft: boolean; bust: boolean; blackjack: boolean }`. `hard` counts every ace as 1. `total` = `hard + 10` when the hand has an ace and `hard + 10 <= 21`, else `hard`. `soft` is true when that +10 applies. `bust` = `hard > 21`. `blackjack` = exactly two cards totalling 21 (the reducer decides whether it counts: never after a split).
- `formatTotal(cards)`: a hard hand shows its total (`16`); a soft hand shows `hard / total` (`A+6` gives `7 / 17`); a total of 21 shows just `21`.

**Round state machine: `src/games/blackjack/game.ts` (new, pure)**
- Constants: `CHIPS = [1, 5, 10, 25, 50, 100] as const`, `MIN_BET = 1`, `MAX_BET = 10_000` (caps a Bet, plus Double and Split, far below `MAX_BALANCE` and stops `Rebet x2` chains building absurd stakes).
- The reducer never stores a Balance. **The live Wallet Balance is passed in every action that can stake chips** (`deal`, `insurance`, `double`, `split`), so legality always uses the live Wallet and a deposit, reset or second tab cannot leave a stale mirror behind.
- State (plain data): `phase: 'betting' | 'insurance' | 'player' | 'settled'`; `shoe: Card[]` (never copied, shared between states) and `dealt: number`; `dealer: Card[]`; `hands: PlayerHand[]` with `PlayerHand { cards; bet; doubled; fromSplit; done; result: HandResult | null; payout }`; `active: number`; `insurance: number` and `insurancePayout: number`; `initialBet: number` (the Bet that opened the round, also what `Rebet` repeats); `staked: number` (total chips taken from the Balance this round: initial Bet, Double, Split, Insurance); `returned: number` (total chips returned to the Balance, `0` until settled); `HandResult = 'blackjack' | 'win' | 'lose' | 'push' | 'bust'`.
- `initialState(seed: number, opts?: { shoe?: Card[]; initialBet?: number })`: `betting` phase, `createShoe(createRng(seed))` unless `opts.shoe` is given (tests stack the Shoe).
- `reduce(state, action): State`. An illegal action returns the same state object. Actions:
  - `{ type: 'deal'; bet; balance; reshuffleSeed }`: valid in `betting` and `settled` (so there is no separate reset action) when `MIN_BET <= bet <= min(MAX_BET, balance)`. First, if `needsReshuffle(dealt)`, replace the Shoe with `createShoe(createRng(reshuffleSeed))` and reset `dealt` to 0 (the cut card is checked before a round, never mid-round). Deal player, dealer, player, dealer (the second dealer card is the hole card); `staked = bet`, `initialBet = bet`. Then:
    - Dealer shows an ace: phase `insurance`.
    - Dealer shows a ten-value card: peek. Dealer blackjack settles the round at once (player blackjack is a `push`, anything else `lose`). Otherwise continue.
    - Player blackjack (the dealer cannot have blackjack here): settle, `blackjack`, `payout = bet + floor(bet * 3 / 2)`.
    - Otherwise phase `player`.
  - `{ type: 'insurance'; take: boolean; balance }`: valid in `insurance`. Cost is `floor(bet / 2)`. `take: true` is illegal when the cost is 0 (bet of 1) or exceeds `balance`; `take: false` is always legal. `take` adds the cost to `staked`. The dealer then peeks: with blackjack the round settles (insurance returns `3 * cost`, stake plus 2:1; the hand is a `push` if the player also has blackjack, else `lose`); without blackjack the insurance is lost (`insurancePayout = 0`) and play continues exactly as after the ace-up peek in `deal` (player blackjack settles, otherwise phase `player`).
  - `{ type: 'hit' | 'stand' }`: valid in `player` for the active hand when it is not `done`.
  - `{ type: 'double'; balance }`: legal when the active hand has exactly two cards, is not `done`, and `balance >= hand.bet`. Split hands qualify except split aces (which are `done`). Adds an equal stake to `staked` and to `hand.bet`, draws exactly one card, ends the hand.
  - `{ type: 'split'; balance }`: legal when there is one hand of two cards of equal value (any two ten-value cards count), it is not `done`, and `balance >= hand.bet`. Adds an equal stake to `staked`, makes two one-card hands (`fromSplit: true`) and deals one card to each. One split per round. Split aces: each hand gets one card and is `done` at once.
  - **Auto-end rule:** a hand is `done` as soon as it busts, reaches total 21 by any route (hit, double, or a card dealt after a split such as 10 + A), is doubled, or is a split ace. A `done` hand accepts no action. When the active hand becomes `done`, `active` moves to the next hand that is not `done`.
  - When no undone hand remains: if every hand busted the dealer does not draw; otherwise the dealer reveals and draws until `total >= 17` (stands on every 17, soft 17 included). Then every hand is settled.
- Settlement per hand: bust loses the Bet; a non-split two-card 21 against a dealer without blackjack is `blackjack` and pays `bet + floor(bet * 3 / 2)`; otherwise a higher total than the dealer (or dealer bust) pays `2 * bet` (`win`); equal totals pay `bet` (`push`); lower loses (`lose`). 21 on a split hand is an ordinary 21. `payout` is the chips returned for that hand. `returned` = sum of hand payouts + `insurancePayout`. Odd Bets: `floor`, so the Balance stays an integer (a Bet of 5 pays 7 profit).
- Selectors (pure, exported):
  - `legalActions(state, balance): { hit; stand; double; split; takeInsurance; declineInsurance }`: the single source of truth for which action buttons and shortcuts are enabled. All false outside the phases above. No `deal` here.
  - `canDeal(state, bet, balance): boolean`: phase is `betting` or `settled` and `MIN_BET <= bet <= min(MAX_BET, balance)`.
  - `dealerUpcard(state)`, `holeCardHidden(state)` (true in `insurance` and `player`).
  - `roundNet(state): number` = `returned - staked`, including the insurance net. `handNet(hand)` = `hand.payout - hand.bet`.
- Shoe depletion is impossible inside a round: the cut card leaves at least 78 cards.

**Wallet bridge and view: `src/games/blackjack/Blackjack.tsx` (new)**
- Props: `createSeed?: () => number` (default `createRandomSeed`, used for the first Shoe and every `reshuffleSeed`) and `createInitialState?: () => State` (tests inject a stacked Shoe through `initialState(seed, { shoe })`).
- State lives in `useState` plus a `stateRef`. **No Wallet call ever happens inside a React reducer** (`main.tsx` uses StrictMode, which double-invokes reducers). One `play(action)` function reads `stateRef.current`, computes `next = reduce(prev, action)`; if `next === prev` it does nothing. Otherwise: `delta = next.staked - prev.staked`; if `delta > 0` call `withdraw(delta)`; if it does not return `'ok'` show `Balance changed; that move was not played.` in the live region and keep `prev` (legality is checked against the live Balance, so this only happens in a race). Then, when `prev.phase !== 'settled' && next.phase === 'settled'` and `next.returned > 0`, call `credit(next.returned)`. Only after that update `stateRef.current` and `setState`. Never call `withdraw` with `delta === 0` (`withdraw(0)` returns `'invalid'`; `insurance { take: false }` has delta 0). `credit` clamps at `MAX_BALANCE`, so at the cap the Wallet can gain less than `roundNet` shows; accepted.
- Keyboard handlers and buttons both call `play`, which reads state through the ref, so there are no stale closures.
- Every enable/disable decision (chips, Deal, Rebet, Rebet x2, Hit, Stand, Double, Split, Insurance) reads the live Wallet Balance via `useWallet` and the pure selectors, never a local copy.
- Betting phase and `pendingBet`: `pendingBet` is view state, not taken from the Wallet until `Deal`. Chip buttons add to it (disabled when the sum would exceed `min(MAX_BET, balance)`); `Clear`; `Deal` (enabled by `canDeal`); `Rebet` sets `pendingBet = state.initialBet` (disabled when `0` or above `balance`); `Rebet x2` sets `2 * state.initialBet` (disabled when above `min(MAX_BET, balance)`). `pendingBet` is cleared to 0 when `Deal` is pressed, so after a round the player builds a Bet again or presses Rebet.
- Empty state: when `balance < MIN_BET` the chips and `Deal` are disabled and the view shows `Not enough balance to play. Add funds in Settings.` in the same live-region style as the Slot Machine hint.
- Table: dealer Hand (hole card face-down while `holeCardHidden`), each player Hand with its Bet, `formatTotal` total, active Hand marker. Once settled each Hand has a banner: result word plus the Hand net (`Blackjack +15`, `Win +10`, `Push 0`, `Lose -10`, `Bust -10`, via `formatBalance`). If insurance was taken an extra line shows `Insurance +x` or `Insurance -x`, and a summary line shows `Round net` from `roundNet`. A note near the Bet reads `Blackjack pays 3:2 (rounded down on odd Bets).` so odd chip Bets are not misleading.
- Insurance prompt: `Take insurance (<cost>)` and `No insurance`, enabled from `legalActions`.
- Action bar: `Hit (H)`, `Stand (S)`, `Double (D)`, `Split (P)` with `aria-keyshortcuts`, each `disabled` from `legalActions`.
- **Shortcuts are scoped to the table, not the document.** The table region (`tabIndex={-1}`, labelled `Blackjack table`) handles `onKeyDown`, so keys only work while focus is inside it (chips, action bar, the region itself); Settings, other pages and the top bar are never affected, and an open Settings dialog is outside the region. Focus moves to the region when a round is dealt. The handler ignores `event.repeat`, Ctrl/Meta/Alt, and `input`/`textarea`/`select` targets, and only acts when `legalActions` allows the action. Every shortcut also has a visible button (WCAG 2.5.4: the shortcuts exist only while the table has focus).
- Reload mid-round: while the phase is `insurance` or `player` the view registers a `beforeunload` handler (browser's generic leave-site prompt), because staked chips are not persisted.
- Dealing animation: each card gets a CSS `deal-in` animation (transform and opacity, 220 ms `cubic-bezier(0.23, 1, 0.32, 1)`), staggered by deal order (80 ms steps). No JS timers; reducer state is never delayed. The `prefers-reduced-motion` block disables it.
- Accessibility: one `role="status"` live region announces progress and results (`Hand 1 wins 20`); cards are text (`K♠`) plus a visually hidden full name; the face-down card reads `Hidden card`; all controls are native `<button>`s with a 44 px minimum target; banners carry text, not only colour.
- `Back to Lobby` link and `<h1>Blackjack</h1>` as in the Slot Machine.

**Registry: `src/games/blackjack/index.ts` (new) and `src/games/registry.ts`**
- `blackjackGame: GameDefinition` with `slug: 'blackjack'`, `name: 'Blackjack'`, `description: '6 decks · blackjack pays 3:2'`, `lazy` importing `./Blackjack.tsx`. Add it to `GAMES` after the Slot Machine. No router or Lobby change.

**Styling: `src/index.css` (append)**
- `.bj` layout, `.bj__card` (with face-down variant), `.bj__chip`, `.bj__banner`, `.deal-in` keyframes. Reuse the press-scale transitions and `:focus-visible`. No horizontal scroll down to 320 px: hands wrap and cards overlap with negative margin on narrow widths.

**Basic-strategy helper: `src/games/blackjack/basicStrategy.ts` (new, plain module, used by the RTP test)**
- `basicStrategy(state, legal): 'hit' | 'stand' | 'double' | 'split'`. Chart for 6 decks, dealer stands soft 17, double after split allowed, one split, no surrender; it never takes insurance (the RTP driver sends `insurance { take: false }` whenever `phase === 'insurance'`).
- Pairs (only when `legal.split`): A,A and 8,8 always; 10,10 never; 9,9 vs 2-6 and 8-9; 7,7 vs 2-7; 6,6 vs 2-6; 4,4 vs 5-6; 3,3 and 2,2 vs 2-7. Otherwise the hand is played by its total.
- Soft totals: A,2 and A,3 double vs 5-6; A,4 and A,5 vs 4-6; A,6 vs 3-6 (all otherwise hit); A,7 double vs 3-6, stand vs 2, 7, 8, hit vs 9, 10, A; A,8 and A,9 stand.
- Hard totals: 8 or less hit; 9 double vs 3-6; 10 double vs 2-9; 11 double vs 2-10 (otherwise hit); 12 stand vs 4-6 else hit; 13-16 stand vs 2-6 else hit; 17+ stand.
- Fallback when the chosen action is not legal: `double` illegal on a soft hand becomes `stand` for A,7 and A,8+ (chart `Ds`) and `hit` for A,2-A,6 (`Dh`); on a hard hand it becomes `hit` (this covers 3+ card hands and split aces). `split` illegal falls through to the total tables above (A,A plays as soft 12, 8,8 as hard 16).

## Testing Decisions

- **Validation platforms:** web
- **Unit / Integration Tests:** `npm test`, `npm run format:check`, `npm run lint`, `npm run build`. Highest seam is the pure reducer plus the pure evaluator; one thin component test covers the Wallet bridge and keys. Prior art: `src/games/slot-machine/math.test.ts` (pure seeded math) and `SlotMachine.test.tsx` (injected RNG, Wallet assertions).
  - `src/games/blackjack/hand.test.ts`: hard total, soft total (`A+6` is `7 / 17`), two aces (`2 / 12`), soft hand that turns hard after a hit (`A+6+10` is 17 hard), bust at 22, 21 shows `21`, `blackjack` only with two cards totalling 21.
  - `src/games/blackjack/shoe.test.ts`: 312 cards (24 of each rank), same seed same order, different seeds differ, `needsReshuffle(233)` false, `needsReshuffle(234)` true.
  - `src/games/blackjack/game.test.ts` (reducer on stacked Shoes via `initialState(seed, { shoe })`, every case deterministic):
    - Player blackjack vs dealer ten-up blackjack: `push`, Bet returned. Player blackjack alone pays `bet + floor(1.5 * bet)` (Bet 10 returns 25, Bet 5 returns 12). Dealer blackjack vs non-blackjack: `lose`, round ends after the peek.
    - Dealer stands on soft 17 (A+6 does not draw) and draws on hard 16; dealer does not draw when every hand busts.
    - Bust loses the Bet; 21 by hit ends the hand automatically; `legalActions` allows no action on a `done` hand.
    - Double: extra stake in `staked`, exactly one card, hand ends, pays 2x Bet on a win; illegal with 3 cards and with `balance < bet`.
    - Split: two Hands settled separately (one `win`, one `lose`); 21 after split pays 1:1 not 3:2; a split Hand dealt 10 + A is `done` at once and the other Hand becomes active; split aces get one card each and cannot hit; no resplit; illegal when `balance < bet`; K + Q may split.
    - Insurance: ace-up offers it; dealer blackjack returns `3 * cost` and nets out the lost Hand (`roundNet` 0 for Bet 10); no blackjack loses it; cost `floor(bet / 2)`; Bet 1 or `balance < cost` cannot take it; `take: false` is always legal and continues play with `staked` unchanged.
    - `staked` / `returned` / `roundNet` are exact for: instant player blackjack (`staked` 10, `returned` 25), instant dealer blackjack, double-then-win, insurance won, insurance lost.
    - Reshuffle at the cut card: after `dealt >= 234` the next `deal` installs a Shoe from `reshuffleSeed` and resets `dealt`; a round crossing the cut card mid-round is not interrupted.
    - `canDeal` / `legalActions` enable only legal actions per phase, including Double and Split off when the passed `balance` is short.
    - Illegal actions (hit in `betting`, deal above `balance`) return the same state object.
  - `src/games/blackjack/rtp.test.ts`: reducer only, no DOM. Fixed seed, flat initial Bet 10, `basicStrategy` for every decision, `insurance { take: false }` whenever `phase === 'insurance'`, constant `balance = 1_000_000` (always enough for Double and Split), `reshuffleSeed` drawn from the seeded rng. **Definition:** RTP = `1 + sum(roundNet(state)) / sum(initialBet)` over all rounds, where `roundNet = returned - staked` (`returned` is gross, so the Double, Split and Insurance stakes must be netted through `staked`; only the initial Bet is in the denominator, the usual house-edge convention). Assert `0.985 <= RTP <= 0.998` after 1 000 000 rounds. No prediction of the exact value is claimed: the standard error is about 0.11 percentage points. The measured RTP is reported in the validation notes. If the test fails, treat it as a rule or strategy bug (compare against the chart above and the expected ~0.5% house edge for these rules) and fix that; never tune the seed or widen the band. Performance: the Shoe array is shared between states (only `dealt` moves), so a round costs a handful of small object copies. The implementer measures the run; if it takes longer than 15 s locally it moves to `npm run test:rtp` (separate Vitest include) and gets its own CI step instead of running in every `npm test`.
  - `src/games/blackjack/Blackjack.test.tsx` (`createInitialState` injects a stacked Shoe, so no seed brute-forcing): Deal withdraws the Bet and a win credits the return exactly once (also under StrictMode); `insurance { take: false }` through the `No insurance` button continues the round (no `withdraw(0)`); Double and Split are disabled when the live Wallet Balance is short, including after a deposit or reset while the round is open; `h s d p` work only when focus is inside the table, are ignored on `repeat`, with Ctrl, and when focus is in Settings; `Rebet` and `Rebet x2` set the pending Bet from the last round's `initialBet`; empty state text and disabled chips at Balance 0; odd-Bet note is rendered.
  - `src/router.test.tsx` (extend): `/` lists `Blackjack`; `/games/blackjack` lazy-loads the view inside the shell.
- **Local Deployment Check:** `npm ci && npm run build && npm run preview`; `http://localhost:4173/` returns 200 and the Lobby shows the `Blackjack` card. Confirm `vite build` emits a separate chunk for the Blackjack view.
- **Web / HTTP Gateway Verification (`playwright-cli`):** against `http://localhost:4173/` with cleared `localStorage`. The production Shoe is random, so this flow asserts invariants over a bounded loop; Split, Insurance and Double outcomes are proven deterministically by the Vitest tests above, and Playwright uses them only when the random Shoe offers them.
  1. Lobby shows `Slot Machine` and `Blackjack` cards; click `Blackjack`; URL is `/games/blackjack`. Screenshots at 1280 px, 375 px and 320 px, no horizontal scroll.
  2. Click chips `25` and `10`; Bet reads 35; `Deal`. TopBar Balance drops by 35 and cards with totals appear.
  3. Play at most 40 rounds, standing on 17+ and hitting otherwise, using buttons and (with the table focused) the H / S / D / P keys, and pressing `No insurance` when offered. Stop early once a Hit, a Stand and a result banner have been seen. After every settled round assert: TopBar Balance equals the Balance before the round plus the shown `Round net`. If a Double, Split or Insurance prompt appears, exercise it and assert the same invariant.
  4. Open Settings, set a low Balance (reset to the preset the Settings dialog allows, then play down) or bet the entire Balance with chip buttons; after `Deal` assert `Double` and `Split` are disabled (Balance 0 cannot cover them). Assert the empty-state text appears at Balance 0 after the round and chips are disabled.
  5. After a settled round click `Rebet` then `Rebet x2`; the pending Bet shows the previous and the doubled amount.
  6. Reload the page mid-round: the browser leave-site prompt appears (`beforeunload`). Reload after a settled round: Balance persists. Emulate `prefers-reduced-motion: reduce` and confirm no deal animation.
- **Mobile App Flow Verification (`maestro`):** n/a (not selected)
- **Hyper-V Lab Verification (`hyperv-lab`):** n/a (not selected)
- **Manual Verification:** Eyeball the deal animation and the result banners; confirm the hole card is revealed only when the dealer plays; confirm the odd-Bet 3:2 note is visible.

## Out of Scope

- Surrender, resplit, multiple split hands, doubling on 3+ cards, side bets (21+3, Perfect Pairs), even money, multi-seat tables.
- Persisting a round in progress, the Shoe or the cut-card position across reloads (only the `beforeunload` warning is in scope).
- Sound, chip-stack art, dealer personality, card-counting and strategy hints in the UI.
- Game history, statistics, leaderboards.
- Changes to the Wallet interface.

## Further Notes

- Glossary: Bet -> chips staked on a play round; on a table Game it is the chips staked on a Hand, and Double, Split and Insurance add extra Bets. (`GLOSSARY.md` changed.)
- Glossary: Hand -> the cards one player or the dealer holds in a table Game, with its Bet; split Hands settle separately. (`GLOSSARY.md` changed.)
- Glossary: Shoe -> the pile of six shuffled decks a table Game deals from, reshuffled before the next round after 75% is dealt. (`GLOSSARY.md` changed.)
- Glossary: Push -> a tie with the dealer; the Bet is returned. (`GLOSSARY.md` changed.)
- Glossary: Double, Split, Insurance, Rebet -> blackjack actions the spec uses as domain terms. (`GLOSSARY.md` changed.)
- ADR: none. The decisions are easy to reverse and follow ADR 0001.
- Unprobed: no external service is used.
- Decided: Odd Bets and 3:2 -> the bonus is rounded down (`floor`) because the Wallet holds integers (Bet 1 pays 1:1, Bet 5 pays 7 profit). Rather than ban odd chips, the UI shows `Blackjack pays 3:2 (rounded down on odd Bets).` next to the Bet. The RTP test uses an even Bet.
- Decided: Insurance cost -> `floor(bet / 2)`, unavailable for a Bet of 1.
- Decided: Dealer peek -> with an ace or ten up the dealer checks for blackjack before the player acts. A player blackjack against a dealer blackjack is a `push`, as the issue requires.
- Decided: Split rule -> any two cards of equal value split (K + Q allowed); one split per round; double after split allowed except on split aces. Matches "once, split aces get one card each".
- Decided: 21 after a split pays 1:1, not 3:2.
- Decided: Who owns the Balance -> the Wallet only. The reducer stores no Balance; each staking action carries the live Balance, so legality cannot go stale. The reducer tracks `staked` and `returned`, and the view turns `staked` deltas into `withdraw` (only when `> 0`) and `returned` into one `credit` at settlement.
- Decided: Shuffle randomness -> the Shoe is built from a seed; `deal` carries a fresh `reshuffleSeed` so the reducer stays pure.
- Decided: Reload mid-round -> not persisted; a `beforeunload` prompt warns while chips are staked. Persisting rounds is a follow-up.
- Decided: Rebet and Rebet x2 -> set the pending Bet only; the player still presses `Deal`. `pendingBet` clears on `Deal`.
- Decided: Shortcuts -> scoped to the focused table region (WCAG 2.5.4), ignoring `repeat`, modifiers and form fields; buttons always exist.
- Decided: Moving `createRng` / `createRandomSeed` to `src/lib/rng.ts` -> Blackjack does not import from the slot module; the three other importers are updated and no re-export shim is kept.
- Decided: Playwright cannot force a Shoe -> no `?seed=` query in the production build; deterministic scenarios live in Vitest.
- Review round 1 (spec-review of #18): findings 1-15 accepted. #9 is resolved with a visible UI note (not an even-Bet rule) and a reworded `MAX_BET` reason. #12 is resolved with a `beforeunload` warning, not persistence. #15: `GLOSSARY.md` normalised to LF. No finding rejected.
