# Coding standards

Read in review, not while implementing. Judgement calls only; lint and types cover the rest.

- Games take an optional `onOpenSettings` prop and show an insufficient-funds hint with a way to top up, as in `src/games/mines/Mines.tsx`, because players otherwise hit a dead disabled button.
- Normalise `,` to `.` in pl-PL numeric inputs, because Polish users type decimal commas.
- Round payouts down and keep that consistent with the RTP test, because rounding up leaks house edge and breaks the test.
- Give animated surfaces a discreet `aria-label` that is not updated every frame, because screen readers would spam it.
- Check text and non-text contrast on game surfaces (WCAG 1.4.3, 1.4.11), because themed game art often falls below the minimum.
- Format amounts in live-region announcements with `formatBalance` (`src/lib/formatBalance.ts`), because spoken and visible amounts must match.
- Callbacks used in effect deps must be stable (`useCallback` or a ref), and use a ref for stale closures, because unstable deps re-run effects and stale closures read old state.
- Outcome-revealing UI (live regions, captions) waits until the animation lands, and the first test asserts the outcome is hidden until reveal, because early announcements spoil the result.
- Prefer `fireEvent` over `userEvent` in loops on large DOMs, because `userEvent` is too slow there.
