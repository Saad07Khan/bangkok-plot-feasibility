# Session 1a: engine (geometry, rules, worker)

Own: `src/geometry/**`, `src/rules/**`, `src/worker/**`.

Build, each module test-first with tests next to it:

- **`src/rules/zone-y10.json` and `src/rules/rules.ts`:**
  - every rule row from `docs/rules-table.md` needed for a condo, with value, unit, doc, clause, url and status
  - typed loader
  - a pick function for the building type, the road width and the design's class
  - house rows can wait for iteration 2
  - tests check every value has a source, and read values from the JSON, never re-typed
- **`src/geometry/projection.ts`:**
  - lon/lat ⇄ local metres around an origin, using a local tangent plane
  - test: area within 0.1% of `@turf/area` on 3 real Bangkok polygons
- **`src/geometry/plot.ts`:**
  - `PlotInput` to a metre ring: closing point dropped, CCW forced, duplicate and collinear points removed
  - edge keys from lon/lat endpoints, order-independent; export the key function, because the map session uses the same rule
  - validation returns `PlotIssue[]`
- **`src/geometry/setbacks.ts`:**
  - per-edge distances, with each edge offset as an open path using `inflatePathsD` with `JoinType.Round` and `EndType.Round`
  - union with `FillRule.NonZero`, then `differenceD` from the plot; precision 3
  - output is a `MultiPolygon` (it may be empty or in several pieces)
  - road edges use the road tiers, including the centreline-based tiers for roads under 10 m (rule distance minus half the road width, never below 0)
  - neighbour edges use the side-setback rows for the design's class
- **`src/geometry/envelope.ts`:**
  - floors at 3.0 m floor-to-floor (a Decision in the build plan; put it in one named constant)
  - for each floor, the setback polygon for that height and class, cut by the height-from-road limit at that floor's top
  - the limit comes from the nearest road per point: the allowed area at height h is where 2 x (distance to the nearest road edge + that road's width) ≥ h
  - build it with clipper offsets of each road edge, not 3D booleans
- **`src/geometry/designs.ts`:** one design for now. It fills each envelope floor, from the ground up, until the FAR cap or the envelope runs out.
  - Classify it from its own height and area: high-rise at 23 m or more, large and extra-large by floor area.
  - If the class changes the setbacks, rebuild inside that class's envelope.
  - If that doesn't settle, use the fallback in the build plan's Risks table.
- **`src/geometry/metrics.ts`:**
  - plot area, footprint, GFA, FAR, open space, OSR, coverage, height, floor count
  - they must reconcile to 0.01 m²
- **`src/geometry/checks.ts`:**
  - one `Check` per applicable rule, with actual, limit, margin and source
  - the three assumed checks in the build plan Decisions return `warn`
- **`src/geometry/mesh.ts`:**
  - `MeshBuffers` for the envelope and each design: triangulated floors with holes, walls, and edge line segments
  - positions in local metres, z up
- **`src/worker/engine.ts`:** the pure `run(request): EngineResult`.
- **`src/worker/engine.worker.ts`:** `expose({ run })` with comlink, and `transfer` of the buffers.

Required tests:

- reference plots A to E from `src/fixtures/plots.ts`: each expected value within its tolerance (F waits for house rules)
- metrics reconcile
- the rule-effect test from `docs/acceptance.md`
- every check carries a source
- `run()` on plot A takes under 30 ms; log the time

Verify first: the sign of `areaD` for a CCW ring in y-up metres.
