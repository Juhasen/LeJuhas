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
