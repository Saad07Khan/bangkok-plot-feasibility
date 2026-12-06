# Acceptance: how each iteration is tested

Each iteration passes only when all three gates hold:

1. The automated checks are green: `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run build` (CLAUDE.md).
2. The benchmarks below are met.
3. The click-through is done on the deployed URL by Saad.

A failed gate means the iteration isn't done.

## Trace: brief to criteria

Every criterion below traces to a line in `docs/brief.md`, the plan or the rules table. Targets marked "set by us" are our own numbers for a line in the brief that gives none; Saad approved them on 2026-12-06.

| Brief line (`docs/brief.md`)                                           | Criteria                                                               |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| §3 Input: the plot, its location or zone, the road, a building type    | Click-through 1.2–1.4, 2.2. Zone shown on screen (1.9)                 |
| §3 Output: the rules that apply (FAR, open space, setbacks, height)    | Every value sourced; click-through 1.7                                 |
| §3 Output: the space the building is allowed to fill                   | Reference plots; click-through 1.2                                     |
| §3 Output: at least two designs, each with a pass/fail checklist       | Click-through 2.1                                                      |
| §3 Scope: one zone, done properly                                      | Every rule row covered (2.3); out-of-scope list shown in the one-pager |
| §3 Any plot shape                                                      | Reference plots B and D; click-through 1.2; edge-case list             |
| §3 Accurate: follows the real outline                                  | Area accuracy; reference plots                                         |
| §3 Accurate: each rule visibly changes it                              | Rule-effect test; click-through 1.4, 2.4                               |
| §3 Accurate: the floor areas add up                                    | Metrics reconcile; click-through 1.6                                   |
| §3 Real site: actual buildings and roads around it                     | Click-through 1.1, 2.5                                                 |
| §3 Live: plot, road or building type change, no reload                 | Live update; latest wins; click-through 1.5, 2.2                       |
| §3 Finished: smooth on a normal laptop                                 | Drag smoothness (throttled); no leaks; load                            |
| §3 Finished: could put it in front of a client                         | Click-through 4.3                                                      |
| §4 We will try to break it                                             | Edge-case list; no crashes; iteration 3                                |
| §1, §6 Every link viewable by anyone, no sign-in                       | Click-through 0.1, 5.2                                                 |
| §5 One doc, seven parts in order; one-pager with four headings         | Click-through 5.1                                                      |
| §6 The write-up is yours to write; the agent can submit, not author it | Click-through 5.3                                                      |

## Benchmarks

| Benchmark           | Target                                                                                                                                                                                   | How it's measured                                                    | Source                                                      | From |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------- | ---- |
| Area accuracy       | Local-metre area within 0.1% of `@turf/area` on 3 real Bangkok polygons                                                                                                                  | Unit test                                                            | implementation-plan §2                                      | 1    |
| Metrics reconcile   | Sum of floor areas = GFA; FAR and OSR recomputed from parts match; to 0.01 m²                                                                                                            | Unit test on every reference plot                                    | brief §3, testing.md                                        | 1    |
| Reference plots     | Engine output equals the hand-worked values below                                                                                                                                        | Unit test, rule values read from the rules JSON                      | brief §3 "accurate"                                         | 1    |
| Every value sourced | Every rule value and every check result carries its clause and status (VERIFIED or CROSS-CHECKED)                                                                                        | Unit test over the rules JSON and the check output                   | CLAUDE.md, rules-table decisions                            | 1    |
| Rule effect         | For each envelope rule (road setback, side setback, high-rise setback, clear space, height from road), removing it from the rule set changes the envelope on at least one reference plot | Unit test: run with the rule removed and compare the envelope volume | brief §3 "each rule visibly changes it"                     | 1    |
| Live update         | Edit to updated 3D and numbers in under 100 ms, for plots of up to 50 vertices                                                                                                           | `performance.now()` from input to result applied, median of 20 edits | brief §3 "at once", set by us                               | 1    |
| Worker time         | Engine run under 30 ms, for up to 50 vertices                                                                                                                                            | Timed in the worker, logged in dev                                   | set by us, sets the budget for the line above               | 1    |
| Latest wins         | 20 rapid edits end on the last edit's result, and no stale frame is shown                                                                                                                | Bridge unit test with a delayed fake worker                          | architecture.md data flow 3                                 | 1    |
| No crashes          | Zero uncaught errors in the console across the whole click-through                                                                                                                       | Console during the click-through                                     | brief §4 "we will try to break it"                          | 1    |
| No leaks            | `renderer.info.memory` geometries and textures the same after 100 edits as after 1                                                                                                       | Scripted edit loop, read in the console                              | implementation-plan §5                                      | 3    |
| Edge-case list      | Every case in `.claude/rules/engineering.md` has a test or a recorded click-through result                                                                                               | Checklist in `docs/progress.md`                                      | brief §4                                                    | 3    |
| Drag smoothness     | 60 fps unthrottled (median frame at most 16.7 ms); with 4x CPU throttle as a stand-in for a normal laptop, p95 frame at most 33 ms                                                       | DevTools performance trace, 5 s vertex drag                          | brief §3 "normal laptop", implementation-plan §5, set by us | 4    |
| Load                | Map interactive in under 3 s on broadband                                                                                                                                                | DevTools network and performance on the deployed URL                 | brief §3 "finished", set by us                              | 4    |

## Reference plots

Fixtures in `src/fixtures/plots.ts`. Each is hand-worked from `docs/rules-table.md`, with the expected values and the clause used written next to it.

**A, rectangle:** 40 m frontage, 50 m deep, 2,000 m², facing a 12 m road, condo, design 23 m or taller (high-rise, MR33 ข้อ 1).

| Expected                                                                                                                                                                                                          | Clause                                                                         |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Setback 6 m from every edge, so the ground footprint is at most 28 x 38 = 1,064 m²                                                                                                                                | MR33 ข้อ 4 (MR50 ข้อ 7)                                                          |
| The 6 m setback governs the 1.2 m road setback (1/10 of 12 m)                                                                                                                                                     | MR55 ข้อ 41 para 2 (2), BMA44 ข้อ 50                                             |
| FAR cap 8 x 2,000 = 16,000 m² (zone 8:1 governs the national 10:1)                                                                                                                                                | CP13 ข้อ 17 last para (1); MR33 ข้อ 5 (MR50 ข้อ 7)                                |
| Height at the footprint's road face at most 2 x (12 + 6) = 36 m                                                                                                                                                   | MR55 ข้อ 44, BMA44 ข้อ 49                                                        |
| Open space at least 600 m² (30% of land), checked against 4% of GFA and 30% of the largest floor; the largest governs                                                                                             | MR33 ข้อ 6 (MR50 ข้อ 7), BMA44 ข้อ 52(1), CP13 ข้อ 17 last para (2), MR55 ข้อ 33(1) |
| Road access: 40 m frontage ≥ 12 m and 12 m road ≥ 10 m pass. "Continuing to another public road at least 10 m wide" can't be seen from the plot, so it shows as an assumption for the user to confirm, not a pass | MR33 ข้อ 2 (MR50 ข้อ 5)                                                          |

**B, concave L:** the setback follows the inner corner. The envelope area is checked against a hand calculation.

**C, corner plot:** two road edges of different widths. The height limit at each point uses the nearest road.

**D, waisted plot:** the setback splits it in two, so the envelope is a multipolygon.

**E, small plot:** the setback consumes it. The result is an empty envelope with a plain message, and no crash.

**F, house:** plot A with a 2-storey house under 8 m. No road-setback tier applies (MR55 ข้อ 41 para 2, BMA44 ข้อ 50). The side setbacks with openings, the clear space and open space still apply. Numbers worked in iteration 0.

The numbers for B to F are worked in iteration 0 and signed off by Saad before any engine code.

## Click-through per iteration (on the deployed URL)

**Iteration 0, foundations**

1. The live URL opens in a private window with no sign-in. The kit page renders, and the console is clean. The repo stays private until submission (Saad, 2026-12-06).

**Iteration 1, MVP**

1. Pan to a Bangkok street at zoom 16. 3D buildings are visible.
2. Draw a 6-sided concave plot. The envelope appears in 3D and follows the outline.
3. Click an edge to make it the road and set 12 m.
4. Change the road to 8 m. The road setback moves to centreline-based and the height plane drops, and the numbers change.
5. Drag a vertex. The envelope, the design and the numbers follow during the drag, with no reload.
6. Floors x area = GFA as shown, and FAR and OSR match the panel.
7. The rules list shows each applicable rule with its value, clause, status and link. The checklist shows pass or fail per rule, with the margin.
8. Draw a self-intersecting plot. A plain message appears and nothing breaks.
9. The zone (ย.10, assumed for the drawn plot) is shown on screen.

**Iteration 2, complete**

1. Two designs. Switching between them updates the 3D and the checklist.
2. Switching the building type between condo and house changes the rules list, the envelope and the checks live. On a 12 m road, the road setback goes from 1.2 m (condo over 2 storeys or 8 m) to none (2-storey house under 8 m).
3. Every row in `docs/rules-table.md` shows up in the rules list or a check, or is listed as out of scope.
4. Set a road width on each tier boundary (6, 10, 20 m), then switch the design between under and over 23 m. The setbacks visibly change.
5. OSM buildings inside the plot are hidden, and they come back when the plot moves away.
6. A corner plot with two roads works.
7. Each invalid state shows its own message.

**Iteration 3, robust**

1. Run the `engineering.md` edge-case list in the app:
   - rapid edits
   - huge and tiny plots
   - deleting the road edge's vertex, then undo and redo
   - hiding and showing the tab
   - forcing context loss from the console

**Iteration 4, finish**

1. The drag, load and leak benchmarks are met.
2. The rendering spec in `docs/architecture.md` holds:
   - the envelope never hides the designs
   - designs stay legible while dragging
   - volume outside the envelope is red
   - tweens run on discrete changes only
3. The UI matches the kit, and no existing UI was removed.
4. Drag a design's height handle past the height limit:
   - the volume above the envelope turns red
   - the height check fails and shows the margin
   - the metrics update live

   Drag it back under the limit, and the red goes and the check passes.

**Iteration 5, submit**

1. Make the repo public, then check it opens in a private window.
2. The doc has the seven parts in order. The one-pager has the four headings.
3. Every link opens in a private window.
4. The write-up is Saad's own. The agent only calls `submit_application`, and the receipt ID is saved and confirmed with `check_submission`.
