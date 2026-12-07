# Fix queue 2 from Saad's review

You work alone in your own git worktree on branch `fix-queue-2`. Do the fixes in order.

Read these before any change. They bind you:

- `AGENTS.md` and `CLAUDE.md`
- `.claude/rules/engineering.md`, `geometry.md`, `rendering.md`, `testing.md` and `ui.md`
- `docs/architecture.md` and `docs/handover.md`
- `docs/rules-table.md` and `src/rules/zone-y10.json`, the only sources of rule values. Never change a rule value.

Hard limits:

- Test first for behaviour and logic: write the test, see it fail for the right reason, then write the code. Don't write tests for pure styling (spacing, widths, colours, borders); check those by eye on port 5174.
- Each fix ends with `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check` and `npm run build` green.
- Commit each fix on your branch once it's green:
  - 2 to 3 plain words, no prefixes, no body
  - never mention AI, Codex or Claude
  - stage by explicit path
  - If git refuses to write its index, which happens when the sandbox blocks the main repo's `.git`, leave the work uncommitted and say so. Don't work around it.
- Don't push, merge or deploy.
- No new packages. Don't read `private/`. Port 5173 is Saad's; use 5174.
- Remove only what a fix below says to remove.
- No em dashes, numbering or eyebrows in UI copy.
- One-line comments only, where the reason isn't obvious.
- Update `docs/architecture.md` for new modules and log the fixes in `docs/progress.md`.

## Fixes, in this order

1. **Edge clicks still split edges.**
   - terra-draw's select mode `onLeftClick` adds a corner whenever the click is within `pointerDistance` (12 px) of an edge's midpoint dot. That dot sits where users click to pick a road, and terra-draw runs before our edge picker in `src/map/edgePicking.ts`.
   - Goal: a single click on an edge always picks the road. Adding a corner becomes deliberate.
   - First check in `node_modules/terra-draw` whether midpoints can add a corner on drag only.
     - If yes, use that.
     - If not, stop and write the finding in `docs/progress.md` under "Found" and in your final message. Turning the midpoint dots off hides existing UI, and Saad must approve that.
2. **Red volume and the road height plane.**
   - The engine marks what breaks a rule, per floor:
     - the part of the floor outside the legal envelope at that height (setbacks or height from road), in m²
     - whole floors above the height limit
     - the top floors that push total floor area past the FAR cap
   - The render layer draws those parts red, and the rest of the design as today.
   - The failing check states the amount, for example "220.00 m² outside the envelope".
   - Also draw the road height plane: a translucent sloped sheet rising from the far side of each road at the rule's factor, 2 m up per 1 m across (`heightFactor` from the policy). Use the nearest road per point, as `heightLimitAt` in `src/geometry/envelope.ts` does.
   - Add a Layers toggle "Height plane", which needs the `LayerId` contract to gain a value; update every consumer.
   - Follow `.claude/rules/rendering.md`: translucent fills use `depthWrite: false`, there are no per-frame allocations, and replaced GPU objects are disposed.
3. **Concept cards.** Add a divider under the title row (name and Fits tag). The line drawing is already gone; cards show the picture only.
4. **Setback labels** in `src/map/setbacks.ts` and `src/geometry/ground-setbacks.ts`.
   - Today a label sits flat at the band centre and overlaps both the plot edge and the dashed line. It also shares the edge midpoint with the edge length label.
   - Rotate it along its edge and place it inside the band, a quarter of the way along the edge.
   - When the band is thinner than the text on screen, put it just inside the dashed line.
   - Let map collision hide a label rather than overlap another one.
   - The road labels ("A · Road 12.00 m · 32.73 m") also sit on the edge midpoint dot and on the setback label. Move them off the dot and keep them clear of the setback label.
5. **Try a sample select.**
   - `src/panels/HowToPanel.tsx` hard-codes `value=""`, so the chosen plot never shows.
   - Show the chosen sample until the plot is edited, deleted or redrawn, then go back to "Choose a plot".
6. **Failing checks visible while editing.** In the checks panel (right side), make the status row sticky at the top.
   - When checks fail, it lists them compactly: the name and the amount over, such as "Height from road · 3.20 m over".
   - Each one is clickable: it scrolls to its check row and opens it.

7. **Rules table.** Add simple vertical lines between the columns. Give the Limit column more width; today it wraps a short limit onto four lines.
8. **Check groups open by default.** Every group in the checks panel starts open, not only the failing ones. The user can still close a group.
9. **Panel widths.** Make the left panel much narrower (about 280px, 320px at extra-large) and the right panel a little narrower (about 380px, 440px at extra-large). Update the tokens in `src/ui/tokens.css` and the row in `.claude/rules/ui.md`.
10. **Info tips get cut off.** The tooltip from `src/ui/InfoTip.tsx` is clipped by its container (the check group box has `overflow: hidden`, and the panels scroll). Make it always show in full, by flipping or shifting it to stay on screen or rendering it outside the clipping box.
11. **Plain rule explanations.**
    - The info tips quote the legal wording, which reads like a textbook.
    - Lead each tip with a short plain explanation of what the rule means for this plot, one or two sentences. Example: "The road side of the building must sit back 1/10 of the road width. Wider roads need more space."
    - Keep the official wording below it under a small "Official wording" line. Never change a rule value.
12. **Check row values.**
    - In each one-row summary, colour the actual value by status: green for pass, red for fail.
    - Drop the difference after the separator from the summary. It stays in the opened table.
13. **Sample plots sit on top of real buildings.**
    - A sample is placed at the map centre, and the 3D context buildings inside it still show. The rules say real buildings inside the plot are hidden.
    - Find why they aren't hidden for samples, or for every plot, and fix it.
    - Buildings must come back when the plot moves away or is deleted.
14. **Road edge select doesn't match the map.**
    - With two roads, A and B, the Inputs card shows one "Road edge" select set to A, even after picking B on the map. Users can't tell which road the width slider edits.
    - Find the root cause first and write it in `docs/progress.md`. Then fix it so the select always follows the edge last clicked on the map, and the map highlights the road being edited.
    - Cover these cases:
      - no road
      - one road
      - two or more roads
      - a road removed while selected
      - a vertex added or deleted next to a road (keys stay on the same edge)
      - undo and redo
      - a sample plot loaded
      - a new plot drawn

## Only if Saad has approved them (check `docs/handover.md` "Decisions")

15. Drop the Difference column. Show the gap as a short tag beside the status, only on numeric checks, such as "41.35 m spare" or "3.20 m over".
16. A map note: "Rules assume zone ย.10. Check this plot's zone on the BMA zoning map", linking to https://webportal.bangkok.go.th/public/cpud/page/sub/26113.
17. A third condo concept, podium and tower: a wide low base with a slim tower above, both within the rules.

## Final message

List:

- your commits in order
- the files changed
- the contract changes
- how each fix is tested
- the tails of the five check commands
- what you couldn't verify
