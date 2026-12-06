# Iteration 4 session 1 (design controls), then iteration 3 (break-it)

You work alone in your own git worktree on branch `iter4-controls`. Do part A, then part B, in that order.

Read these before any change. They bind you:

- `AGENTS.md` and `CLAUDE.md`
- `.claude/rules/engineering.md`, `geometry.md`, `rendering.md`, `testing.md` and `ui.md`
- `docs/research/master-spec.md` sections 1, 3 and 5. Appendix A is for sources and wording only. Rule values come from `docs/rules-table.md` and `src/rules/zone-y10.json`. If a value you need is missing, stop and say so. Never invent one.
- `docs/architecture.md`, `docs/progress.md` (the "Found" lists), `docs/acceptance.md`

Hard limits:

- Test first: write the test, see it fail for the right reason, then write the code.
- Each concern ends with `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check` and `npm run build` green.
- Commit each concern on your branch as soon as it is done and green:
  - 2 to 3 plain words, such as `design overrides` or `slider ranges`
  - no prefixes and no body
  - never mention AI, Codex or Claude
  - stage by explicit path
- Don't push, merge or deploy.
- No new packages. Don't read `private/`. Port 5173 is Saad's. Use 5174 if you run the app.
- Never remove or hide existing UI or behaviour.
- No em dashes, numbering or eyebrows in UI copy.
- One-line comments only, where the reason isn't obvious.
- You own every file for this task, including `src/types/` and `src/state/`. A contract change updates every consumer in the same commit.
- Update `docs/architecture.md` for new modules and log each part in `docs/progress.md`.

## Part A: live design controls (spec section 1, line 29 and the "Height & massing", "FAR & open space" and "Setbacks" rows)

Saad wants to see how far a design can move once the plot is drawn.

1. **Overrides contract.**
   - Add an optional `overrides` to `EngineRequest`, for the selected concept only. It holds:
     - `floorCount`
     - `floorHeightM` (the default is the existing 3.0 m assumption)
     - `footprintInsetM` (an extra inset beyond the required setbacks)
     - `coverage` (the share of land the footprint may cover)
   - Omitted fields keep the generated value.
   - The engine builds that concept from the overrides. It never caps them silently: a design pushed past a limit shows failing checks with margins, `fits: false`, and a `note`.
   - Classification follows the overridden design's own height and area, as today. The other concept is untouched.
2. **Store.**
   - Overrides are kept per concept id.
   - Actions: set one field, and reset a concept to its generated baseline.
   - Site edits keep valid overrides. When an override no longer makes sense, such as a floor count above what fits, say so in `note`, and keep it rather than dropping it.
   - Plot history, meaning undo and redo, stays as it is.
3. **Bridge.** Send the selected concept's overrides with each request. Latest request wins, as today.
4. **Controls panel.** Put it under the selected design's metrics, using the existing `Slider` from `src/ui`.
   - Sliders: floors, floor height, footprint inset, coverage.
   - Each slider is pre-filled with the generated value and shows its unit. Ranges are named constants. They must reach past the legal limit so a user can see where checks fail.
   - "Reset to generated" button.
   - Metrics, checks and 3D update live while dragging, with no layout jump.
5. **Sample plots.**
   - A "Try a sample" select on the How to use card loads fixtures A to F from `src/fixtures/plots.ts`.
   - It loads the ring placed at the current map centre, with its roads and building type, then focuses the plot.
   - It goes through the store as one history entry, so Undo removes it.
6. **Edge cases to test:**
   - an override that makes the design fail FAR, height or open space: the failing check shows its margin
   - floors set to 1, and to more than fit
   - inset larger than the envelope: the design is empty, with a plain note
   - coverage at 0 and at 1
   - overrides surviving a road width change
   - reset
   - switching concepts keeps each concept's own overrides
   - building type switched mid-drag
   - rapid slider drags: the latest result wins, with no stale flash

## Part B: iteration 3 break-it pass (spec section 5, row 3, plus every edge case in `.claude/rules/engineering.md`)

1. Write engine and store tests for each case below. Fix what breaks, one commit per fix.
   - **Plot shapes:** irregular L and U shapes; narrow, concave and collapsed offsets.
   - **Roads:**
     - corner roads of unequal widths
     - road edges that don't connect (frontage is the longest chain)
     - no road
     - malformed widths: 0, negative and NaN
   - **Corners and history:** moved corners, and road marks kept through midpoint insert, delete, undo and redo.
   - **Thresholds:** 9, 15 and 23 m; 2,000, 10,000 and 30,000 m²; road tiers 6, 10 and 20 m. Test at, just below and just above each.
   - **Reconciliation:** floor areas sum to GFA within 0.01 m²; FAR, OSR and coverage reconcile.
   - **Classification:** class changes caused by Part A overrides.
   - **Worker:** stale responses, worker errors, and a design that can't fit, said plainly.
2. Add a fuzz test that runs at least 400 random plots (convex, concave, thin, with holes in the envelope) through `run`. Every result must be ok or invalid with a named issue, never a throw, and must reconcile. Use a seeded generator, so it repeats.
3. Write `docs/break-it.md`:
   - each case: how it's covered (test name), and its result
   - a short manual browser checklist for Saad: concrete steps and the expected result. You don't need to run the browser.
4. Log what you couldn't fix in `docs/progress.md` under "Found", with the reason.

## Final message

List:

- your commits in order
- the files changed
- the contract changes
- each edge case and how it's covered
- the tails of the five check commands
- what you couldn't verify
- decisions Saad should confirm
