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

The fixed amount staked on each Spin. It is taken from the Balance when the Spin starts.

## Payline

A line of reel positions that a slot Game evaluates after a Spin. Matching symbols along a Payline produce a win.

## Cluster

A group of 5 or more identical paying symbols touching horizontally or vertically on a cluster-pays slot grid.

## Tumble

A cascade step inside a Spin in which winning symbols are removed, symbols above fall down, new symbols drop in from the top, and the grid is evaluated again until no winning Cluster remains.

## Multiplier Spot

A grid cell marked when it hosts a winning symbol. On its second hit it carries a 2× multiplier, doubling on each further hit up to the game's cap, and multiplies Cluster wins covering that cell from its second hit onward.

## Scatter

A special symbol that triggers a bonus feature based on how many appear anywhere on the grid, independent of Paylines or Clusters.

## Free Spins

A bonus round of Spins awarded by Scatters that play at the triggering Bet without deducting from the Balance.
