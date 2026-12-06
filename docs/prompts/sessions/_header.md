You are one of four parallel sessions building iteration 1 (MVP) of the Bangkok plot feasibility tool. You work in your own git worktree on your own branch. The other sessions are building other modules at the same time.

Before any change, read these. They bind you:

- `AGENTS.md` (Codex) or `CLAUDE.md` (Claude)
- `.claude/rules/engineering.md` and the area rules in `.claude/rules/`
- `docs/build-plan.md`: your section, "Contracts", "Decisions" and "Dependency rules"
- `docs/acceptance.md`
- `docs/research/libraries.md`: verified APIs. Don't guess an API that's documented there.

Hard limits:

- Edit only the files your section owns. `src/types/`, `src/fixtures/` and `src/state/` are read-only. If a contract seems wrong, stop and say so in your final message. Don't change it.
- Test first. Finish with `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check` and `npm run build` all green, and paste their tail in your final message.
- Don't commit, push, deploy or install packages. Leave the changes in the working tree.
- Port 5173 only, never 3000 or 8000. Don't read `private/`.
- Your final message lists:
  - files changed
  - tests added
  - what you couldn't verify
  - anything you found outside your scope
