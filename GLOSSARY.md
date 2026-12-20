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

The amount staked on one play of a Game: a Spin or a Round. It is taken from the Balance when the play starts.

## Payline

A line of reel positions that a slot Game evaluates after a Spin. Matching symbols along a Payline produce a win.

## Round

One play of a Mines Game, from the Bet being taken to the Round ending in a Cash out or a Mine hit. An unfinished Round is persisted and survives a page reload.

## Tile

One of the 25 cells of the Mines grid. A Tile is hidden until revealed, then shows a Gem or a Mine.

## Gem

A safe Tile. Each revealed Gem raises the Multiplier.

## Mine

A losing Tile. Mine positions are fixed when the Round starts. Revealing one ends the Round and loses the Bet.

## Multiplier

The factor applied to the Bet when the player cashes out. After `k` revealed Gems with `m` Mines it is `0.97 / P(k safe picks)`, so the return to player is 97% for every Mine count. The Multiplier is not rounded; the payout is floored to a whole number.

## Cash out

Ending a Round by taking the current payout (`floor(Bet × Multiplier)`) into the Balance. Needs at least one revealed Gem.
