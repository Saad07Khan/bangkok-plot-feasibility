# Fix queue from Saad's review

You work alone in your own git worktree on branch `fix-queue`. Another session is building design sliders on another branch. Don't build sliders or sample plots.

Read these before any change. They bind you:

- `AGENTS.md` and `CLAUDE.md`
- `.claude/rules/engineering.md`, `geometry.md`, `rendering.md`, `testing.md` and `ui.md`
- `docs/architecture.md`
- `docs/rules-table.md` and `src/rules/zone-y10.json`, the only sources of rule values. Never change a rule value.

Hard limits:

- Test first: write the test, see it fail for the right reason, then write the code.
- Each fix ends with `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check` and `npm run build` green.
- Commit each fix on your branch once it's green:
  - 2 to 3 plain words, such as `shorter handle reach`
  - no prefixes and no body
  - never mention AI, Codex or Claude
  - stage by explicit path
- Don't push, merge or deploy.
- No new packages. Don't read `private/`. Port 5173 is Saad's; use 5174 if you run the app.
- Remove only what a fix below says to remove.
- No em dashes, numbering or eyebrows in UI copy.
- One-line comments only, where the reason isn't obvious.
- Update `docs/architecture.md` for new modules and log the fixes in `docs/progress.md`.

## Fixes, in this order

1. **Edge clicks split edges.**
   - The terra-draw select mode in `src/map/drawingModes.ts` keeps its default `pointerDistance` of 40 px. So a click anywhere near an edge's middle hits the midpoint handle, adds a corner, and marks no road.
   - Set the reach to a named constant equal to `EDGE_PICK_RADIUS_PX` (12 px) in `src/map/edges.ts`; share it, don't copy it.
   - Corner dragging and adding a corner by clicking the midpoint dot must still work.
2. **Freehand plots have dozens of tiny edges.**
   - When a freehand stroke finishes, simplify its outline in local metres (Douglas-Peucker) with a named tolerance of 0.5 m, before it becomes the plot.
   - Keep the existing validation: self-intersection, 50 m² minimum, at least 3 corners.
   - Test a wobbly straight side, which becomes one edge, and a real corner, which stays.
3. **Road letters on the map.**
   - The Inputs card names roads "Road edge A, B..." by their order in `plot.roads`. The map's road labels show only width and length.
   - Prefix the map road labels with the same letter, from one shared function used by both, for example "A · Road 12 m · 24.3 m".
4. **Required column too long.**
   - In the checks table, Required shows a short value where a value is enough, such as "≤ 8:1" or "≥ 6 m".
   - Long rule wording, such as the zone ย.10 paragraph, moves into the check's info tooltip. Never delete it.
   - Add a short form next to each rule in the rule data rather than truncating text.
5. **Rename the Margin column to "Difference".** Definition rows, such as FAR definition and OSR definition, have no numeric difference. Move their explanatory note into the tooltip and leave the cell empty or "None".
6. **Classification rows** (high-rise, large building, extra-large; `classCheck` in `src/geometry/checks.ts`).
   - Today they print "Class applied: false" and always show Pass.
   - Give them their own column headings: Actual | Applies when | Applies, with the answer "Yes" or "No".
   - Example: "1,022.70 m² · 6.0 m" | "> 2,000 m², or ≥ 15 m and > 1,000 m²" | "No".
   - Status is an informational tag, not Pass. The full wording goes in the tooltip.
7. **Rules that don't apply.**
   - Checks for rules that don't apply to the selected design leave the main check groups. One example is the high-rise rules on a design under 23 m.
   - List them in one closed "Not applicable to this design" section at the bottom, one line each with the reason, such as "Under 23 m, not high-rise".
   - Classification rows stay in the Classification group.
8. **Setbacks on the map.** Nothing draws them today. Add a map overlay from the result's ground-floor envelope:
   - a light band between each plot edge and the ground-floor envelope outline
   - a dashed setback line
   - a distance label per edge, such as "6 m setback"
   - It updates with road width and plot edits, as the road strips do.
   - Add a Layers toggle "Setbacks". The `LayerId` contract in `src/types/view.ts` gains `setbacks`; update every consumer in the same commit.
9. **Concept card pictures.**
   - Each concept card shows a small line-art isometric drawing of that design's own floors: an SVG built from `design.floors`.
   - Same style as the navbar logo in `src/ui/Logo.tsx`: `currentColor` stroke, no fill, round joins.
   - It updates live with the result, and an empty design draws nothing.
10. **Concept card notes.**
    - Remove informational notes from the concept cards, such as "Over 2 storeys or 8.0 m, the road setback tier applies...". Saad approved this.
    - Notes that say why a design doesn't fit stay on the card.
11. **Number formatting.**
    - Concept cards and check values mix decimals: 1,022.7 next to 3,322.18 m², FAR 1.4 next to 4.55, and check actuals like "1022.70" with no thousands separator.
    - Use one formatter per unit with fixed decimals everywhere: m² and m with 2 decimals, FAR and ratios with 2 decimals.

## Final message

List:

- your commits in order
- the files changed
- the contract changes
- how each fix is tested
- the tails of the five check commands
- what you couldn't verify
