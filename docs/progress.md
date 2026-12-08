# Progress

## 2026-12-06

- Assignment started 06:57 UTC; deadline 2026-12-08 06:57 UTC.
- Researched commercial tools and open-source libraries: `docs/research/competitor-research.md`.
- Decided stack (`docs/tech-stack.md`) and architecture (`docs/architecture.md`).
- Rules research handed to ChatGPT with an official-sources-first prompt. Waiting on results.

- Step 1 scaffold: Vite 8 + React 19 + TS 7 strict, Vitest 4, oxlint + Prettier, all deps pinned exactly. Smoke test written first (failed), app shell added (passes). test, typecheck, lint, format and build green.
- Changed lint from ESLint to oxlint (template default); recorded in tech-stack.md.
- UI kit: `.claude/rules/ui.md` (look, copy rules, sizes from M3, WCAG 2.2 and Apple HIG with links), tokens, 12 components tested first, kit page at `/#kit`. test, typecheck, lint, format and build green.
- Font changed to Exo 2. Outline icon set and grey icon badges on metrics.
- Fixed the Stats test selector. Alerts: tone icon, no left bar, darker error text. Metric values down to title-m. Icons redrawn from Lucide shapes (ISC, `licenses/lucide.txt`). Status chips and card summaries are plain coloured text. Card header divider and more spacing.
- Moved the project out of `maared-gpt-prices` into its own Desktop folder.
- Rules research arrived. Verified MR55 (setbacks, height, open space) in the official consolidated text and filled `docs/rules-table.md`. CP13, MR33/MR50 and BMA44 could not be fetched (403 or timeout), so the zone is not picked yet.
- Saad approved the report's values for those three. Added them to `docs/rules-table.md` as UNVERIFIED. Zone picked: ย.10 (reasons under Decisions).
- Found Internet Archive copies of the Royal Gazette CP13 and the consolidated MR33/MR50. All 13 of those rows match the report; now VERIFIED with page numbers. Only the 4 BMA44 rows stay UNVERIFIED (no archived copy). Source PDFs kept in `private/sources/` (gitignored).
- BMA44 read in the Association of Siamese Architects' copy (official host blocked). All rows match; marked CROSS-CHECKED, plus a new ข้อ 50 road-setback row.

## Next

- Verify the rules research and fill `docs/rules-table.md`.
- Step 1 remainder: public GitHub repo + Vercel deploy (needs Taj's go-ahead).
- Step 2: `projection` (can start before the rules arrive).

## 2026-12-06: library research, engineering rules, build-plan prompt

- `docs/research/libraries.md`: APIs and pitfalls read from installed packages and the MapLibre examples (MapLibre custom layer, OpenFreeMap schema, three in a shared context, threejs skills, terra-draw, clipper2-ts, comlink, Zustand, Vercel). Open "Verify" items: building ids in tiles, premultiplied colours, context-loss restore, worker chunk on Vercel.
- `.claude/rules/engineering.md`: goal discipline, contracts for parallel sessions, code standard, edge cases (including ones from the rules table and the tools studied), done criteria.
- `docs/prompts/build-plan.md`: prompt that produces `docs/build-plan.md`.

## 2026-12-06: acceptance criteria

- `docs/acceptance.md`: three gates per iteration (checks, benchmarks, click-through on the deployed URL), traced to the brief. Reference plots A to F. Speed targets approved by Saad.
- Building types fixed as condo and house (CP13 ข้อ 17 prohibits neither); decision in `docs/rules-table.md`.
- Found: `docs/implementation-plan.md` and this file say "Taj" where they should say Saad.

## 2026-12-06: build plan and foundations

- `docs/build-plan.md`: six iterations, 15 sessions (Claude 6, Codex 9), contracts, merge order, risks, open questions for Saad.
- `src/types/`: shared contracts. `src/fixtures/plots.ts`: reference plots A to F with hand-worked values and clauses (25 tests). `src/state/store.ts`: inputs, road edges by key, latest-wins `beginRequest`/`applyResult`/`failRequest`, design selection (9 tests).
- Not done yet: public repo and Vercel deploy with a trivial worker (waiting for Saad's go-ahead); Saad's sign-off on the fixture values and the four open questions.
- Saad approved the four build-plan decisions (3.0 m floor height, walls with openings, nearest road per point, three assumed checks). Saad signed off fixture values A to F the same day.

## 2026-12-06: iteration 1 merge and integration

- Merged the engine, map, panels and render branches into `main`.
- Integration: one edge-key function shared by map and engine, engine bridge (one call in flight, latest wins), worker start-up errors shown, map wired to the store, render layer attached after the style is ready, the click that closes a plot no longer marks a road.
- Click-through on port 5173:
  - a concave plot draws, the envelope and design render in 3D, the panels show metrics, checks and sources
  - road width 12 m to 8 m switches the road tier (1.2 m to 2.0 m) and the envelope (110 to 107 floors)
  - floor areas sum to GFA exactly
  - crossing edges show "Plot edges cross. Move a corner to fix them."
  - live update over 20 edits: median 55 ms, max 112 ms (target under 100 ms; the max is over)

### Found

- The envelope draws as a near-black wedge of floor lines and hides the design. Legibility, iteration 4.
- On large plots the design fills to the FAR cap with no open-space cap, so OSR and open space can fail. Iteration 2a should cap designs by open space.
- A crossing-edge plot also shows "too small" and "choose a road edge", because the ring change drops the road. Only the crossing message should show.
- Check copy is raw in places: "Class applied: true", "2.00 m road" for a margin. Iteration 4.
- A plot set straight into the store does not appear in the draw layer. Undo and redo will need the map to follow the store.
- The engine has its own triangulation (`src/geometry/triangulate.ts`); the iteration 3 break-it pass should target it.
- Hiding OSM buildings on the plot still needs the building-id check (2b).

## 2026-12-06: own projection test data, MVP deploy

- Removed `src/geometry/bangkok-polygons.json`, test data copied from another repo. The projection test now uses our own shapes (rectangle, L, thin strip, district, courtyard with a hole, two lots), checked against Turf. Mutating the projection fails it.
- Deployed the MVP to https://bangkok-plot-feasibility-beta.vercel.app. An allowlist `.vercelignore` uploads only the app source and build config, so `private/` and `docs/` never leave the machine.
- Live click-through at 1440 x 900: a drawn plot runs in the worker on Vercel, the road edge marks, and the 3D envelope, metrics and checks show.
- Found: in the narrow stacked layout, a rectangle drawn with four clicks came out as a crossing shape ("Plot edges must not intersect"). Not reproduced at desktop width. Check in the iteration 3 break-it pass.
- Side panel widened to 400px (expanded) and 480px (large and up) at Saad's request; `.claude/rules/ui.md` updated.
- Found: margins at exactly zero show as "-0.00 m". No visible control to rotate the map (only right-drag or Ctrl+drag). Iteration 4.
- Each check has an info button; hover or focus shows the rule in plain words and its source clause (`src/ui/InfoTip.tsx`).
- Map buttons at the bottom right (zoom in, zoom out, turn left, turn right, reset view) and a one-line how-to-move hint at the bottom left.
- Found: "The engine stopped on this plot" appears whenever House is picked. `pickRules` throws for house until iteration 2a adds house rules; the UI offers House without saying so. 400 random condo plots ran without an error.
- Found: the status panel inserts "Updating…" and error alerts above the inputs, so everything below jumps on each update.

## 2026-12-06: drawing toolbar

- Serves “any plot shape” and “live”: added Select, Polygon, Rectangle, Circle and Freehand tools, with Undo, Redo and Delete. The existing Draw a new plot button remains; Polygon performs the same action.
- Finished area shapes become editable polygon features. All modes use the existing self-intersection and 50 m² checks. Freehand duplicate starting coordinates are removed at the boundary; a rejected crossing stroke cannot silently finish as its remaining valid triangle.
- The previous plot and its roads remain saved until a replacement finishes successfully. Escape and tool changes discard unfinished drawings. The draw layer follows restored store rings without recording another history entry.
- Plot history stores ring and roads together, caps at 100 entries, groups drags at release and merges consecutive width changes for the same road. Added guarded platform undo/redo shortcuts and Delete/Backspace for selected plots. Text fields retain their keyboard behavior.
- Tests were written first for store history, drawing lifecycle and toolbar availability. Tests with the real drawing modes and a fake adapter cover shape creation, editing, midpoint insertion/deletion, road picking, invalid shapes and undo/redo without fetching tiles.
- Browser checked on port 5173: rectangle finish selects the plot; edge click adds a 12 m road; starting a circle then Escape preserves the rectangle and road; finishing a circle then Undo restores both; Delete and Undo restore the plot; corner dragging keeps the road and updates engine metrics.
- Existing basemap warnings mention missing sprite icons; no browser errors were observed in these interactions.
- House rules, iteration 2a and the proposed fixed status row are outside this change. No deployment was made.
- Clicking a corner of a finished plot no longer drops its selection, so corners stay draggable.
- Left drag now turns and tilts the view around its centre; Shift + drag moves the map. The hint says so.
- The side panel sits on a white card with a border and soft shadow, and scrolls on its own on desktop.
- "Updating…" removed from the panel at Saad's request; values change in place. Side panel widened again to 440px (expanded) and 560px (large and up).
- Found and fixed: "The engine stopped on this plot" on concave plots. The hand-written triangulation threw on concave floor outlines (18 of 40 star-shaped test plots). Replaced it with three.js Earcut (`ShapeUtils.triangulateShape`); two failing plots kept as regression tests.

## 2026-12-06: iteration 2 contracts

- Shared types for two concepts, check categories and suggestions, road strips, not-evaluated items, and layer visibility in the store. Product spec copied to `docs/research/master-spec.md`. Session prompts in `docs/prompts/sessions/2*.md`.

## 2026-12-06: iteration 2 engine, map and inspector

- Inspector: status row, concept switcher, checks grouped by category with counts, not-evaluated list. Navbar with logo, and a How to use card at the top of the panel.
- Engine: a low-rise and a tower concept on every result, classified from their own height and area. House rules (fixture F passes). Frontage is the longest continuous road chain. Suggestions on failing FAR, height and road access. Road strips and not-evaluated items in the result.
- Map: edge lengths and plot area in metres, edge hover and click to mark roads, assumed right of way strips, Layers control, 2D/3D and focus plot buttons, a lighter envelope ghost, OSM buildings on the plot hidden by tile id.
- Checks on main after both merges: 441 tests, typecheck, lint (existing `icons.tsx` warning only), format and build pass. Not checked in the browser after the merge.

### Found

- "Runs plot A in less than 30 ms" fails when the whole suite runs under machine load (162 ms); alone it passes in 6 to 9 ms.
- Clicking near an edge midpoint inserts a vertex; a road marked on one half is then lost to collinear simplification ("no road edge").
- The design mesh stacks a translucent top and bottom face per floor, so it reads dark.
- `preparePlot` only rejects zero-area plots; the 50 m² minimum is enforced only in the drawing UI.
- Road strip centrelines aren't clipped, so on concave plots they can cross the plot.
- The panel hint "Choose a road edge on the map." stays while an invalid result is shown.
- Map labels use the basemap's Noto Sans, not Exo 2.
- `triangulate.ts` uses three.js inside geometry, against `.claude/rules/geometry.md`; the `earcut` package would need Saad's approval.

## 2026-12-06: iteration 2 fixes

- A road marked on half of a straight edge survives the engine merging that edge; the merged edge takes the narrower width and keeps a key the map knows.
- Design mesh caps only where the floor outline changes, plus ground and roof, so stacked translucent faces no longer darken it.
- While the plot is invalid or the engine fails, the last valid concepts, checks and rules stay on screen and the status row adds "Showing the last valid result."
- "Choose a road edge on the map." shows once; the inputs card drops it when the status row already says it.
- The engine rejects plots under 50 m² (`MIN_PLOT_AREA_M2` in `plot.ts`, shared with drawing).
- `RoadStrip.centreline` is now a list of pieces clipped to the strip, so it never crosses a concave plot; the map draws each piece and puts the cross-section on the longest.
- Left drag pans again and right drag or Ctrl + drag turns, at Saad's request; `orbit.ts` removed.
- Timing tests take the best of 3 warm runs. three.js `ShapeUtils` in `triangulate.ts` is accepted (Saad).
- Not checked in the browser (Saad asked me not to open it).

## 2026-12-07: part A, live design controls

- Serves brief section 3, live plot/road/type inputs, rule effects, reconciled metrics and two checked concepts. Added selected-concept overrides, generated baseline values, per-concept persistence and reset.
- Floors and floor height keep attempted height and area beyond legal budgets, with failing checks, margins and notes. Inset and coverage can make the design empty; partially empty requested stacks now report the requested and fitted floor counts and fail design-fit.
- Added four store-backed sliders below the selected metrics. Their named ranges extend beyond the legal budgets; units and saved values stay visible while the worker runs. The other concept remains generated.
- Added fixtures A to F to the How to use card. Samples load at the map centre with roads/type, focus the plot and record one ring/roads history entry.
- Regression tests were run failing before implementation for overrides, controls, sample loading and queued-response protection. The bridge now drops an in-flight result or error when newer inputs are queued, including rapid sliders and a building-type switch.
- Red violation rendering and browser checks are excluded by the task's latest instruction. No packages, legal rule values or plot history semantics changed.

## 2026-12-07: part B, road winding regression

- Serves brief section 3, any plot shape and accurate road inputs. The new reversal regression failed because one marked road became two roads after normalising clockwise input.
- Kept merged edge pieces associated with the correct directed edge when the vertex order reverses. The road key, width and physical edge now agree after normalisation.
- The regression is `reversal never moves a road to the opposite edge` in `src/geometry/plot.test.ts`.

## 2026-12-07: part B, break-it coverage

- Serves brief sections 3 and 4, accurate geometry/metrics and the break-it pass. Added engine cases for irregular L/U plots, narrow/collapsed offsets, unequal and disjoint roads, malformed widths, threshold boundaries, overridden class changes and reconciliation.
- Added store/engine integration for overrides through road width, building type, selection and reset; moved/split/deleted road edges through Undo/Redo; obsolete worker error suppression; all control units and all sample options.
- Ran 400 seeded engine inputs in four independent 100-case batches, covering convex, concave, thin, scaled waisted and invalid courtyard attempts, multiple roads, winding and both building types. Every valid output reconciles floor areas, GFA, FAR, OSR and coverage; invalid outputs name their issues. Valid, invalid and split outcomes are asserted.
- Added 400 seeded courtyard geometry cases for holes through inset, metrics, triangulation and mesh generation. Existing per-frame allocation, context-restore, map and worker-boundary tests remain in the suite.
- `docs/break-it.md` records the case-to-test map, actual scope limits and concrete manual steps with expected results. Browser checks and red rendering were skipped as requested. No push, merge or deployment.

### Found

- Valid courtyard input cannot be exercised through `run`: the existing `PlotInput` contract exposes one ring and no holes. Single-ring courtyard attempts are named invalid inputs; valid holes are covered directly in the geometry pipeline. Extending drawing/import contracts is a separate feature, so it was not added to the controls task.
- The aggregate 400-case fuzz test took roughly 35 seconds with multiple roads and exceeded its own 30-second timeout. It is now four seeded 100-case batches; no performance benchmark was relaxed. The reference/district timing tests remain unchanged.
- An earlier complete run measured the district benchmark at 305 ms versus its 300 ms limit under load; subsequent full gates passed. Browser performance and GPU profiling were excluded and remain unverified.
- Actual tab hide/show, WebGL loss/restore, resize, deployed click-through and visual drag/layout behaviour remain manual. Existing lifecycle/allocation unit tests do not certify the real browser or GPU; the handoff checklist states the expected results.

## Fix queue: shorter handle reach

Serves brief §3 plot and road input. Select handles share the 12 px edge-pick radius. A real drawing regression reproduces accidental midpoint insertion; existing midpoint and corner-drag tests preserve editing. Changes remain uncommitted per repository instructions.

## Fix queue: simplify freehand

Serves brief §3 any plot shape and live editing. Finish-time Douglas-Peucker uses a named 0.5 m tolerance in local metres and retains original coordinates. Original and simplified strokes are validated before publication. Tests cover wobbly sides, retained corners, thin/closed rings and editable plot normalization.

## Fix queue: shared road letters

Serves brief §3 road input. Map road labels and Inputs share road-list lettering. Regression tests assert both ordinary and reversed road-list order.

## Fix queue: shorter requirements

Serves brief §3 rules and checklist output. Each sourced rule now has a shortValue alongside unchanged full wording, numbers and sources. The optional AppliedRule.shortValue contract is parsed as required in rule data and consumed by ChecksPanel; numeric design-specific limits remain calculated. Tests prove short zone cells retain full tooltip text and every rule has a short form.

## Fix queue: difference column

Serves brief §3 checklist clarity. Margin is labelled Difference. Definition rows leave the cell empty and retain reconciliation notes in their tooltip. Tests assert both headings and preserved notes.

## Fix queue: classification facts

Serves brief §3 accurate rules and checklist output. Classification uses Actual, Applies when, Applies with Yes/No, short thresholds, and full sourced wording in tooltips. CheckStatus and StatusChip gain info; counts, fixtures and all consumers are updated. Geometry and panel tests assert informational status and applicability columns.

## Fix queue: excluded rules

Serves brief §3 rules that apply to each design. Worker output retains excluded rules with optional Check.notApplicableReason, full wording and source. Main groups and counts exclude those rows; a single closed section lists reasons and source tooltips. Classification stays in its group. Tests cover ordinary-house high-rise exclusions and closed-section placement.

## Fix queue: map setbacks

Serves brief §3 allowed space and visible rule effects. Worker derives ground-envelope bands and per-edge measurements; map draws light bands, dashed outlines and distance labels, controlled by Setbacks. LayerId gains setbacks and EngineOk gains required setbacks data; store, map and all result fixtures updated together. Tests cover hand-calculated band area, labels, empty ground, layer toggle, style reload and deletion.

## Fix queue: concept drawings

Serves brief §3 concept designs. Each concept card draws its own floor geometry as isometric SVG line art using currentColor and round joins. Empty floor geometry draws nothing. A live-result panel regression asserts distinct floor stacks and replacement/empty updates. ConceptOption gains optional floors for cards; existing generic kit options remain supported.

## Fix queue: concept notes

Serves brief §3 finished concept presentation. Concept card notes now contain failure explanations only; empty concepts retain their geometric reason and failing checks retain named failures. Fitting card informational notes are hidden. Worker and panel regressions cover removal and retained failure copy.

## Fix queue: consistent numbers

Serves brief §3 accurate, finished output. Map measurements, concept/metric cards, generated check actuals/limits/differences/remedies, and road width output share unit formatting with thousands separators and two decimals; floor counts stay integers. Short rule displays use matching precision without changing full wording or numeric rule data. Tests cover map units, concept metrics, grouped classification actuals and width output.

## Layout and concept pictures (2026-12-07)

- Inputs, concepts and design sit in a left panel; status, checks, not evaluated and rules sit in a right panel. Below 1200px the checks panel moves under the map, and below 840px everything stacks.
- Concept cards show Saad's line-art picture per building type and concept from `public/concepts/`, above the live drawing.

## Denser panels (2026-12-07)

- Panel type follows Carbon's productive set (14px body, 16px card titles), controls are 32px on desktop, and card and panel padding drop one step. Page title sizes and touch targets are unchanged.

## One-row checks (2026-12-07)

- Each check is one row: name, actual / required, the gap and its status. Clicking it opens the table, source link and suggestion. Failing checks start open, and a check that starts failing opens itself.

## Checks and rules tidy (2026-12-07)

- Classification moves to the end of the checks. Each check group is an outlined block with a tinted header.
- Check summaries drop the repeated bracketed basis, which shows once as a table caption. Separators are a bold bar.
- The rules table shows the short limit, with the full wording and source status in its tip. Source links are short, small and blue.
- The concept line drawing is removed, at Saad's request; cards show the picture only. Cards and panels are tighter and narrower.

## 2026-12-07: queue 2

Serves brief section 3, accurate inputs, visible rule effects, real context and finished panels. Implemented fixes 1 to 14 and approved fix 15. The BMA note and third concept remain outside this work.

- Midpoint clicks pick roads; dragging a retained midpoint deliberately inserts a vertex. A public selective pointer predicate preserves other selection and coordinate editing behavior.
- Road selection root cause: midpoint insertion could mutate the ring before the road picker, while inputs silently fell back to the first road and map highlights used the raw selected key. One reconciled store selection now drives map, dropdown and slider through edits, samples and history.
- Building hiding root cause found in source: centroid-only containment misses intersecting buildings and only the first MultiPolygon piece was considered. Footprint intersection now respects all components and holes, supports declared string or numeric feature IDs, and restores buildings on plot movement/deletion. Actual screenshot/tile diagnosis remains unverified.
- Added red offending geometry, a nearest-road height surface and independent Layers toggle. FAR highlights whole crossing/upper floors while checks retain exact excess. Actual floor height and concept class govern spatial violations; legal constants are unchanged.
- Setback labels use quarter-edge anchors, edge rotation, thin-band fallback and collision placement. Road labels move away from midpoint handles.
- Sample selection retains its loaded ID until plot or road edits, deletion or history navigation. Selection, results and design controls do not clear it.
- Added pinned failing-check links, open-by-default groups, narrower panel tokens, concept dividers, rules-table column lines/widths, viewport info tips and short explanations above official wording. Passing/failing actuals use status colors. Removed repeated collapsed differences and replaced the expanded Difference column with numeric status tags.
- Behavioral regression tests cover the changes. No tests were added solely for borders, widths, spacing or colors. Full browser/visual checks were stopped at Saad's request; he will perform them. No deployment, push or main-branch merge was made.

Final integrated checks: 84 test files and 563 tests pass with one worker; typecheck, lint, format and build pass. Existing icon fast-refresh and bundle-size warnings remain. Earlier concurrent runs exceeded timing gates; the final serial suite passed without changing budgets.

## 2026-12-07: failure evidence and clearer checks

Serves brief section 3, accurate visible rule effects and understandable checked concepts.

- Applicable unknown-evidence checks move to Cannot assess with current inputs, with the missing information and where it comes from. Classification remains informational; Not evaluated remains separate. Unknowns cannot be turned into passes by a checkbox.
- Road access distinguishes insufficient width from insufficient continuous frontage and describes both when needed. Red marks actual road strips/edges, not fictional missing frontage. Failure summaries and comparisons retain consistent units.
- Clicking a calculated check isolates its measured height, setback or FAR conflict. Overlapping failures default to combined red; per-rule masks retain original attempted floors and metrics. Open space and OSR use a footprint outline and numeric area deficit, without inventing an offending ground patch.
- Selected evidence clears through inputs, type, concept, controls, history and request changes. Pending and invalid results do not apply stale red to edited geometry. Crossing marks require trustworthy coordinates of the current invalid ring.
- The sticky failure area covers scrolled content and supplies measured scroll clearance. Long details wrap below name/status. Rules-table info buttons are pinned to the Limit-cell corner with reserved text space.
- Edge-case plan covers equality/tier thresholds, mixed/disconnected roads, custom floor heights/classes, combined rule violations, holes/splits/empty designs, rapid edits, stale results, repeated selection, layer visibility and teardown. Focused behavior tests precede implementation. Browser and basic styling tests are omitted at Saad's request. No deployment was made for this follow-up.

- 2026-12-08, brief §3 zone input and real site: BMA ย.10 outlines for all 13 subzones are shown by default with a Layers toggle; zoning remains assumed, with no plot-in-zone check. All 581 tests pass with one worker after the known district timing failure passed alone; typecheck, lint, format and build pass with existing icon and bundle warnings. Browser access was unavailable, so visual verification remains for Saad; no deployment or push.

- 2026-12-08, brief §3 zone input: the Inputs panel says whether the drawn plot is inside a ย.10 subzone, partly inside, or outside, from the bundled BMA outlines (`src/geometry/zone-membership.ts`). Outside or partly inside shows a warning; ย.10 rules are still applied. Unassessed card zone item unchanged.

- 2026-12-08, brief §3 real site: samples load at fixed spots inside ย.10 subzones 4 and 7, road edge on a real OpenFreeMap street, camera turned so the road sits at the bottom (`src/state/sampleSites.ts`). Sample C's second (west) road has no real street behind it.

- 2026-12-08, bugs from the 7-item list: selecting a passing check keeps the combined red (3D and map), slider moves keep the selected check, overrides clear on a new sample, drawn plot or delete and are keyed by building type and concept, and "Reset design" sits in the sliders header, disabled with nothing to reset.
- 2026-12-08, brief §3 live, finished: layout redesign from Saad's mockup. Thin navbar with dock, panel, full-screen and help buttons. One map toolbar (history, area tools, layers, focus, 2D/3D), hints bottom left, view controls bottom right. Left sidebar replaced by a collapsible bottom dock (inputs with sample, concepts, adjust building, key metrics) and a collapsible right panel with Checks, Review, Rules and How to use tabs under the status and summary chips. Nothing removed; Draw a new plot and the floor-height note kept at Saad's request. Dock and panel use one step smaller type. MapLibre's own container observer handles resize. Checked in the app at 1440, 1024 and 375 px wide.

- 2026-12-08, same redesign: the dock spans the full width under the map and panel, at most 30% of the height, each column scrolling on its own; inputs and sliders sit two per row. Concept cards drop their number list at Saad's request (the metrics column keeps them). The right panel ends above the dock.
