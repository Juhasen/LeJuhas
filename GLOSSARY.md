# Glossary

Domain terms for LeJuhas, a browser casino with play money. Use these words, with these meanings, in code, issues and docs.

## Lobby

The home view at `/`. It lists every available Game and is where the player lands when they open the app or leave a Game.

## Game

A self-contained module that the player can play, reached through its own route slug (`/games/<slug>`). Each Game owns its rules and math and reads and changes the Balance only through the Wallet.

## Wallet

The single store of the player's money. It holds the Balance and the currency it is shown in, and it persists in the browser.

## Balance

The amount of play money in the Wallet. It is a plain number. Changing the currency changes only how the Balance is formatted; there is no currency conversion.

## Spin

One play round of a slot Game. A Spin takes the Bet from the Balance, produces a reel result, and pays out any wins.

## Bet

An amount the player stakes on an outcome. In a slot Game it is the fixed amount staked on each Spin, taken from the Balance when the Spin starts. In a Mines Game it is taken from the Balance when the Round starts. In Lucky Wheel Show it is staked on a segment type during the Betting phase and taken from the Balance when betting closes. On a table Game it is the chips staked on a Hand or table spot before play starts; Double, Split and Insurance in Blackjack take extra chips from the Balance as extra Bets. In Rocket Crash it is taken from the Balance when the Round starts.

## Payline

A line of reel positions that a slot Game evaluates after a Spin. Matching symbols along a Payline produce a win.

## Wild

A special slot symbol that substitutes for any regular paying symbol to complete or extend a winning Payline. It does not substitute for a Scatter.

## Feature

A bonus mode triggered during a Game that plays under special rules—such as multipliers or retriggers—until it finishes.

## Coin

A special slot symbol that displays a cash multiplier of the **Bet** or a **Fixed Jackpot** label instead of paying on a **Payline**. Landing enough Coins in a single **Spin** triggers a **Hold-and-Win** bonus.

## Hold-and-Win

A slot bonus round where triggering **Coin** symbols lock on an otherwise empty grid for a set number of **Respins**, resetting the counter on each new Coin and paying the sum of all locked values when the round ends.

## Respin

A free reel turn inside a bonus round such as **Hold-and-Win** that does not deduct an additional **Bet** from the **Balance**.

## Fixed Jackpot

A named top prize equal to a fixed multiple of the current **Bet** (for example Mini, Minor, Major, or Grand), rather than a progressive pool.

## Cluster

A group of 5 or more identical paying symbols touching horizontally or vertically on a cluster-pays slot grid.

## Tumble

A cascade step inside a Spin in which winning symbols are removed, symbols above fall down, new symbols drop in from the top, and the grid is evaluated again until no winning Cluster remains.

## Multiplier Spot

A grid cell marked when it hosts a winning symbol. On its second hit it carries a 2× multiplier, doubling on each further hit up to the game's cap, and multiplies Cluster wins covering that cell from its second hit onward.

## Scatter

A special slot symbol that can pay anywhere on the reels or trigger a bonus Feature based on how many appear anywhere on the grid, independent of Paylines or Clusters.

## Free Spins

A bonus Feature of complimentary Spins awarded by Scatters that play at the triggering Bet without deducting from the Balance. Wins earned across Free Spins are paid to the Wallet.

## Round

One play cycle of a non-slot Game. In Mines, it runs from the Bet being taken to the Round ending in a Cash out or a Mine hit, and an unfinished Round is persisted and survives a page reload. In Lucky Wheel Show, it is a Betting phase, then the Top Multiplier draw, the wheel spin and the result; Rounds follow each other while the player stays on the Game, and a Round in which the player placed no Bets still runs as a spectator Round. In European Roulette, it runs from placing Bets on table spots through spinning the wheel to settling on the winning Pocket. In Rocket Crash, it runs from the Bet being taken to the rocket reaching its Crash point; cashing out locks in the win while the Round continues to the crash. Do not call a Round a Spin: Spin belongs to slot Games.

## Pocket

One of the 37 numbered compartments on the European Roulette wheel: green `0`, plus 18 red and 18 black numbers from `1` to `36`.

## Tile

One of the 25 cells of the Mines grid. A Tile is hidden until revealed, then shows a Gem or a Mine.

## Gem

A safe Tile. Each revealed Gem raises the Multiplier.

## Mine

A losing Tile. Mine positions are fixed when the Round starts. Revealing one ends the Round and loses the Bet.

## Multiplier

The factor applied to the Bet when the player cashes out. In Mines, after `k` revealed Gems with `m` Mines it is `0.97 / P(k safe picks)`, so the return to player is 97% for every Mine count. In Rocket Crash, it starts at 1.00× and grows over elapsed time until the Crash point. The Multiplier is not rounded; the payout is floored to a whole number.

## Cash out

Ending a player's stake in a Round by taking the current payout (`floor(Bet × Multiplier)`) into the Balance. In Mines it needs at least one revealed Gem; in Rocket Crash it must happen strictly before the Crash point (a tie loses).

## Crash point

The predetermined Multiplier at which a Rocket Crash Round ends. It is drawn before the Round starts and can be 1.00× (an instant crash).

## Auto cash-out

An optional target Multiplier set before a Rocket Crash Round starts. When the Crash point is strictly greater than the target, the stake cashes out automatically at that exact target Multiplier.

## Betting phase

The timed opening part of a Round in which the player places, undoes and clears Bets. When it ends, betting is closed and the placed Bets are taken from the Balance.

## Segment

One of the slices of the Lucky Wheel Show wheel. Each Segment shows a segment type: a number (1, 2, 5 or 10) that pays at those odds, or one of three Bonus Rounds (Double or Split, Crate Hunt, Drop Zone). The player bets on segment types, not on single Segments, and the Segment the wheel stops on decides the Round.

## Bonus Round

A short mini-game triggered when the Lucky Wheel Show wheel stops on a bonus Segment. Only players who bet on that specific bonus segment type win from it; everyone else watches. The three Bonus Rounds are Double or Split (a two-sided coin flip), Crate Hunt (pick one of 48 hidden crates before the timer expires), and Drop Zone (a peg-board ball drop into multiplier slots, with a DOUBLE slot that doubles all slot values and drops again).

## Top Multiplier

A multiplier drawn for one segment type before the wheel spins. If the wheel stops on a Segment of that type, the win on it is multiplied; otherwise the Top Multiplier has no effect.

## Hand

The cards one player (or the dealer) holds in a table Game, with the Bet staked on it. A split Hand is settled separately from its sibling and gets its own result.

## Shoe

The pile of shuffled decks that a table Game deals from. Blackjack uses six decks and reshuffles before the next round once 75% of the Shoe has been dealt (the cut card).

## Push

A tie between the player's Hand and the dealer's Hand. The Bet is returned to the Balance, with no win and no loss.

## Double

Blackjack action on a Hand's first two cards: stake an equal extra Bet, receive exactly one more card, then stand.

## Split

Blackjack action on a pair of equal-value cards: stake an equal second Bet and play two Hands. Allowed once per round; split aces get one card each.

## Insurance

Side Bet of half the Bet (rounded down) offered when the dealer shows an ace. It pays 2:1 if the dealer has blackjack and is lost otherwise.

## Rebet

Table Game shortcut that sets the next Bet to the previous round's Bet (`Rebet`) or to twice that amount (`Rebet x2`). The player still starts the round.

## Round history

The append-only, capped log of every settled Spin or Round across all Games. It persists in the browser and is cleared by Reset wallet. Each entry holds the Game, the time, the Bet, the payout and a short summary. It is separate from the Balance.
