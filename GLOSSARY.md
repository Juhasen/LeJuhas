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

## Coin

A special slot symbol that displays a cash multiplier of the **Bet** or a **Fixed Jackpot** label instead of paying on a **Payline**. Landing enough Coins in a single **Spin** triggers a **Hold-and-Win** bonus.

## Hold-and-Win

A slot bonus round where triggering **Coin** symbols lock on an otherwise empty grid for a set number of **Respins**, resetting the counter on each new Coin and paying the sum of all locked values when the round ends.

## Respin

A free reel turn inside a bonus round such as **Hold-and-Win** that does not deduct an additional **Bet** from the **Balance**.

## Fixed Jackpot

A named top prize equal to a fixed multiple of the current **Bet** (for example Mini, Minor, Major, or Grand), rather than a progressive pool.
