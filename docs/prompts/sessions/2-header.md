You are one of three parallel sessions building iteration 2 of the Bangkok plot feasibility tool. You work in your own git worktree on your own branch. The other two sessions edit other files at the same time.

Read these before any change. They bind you:

- `AGENTS.md` and `CLAUDE.md`
- `.claude/rules/engineering.md`, plus `geometry.md`, `rendering.md`, `testing.md` and `ui.md` in `.claude/rules/`
- `docs/research/master-spec.md` sections 0 to 5. This is the product spec for the rest of the build. Appendix A is legal research: use it for sources and wording only. Our rule values come from `docs/rules-table.md` and `src/rules/zone-y10.json`. If the two disagree, stop and say so; don't change a value.
- `docs/acceptance.md`, `docs/architecture.md`, `docs/research/libraries.md`
- The contracts in `src/types/`. They're new for this iteration: `Check.category`, `Check.suggestion`, `Design.concept`, `Design.fits`, `Design.note`, `EngineOk.roads` (`RoadStrip`), `EngineOk.notEvaluated`, and `src/types/view.ts` (`LayerId`). The store has `layers` and `setLayerVisible`.

Hard limits:

- Edit only the files your section owns. `src/types/`, `src/fixtures/` and `src/state/` are read-only. If a contract is wrong, stop and say so in your final message.
- Never remove or hide existing UI or behaviour. Saad decides removals.
- Test first: write the test, see it fail, then write the code. Finish with `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check` and `npm run build` all green, and paste their tail in your final message.
- No new packages. Don't commit, push or deploy. Leave changes in the working tree.
- Port 5173 is taken by Saad's dev server. If you need to run the app, use port 5174. Don't read `private/`.
- One-line comments only, and only where the reason isn't obvious. No em dashes in UI copy.
- Your final message lists:
  - files changed
  - tests added
  - each edge case below and how it's covered
  - what you couldn't verify
  - anything you found outside your scope
