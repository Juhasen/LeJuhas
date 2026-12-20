## Agent skills

### Issue tracker

Issues and specs are tracked in GitHub Issues (`Juhasen/LeJuhas`) via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Uses the five default canonical triage labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context repo (`GLOSSARY.md` and `docs/adr/`). See `docs/agents/domain.md`.
A new worktree needs `npm ci` before tests will run.

Review standards: see `CODING_STANDARDS.md` (read in review, not implement).

Game styles live beside the game, not in src/index.css.

While iterating, run `npx vitest run src/games/<game>`; run the full `npm test` once before reporting.
