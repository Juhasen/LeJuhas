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

An amount the player stakes on an outcome. In a slot Game it is the fixed amount staked on each Spin, taken from the Balance when the Spin starts. In Lucky Wheel Show it is staked on a segment type during the Betting phase and taken from the Balance when betting closes. On a table Game it is the chips staked on a Hand, built from chips before the deal; Double, Split and Insurance take extra chips from the Balance as extra Bets.

## Payline

A line of reel positions that a slot Game evaluates after a Spin. Matching symbols along a Payline produce a win.

## Round

One play cycle of Lucky Wheel Show: a Betting phase, then the Top Multiplier draw, the wheel spin and the result. Rounds follow each other while the player stays on the Game. A Round in which the player placed no Bets still runs; it is a spectator Round. Do not call a Round a Spin: Spin belongs to slot Games.

## Betting phase

The timed opening part of a Round in which the player places, undoes and clears Bets. When it ends, betting is closed and the placed Bets are taken from the Balance.

## Segment

One of the slices of the Lucky Wheel Show wheel. Each Segment shows a segment type: a number (1, 2, 5 or 10) that pays at those odds, or a bonus. The player bets on segment types, not on single Segments, and the Segment the wheel stops on decides the Round.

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
