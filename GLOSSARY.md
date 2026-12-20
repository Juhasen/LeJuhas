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

## Wild

A special slot symbol that substitutes for any regular paying symbol to complete or extend a winning Payline. It does not substitute for a Scatter.

## Scatter

A special slot symbol that pays anywhere on the reels as a multiple of the total Bet, regardless of Paylines, and can trigger a Feature.

## Feature

A bonus mode triggered during a Game that plays under special rules—such as multipliers or retriggers—until it finishes.

## Free Spins

A Feature of complimentary Spins played at the triggering Bet without deducting from the Balance. Wins earned across Free Spins are paid to the Wallet.
