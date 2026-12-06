# Engineering

Applies to every session and agent, alongside `geometry.md`, `rendering.md`, `testing.md` and `ui.md`.

## Stay on the goal

- The goal is `docs/brief.md` section 3, judged by section 4:
  - accurate
  - real site
  - live
  - finished
  - any plot shape
  - one zone done properly
- Before each change, name the brief line it serves. If none, don't build it.
- Do only your assigned step or session. Note anything else you find in `docs/progress.md` under "Found". Don't fix it in passing.
- No speculative options, flags, settings or "for later" code. One zone, the building types in `docs/rules-table.md`, Mercator projection.
- If a needed fact is missing (a rule value, an API behaviour), stop and ask, or verify it from source. Never guess, and never write "typical" values.

## Contracts and parallel work

- Shared types live in `src/types/` and are the only coupling between sessions.
  - Changing a shared type needs the owning session's agreement and an update to every consumer in the same commit.
- Each session owns its files, listed in `docs/build-plan.md`. Don't edit another session's files. Ask through the plan instead.
- Build against fixtures that follow the contract (`src/fixtures/`), not against another session's unfinished code.
- Dependencies point one way:
  - `ui` goes to `state`
  - `render` and `engine` go to `state` and `types`
  - `worker` goes to `geometry`, `rules` and `types`
  - `geometry` goes to `types` only

## Code

- One responsibility per module and per function. Around 40 lines per function and 300 per file are review signals. Split along behaviour, not line count.
- Pure core, thin edges. Geometry and rules are pure functions. I/O, DOM, map and GL sit at the edges and convert data at the boundary:
  - lon/lat to metres
  - GeoJSON ring to engine ring
  - results to buffers
- DRY when the concept and the reason to change are the same. One projection, one polygon type, one place that reads each rule, one formatter per unit. Don't abstract two things that only look alike.
- Types:
  - strict, with no `any`, no `as` casts to silence errors, and no non-null `!` unless an invariant was just checked
  - parse unknown input (GeoJSON, JSON, worker messages) once at the boundary
- Name units in identifiers where they're ambiguous: `heightM`, `areaM2`, `widthM`.
- No magic numbers. Rule values come from `src/rules/`, and tunables live as named constants in the module that owns them.
- Errors:
  - handle them where you can add context or recover, and show them to the user in plain words
  - never swallow an error or return a fake success
  - an empty result is a valid result, not an error
- No hidden global state. The store is the only shared state, and the engine reads it through `subscribe`.
- Comments: one line, only when the reason isn't obvious.

## Edge cases every geometry or input change must handle

- Plot:
  - concave
  - very thin
  - waisted, so the setback splits it
  - collinear and duplicate vertices
  - clockwise input
  - closing point repeated
  - self-intersecting (rejected)
  - below the minimum area (rejected)
  - huge (a district)
  - tiny (under 50 m²)
- Edges: no road edge chosen, more than one road edge, a very short road edge, and the road edge deleted while it's selected.
- Rules:
  - setback larger than the plot, so the envelope is empty
  - height cut-off at floor 1
  - FAR met before the envelope is full
  - road width at and just below each tier threshold
  - zero, negative and NaN road width
  - building type switched mid-drag
- Results: a multipolygon envelope, floors with holes, a design that can't fit (said plainly, not hidden), and metrics that reconcile to 0.01 m².
- Live: rapid edits (latest wins, no stale flash), worker error, WebGL context loss, tab hidden and shown again, window resize.

Raised by the rules in `docs/rules-table.md`:

- Corner plot with two or more road edges:
  - each road edge has its own width and setback tier
  - the height-from-road limit at a point uses the nearest public road (ข้อ 44), so take the minimum over the road edges
- Setbacks measured from the road centreline (roads under 10 m): the setback from the plot edge is the rule distance minus half the road width, never below 0.
- Setbacks that depend on height or storey (ข้อ 54, ข้อ 55, the high-rise 6 m): the setback polygon changes per floor. Compute it per floor, never once.
- The classification depends on the design, which creates a circular dependency:
  - high-rise at 23 m, large or extra-large by floor area
  - these change setbacks, road access and fire road
  - so classify each design from its own height and area, apply that class's rules, and recheck
  - a design that crosses a threshold is shown as such, not silently capped
- High-rise road access:
  - the frontage is the summed length of road edges
  - a road width below 10 m, or below 18 m over 30,000 m², fails the check with the reason shown, and doesn't block the envelope
- Open space: the largest of the bases governs (land, largest floor, total floor area). The check names which one governed.
- Road width typed exactly on a tier boundary (6, 10, 20 m) follows the clause wording. Each boundary needs its own test.

Seen in the tools studied in `docs/research/competitor-research.md`:

- Road-edge picks must survive edits: inserting or deleting a vertex (terra-draw midpoints) mustn't move the road flag to another edge. Key edges by their endpoints, not by index, and re-match after each edit. Undo and redo restore edge types too. (ArcGIS Urban, ZoningEnvelope: per-edge attributes.)
- Every invalid state has a visible, specific message on the map and in the panel, while the last valid result stays visible but marked stale:
  - self-intersecting
  - too small
  - no road edge
  - setback eats the plot
  - design can't fit

  (Giraffe per-geometry error states.)

- The numbers never drift from the model. 3D, metrics and checklist come from one result object with one request id. (TestFit.)
- The map updates first during a drag, and the metrics may follow a frame later. Neither blocks the pointer. (Giraffe.)
- Volume outside the envelope is drawn red, and the check fails with the amount. (ZoningEnvelope.)
- The envelope (setbacks, height plane) is shown apart from the FAR and OSR budget that fills it. A design can fit the envelope and still fail FAR, and both must be visible. (ArcGIS Urban.)
- Real context buildings hidden inside the plot come back when the plot moves away or is deleted. Below zoom 14 there are no 3D buildings, so say so and don't show an empty site.

## Performance

- Nothing heavy on the main thread. Geometry runs in the worker.
- Dragging means no allocation per frame, buffers updated in place, and no React re-render of the map.
- Repaint only on change. Dispose replaced GPU objects. Memory counts stay flat after 100 edits.

## Done

- The test was written first and seen to fail. Then `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check` and `npm run build` all pass.
- Behaviour was checked in the running app on port 5173 for anything visual or interactive.
- `docs/architecture.md` was updated when a module was added or moved, and `docs/progress.md` was logged.
- No existing UI or behaviour was removed without Saad's yes.
- Report what was skipped or unverified plainly.
