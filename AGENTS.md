# Agent instructions

This repo's rules live in `CLAUDE.md` and `.claude/rules/`. They bind every agent, Codex included. Read them before any change:

- `CLAUDE.md`: project, commands, non-negotiables
- `.claude/rules/engineering.md`: code standard, edge cases, done criteria
- `.claude/rules/geometry.md`, `rendering.md`, `testing.md`, `ui.md`: per-area rules
- `docs/acceptance.md`: the gates your work must pass
- `docs/research/libraries.md`: verified library APIs. Use these and don't guess.

## Short version

- Do only the task you were given, in the files it owns. Note anything else in your final message. Don't fix it.
- Test first: write the failing test, see it fail, then implement.
- Before finishing, run `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check` and `npm run build`, and report the results.
- Rule values come only from `docs/rules-table.md`, with their clause. If one is missing, stop and say so.
- Geometry works in local metres only. React never touches three.js.
- No new dependencies. Don't remove existing UI or behaviour.
- One-line comments only, and only when the reason isn't obvious.
- Don't commit, push or deploy. Leave changes in the working tree for review.
- Don't read or print anything in `private/`.
- Never mention AI, Claude or Codex in code, docs or commit messages.
- Use port 5173 only. Never use 3000 or 8000.
