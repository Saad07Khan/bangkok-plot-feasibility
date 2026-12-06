# Build plan

Written 2026-12-06 09:30 UTC, about 45.5 hours before the deadline (2026-12-08 06:57 UTC). It follows `docs/prompts/build-plan.md`. The gates live in `docs/acceptance.md`, and the code standard in `.claude/rules/engineering.md`.

## Decisions (approved by Saad, 2026-12-06)

1. **Floor-to-floor height.** It's a design assumption, not a rule, so the rules table has no value for it. 3.0 m for both condo and house, shown in the UI as an assumption.
   - It sets the floor count under every height limit.
2. **Side setbacks assume walls with openings.** That means the 2 m and 3 m tiers, not the 0.5 m solid-wall row, which is the cautious reading.
3. **"Nearest public road" (MR55 ข้อ 44) on a corner plot.** Read as the road nearest to each point, with the limit 2 x (distance to that road + its width).
4. **Assumed checks.** Three checks the plot can't prove show as "check" (`warn`), not pass:
   - the road continuing to another public road of 10 m or more (MR33 ข้อ 2)
   - the 6 m fire-engine road around the building (MR33 ข้อ 3)
   - half of the open space being permeable (CP13 ข้อ 17 last para (2))

## Iterations

| #   | Goal (brief line)                                       | Sessions (tool)                                                                                                 | Deliverables                                                                                                                                    | Exit gate                                        | Hours |
| --- | ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ----- |
| 0   | Groundwork so sessions can run in parallel              | 0 Foundations (Claude)                                                                                          | `src/types/*`, `src/fixtures/*` with reference plots A to F, `src/state/store.ts`, private repo (public at submission), empty app on Vercel     | acceptance iteration 0                           | 3     |
| 1   | MVP: §3 input to output, live, on the real site         | 1a Engine (Codex), 1b Map and draw (Codex), 1c Render (Claude), 1d Panels (Codex), then 1e Integration (Claude) | Draw any plot, pick a road, condo, envelope per floor, one design, metrics, checklist with sources, 3D among OSM buildings, live while dragging | acceptance iteration 1 and its benchmarks        | 12    |
| 2   | Complete to §3: two designs, building types, every rule | 2a Engine rules (Codex), 2b Map extras (Codex), 2c UI switches and errors (Codex), merge (Claude)               | Second design, condo and house, every rules-table row, corner plots, OSM hiding, error states                                                   | acceptance iteration 2                           | 9     |
| 3   | §4 "we will try to break it"                            | 3a Engine edge tests (Codex), 3b App break-it pass (Claude)                                                     | Edge-case list as tests and recorded click-throughs, fixes                                                                                      | acceptance iteration 3, no-leak benchmark        | 6     |
| 4   | §3 "finished"; live design editing (Saad, 2026-12-06)   | 4a Render legibility, height handle, tweens, perf (Claude), 4b UI polish and engine floor override (Codex)      | Rendering spec met, a height handle per design, tweens, client-ready panels                                                                     | acceptance iteration 4, drag and load benchmarks | 7     |
| 5   | §5 submission                                           | Saad writes; Claude checks links and calls the submit tool                                                      | Doc with seven parts, receipt ID                                                                                                                | acceptance iteration 5                           | 4     |

That's 4.5 hours of slack. Iteration 4 runs in this order: legibility, the height handle, UI polish, then tweens. If it overruns, the tweens are cut first, then UI polish. Accuracy and liveness are never cut.

Session count: 15 in all. Claude runs 6 (0, 1c, 1e, the iteration 2 merge, 3b, 4a). Codex runs 9 (1a, 1b, 1d, 2a, 2b, 2c, 3a, 4b), plus `codex review` on every merge.

## Dependency rules for parallel work

- `src/types/` and `src/fixtures/` are owned by session 0. After that, a change to them needs a note in this file and an update to every consumer in the same commit.
- Allowed imports:

  | From        | May import                                         |
  | ----------- | -------------------------------------------------- |
  | `geometry`  | `types`                                            |
  | `rules`     | `types`                                            |
  | `worker`    | `geometry`, `rules`, `types`                       |
  | `engine`    | `state`, `types`, `worker` (types only)            |
  | `map`       | `state`, `types`, `geometry/plot` (edge keys only) |
  | `render`    | `state`, `types`                                   |
  | `ui` panels | `state`, `types`, `ui` kit                         |

- Each session works in its own git worktree on its own branch. Claude merges into `main` in this order: 1a, 1b, 1d, 1c, then 1e on top.

## Contracts (`src/types/`)

```ts
// geometry.ts
export type Vec2 = { x: number; y: number } // local metres, x east, y north
export type Ring = readonly Vec2[] // CCW, no repeated closing point
export type Polygon = { outer: Ring; holes: readonly Ring[] }
export type MultiPolygon = readonly Polygon[]
export type LngLat = readonly [lng: number, lat: number]

// plot.ts
export type EdgeKey = string // from the edge's two lon/lat endpoints, order-independent
export type RoadEdge = { key: EdgeKey; widthM: number }
export type PlotInput = { ring: readonly LngLat[]; roads: readonly RoadEdge[] }
export type BuildingType = 'condo' | 'house'
export type PlotIssue =
  'too-few-points' | 'self-intersecting' | 'too-small' | 'no-road-edge' | 'bad-road-width'

// rules.ts
export type RuleStatus = 'VERIFIED' | 'CROSS-CHECKED'
export type RuleSource = { doc: string; clause: string; url: string; status: RuleStatus }
export type AppliedRule = { id: string; label: string; value: string; source: RuleSource }

// results.ts
export type Floor = {
  index: number
  baseM: number
  heightM: number
  area: MultiPolygon
  areaM2: number
}
export type Metrics = {
  plotAreaM2: number
  footprintM2: number
  gfaM2: number
  far: number
  openSpaceM2: number
  osr: number
  coverage: number
  heightM: number
  floorCount: number
}
export type CheckStatus = 'pass' | 'fail' | 'warn' // same values as ui/StatusChip
export type Check = {
  id: string
  label: string
  status: CheckStatus
  actual: string
  limit: string
  margin: string
  source: RuleSource
}
export type BuildingClass = { highRise: boolean; large: boolean; extraLarge: boolean }
export type Design = {
  id: string
  name: string
  floors: readonly Floor[]
  metrics: Metrics
  checks: readonly Check[]
  buildingClass: BuildingClass
}
export type MeshBuffers = { positions: Float32Array; indices: Uint32Array; edges: Float32Array }

// engine.ts
export type EngineRequest = { id: number; plot: PlotInput; buildingType: BuildingType }
export type EngineResult =
  | { id: number; kind: 'invalid'; issues: readonly PlotIssue[] }
  | {
      id: number
      kind: 'ok'
      origin: LngLat
      plotAreaM2: number
      envelope: readonly Floor[]
      rules: readonly AppliedRule[]
      designs: readonly Design[]
      meshes: { envelope: MeshBuffers; designs: readonly MeshBuffers[] }
    }
```

Store (`src/state/store.ts`, vanilla Zustand):

- **Inputs:** `plot: PlotInput | null`, `buildingType`, `selectedDesignId`.
- **Engine state:** `result: EngineResult | null`, `pending: boolean`, `engineError: string | null`.
- **Actions:** `setPlot`, `setRoad(key, widthM)`, `removeRoad(key)`, `setBuildingType`, `selectDesign`, `applyResult(result, latestId)`. `applyResult` drops results whose id isn't the latest.

## Sessions

Each session prompt starts with: "Read `AGENTS.md` (Codex) or `CLAUDE.md` (Claude), `.claude/rules/engineering.md`, `docs/acceptance.md`, `docs/build-plan.md` (your section and Contracts) and `docs/research/libraries.md`. They bind you."

### 0 Foundations (Claude)

- **Owns:** `src/types/**`, `src/fixtures/**`, `src/state/**`, `vercel` setup.
- **Tests:**
  - every fixture plot is a valid CCW ring and its area matches the hand value
  - the store's `applyResult` drops stale ids
  - selectors return stable references
- **Done:** contracts compile, fixtures have their expected values with clauses, all checks are green, and the live URL opens in a private window. The repo stays private until submission.

### 1a Engine (Codex)

- **Owns:** `src/geometry/**`, `src/rules/**`, `src/worker/**`.
- **Builds:** `projection`, `plot` (parse, validate, edges keyed by endpoints), `setbacks` (open-path offsets with `EndType.Round`, `differenceD`), `rules` (zone JSON with sources, condo only for now), `envelope` (per floor: setback polygon cut by the height-from-road limit), `metrics`, one design (fills each envelope floor up to the FAR cap), `checks`, mesh buffers, and `engine.worker.ts` exposing `run(request)`.
- **Tests:**
  - reference plots A to E: A exact; B, D and E envelope areas; C height samples
  - the area-accuracy test against Turf
  - metrics reconcile
  - the rule-effect test
  - every check carries a source
  - worker time logged
- **Verify first:** the `areaD` sign for CCW.

### 1b Map and draw (Codex)

- **Owns:** `src/map/**`.
- **Builds:**
  - MapLibre with the OpenFreeMap Liberty style, Mercator, antialias, Bangkok start view at zoom 16
  - terra-draw polygon and select modes with validation reasons
  - edge picking by click (nearest edge within 12 px), keyed by endpoints, surviving vertex insert and delete
  - writing `plot` to the store
- **Tests:** in jsdom with a fake map:
  - GeoJSON ring to `PlotInput` (closing point dropped)
  - edge-key matching after insert and delete
  - nearest-edge pick
- **Verify first:** building feature ids or `osm_id` in Bangkok tiles, recorded for 2b.

### 1c Render (Claude)

- **Owns:** `src/render/**`.
- **Builds:**
  - the custom layer from `libraries.md`
  - envelope and design meshes from `MeshBuffers`, with capacity and `setDrawRange`
  - materials per role
  - repaint on store change only
  - dispose on replace
- **Tests:** origin matrix maths; buffer capacity growth; dispose counts on a fake renderer.
- **Browser:** fixture result rendered at plot A's position, depth-correct among buildings, premultiplied colours checked.

### 1d Panels (Codex)

- **Owns:** `src/panels/**`, plus layout changes in `src/App.tsx` and `App.module.css`.
- **Builds:** using the existing UI kit, against a fixture store:
  - inputs panel (road width per selected edge, building type)
  - rules table
  - design card with metrics
  - checklist
  - invalid-plot alert
  - zone label
- **Tests:** in jsdom, each panel renders the fixture values, and input changes call store actions.

### 1e Integration (Claude)

- **Owns:** `src/engine/**` (bridge) and wiring in `src/App.tsx` and `main.tsx`.
- **Builds:**
  - the comlink bridge: one call in flight plus one pending, stale results dropped
  - mount map, render and panels together
- **Tests:** the bridge with a delayed fake worker (latest wins, errors surface).
- **Browser:** the full iteration 1 click-through and the live-update benchmark, on the deployed URL.

### Iteration 4: design height handle

Added at Saad's request on 2026-12-06.

- **What:** each design gets one height handle on the building in 3D. Dragging it adds or removes floors.
  - The engine and the checks rerun live.
  - Any volume outside the envelope shows red, and the matching check fails with the amount, as `engineering.md` requires.
- **Order:** after legibility, ahead of the tweens.
- **4a (Claude):** the handle in `src/render/` and its picking, which raycasts against the handle only.
  - Dragging writes the floor count to the store.
- **4b (Codex):** the engine side of the override:
  - it honours the requested floor count, even past the limit
  - it marks the floors outside the envelope
  - it fails the height check with the margin
- **Contract change, done by 4a and 4b together in one commit:**
  - `EngineRequest` gains `floorOverrides: Readonly<Record<string, number>>`
  - the store gains `setFloorOverride(designId, floors)` and `clearFloorOverride(designId)`
  - overrides are cleared when the plot or the building type changes

### Iteration 2 to 4 sessions

These get their full prompts when iteration 1 has merged, because their scope depends on what 1a and 1b found. Their scope is fixed by the table above and by `docs/acceptance.md`.

## Merge points

| After                | Merge                   | Proof                                                  |
| -------------------- | ----------------------- | ------------------------------------------------------ |
| 0                    | to `main`, deploy       | acceptance iteration 0                                 |
| 1a, 1b, 1d, 1c       | each to `main` in order | all checks green after each merge, plus `codex review` |
| 1e                   | to `main`, deploy       | acceptance iteration 1 on the live URL                 |
| each later iteration | to `main`, deploy       | that iteration's acceptance section                    |

## Risks

| Risk                                                           | Found by                 | Fallback                                                                                                             |
| -------------------------------------------------------------- | ------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| Tiles carry no usable building id, so we can't hide them       | 1b verify step           | Hide by geometry: filter out buildings whose centroid falls in the plot via `queryRenderedFeatures`, rebuilt on edit |
| Premultiplied alpha or depth looks wrong in the shared context | 1c browser check         | Opaque edges and floor lines carry legibility, with fill opacity lowered                                             |
| Drag isn't smooth                                              | 1e live-update benchmark | Coarser update while dragging (envelope only, designs on release). Profile before changing                           |
| Design-dependent class loop doesn't settle                     | 1a or 2a tests           | Each design fixes its class up front (under 23 m or high-rise) and is built inside that class's envelope             |
| Worker chunk fails on Vercel                                   | iteration 0 deploy, 1e   | Iteration 0 deploys a trivial worker to prove it early                                                               |

## Out of scope

| Item                                                                              | Reason                                             |
| --------------------------------------------------------------------------------- | -------------------------------------------------- |
| Plots crossing zones, road reserves, area ordinances, airport limits, FAR bonuses | Recorded in `rules-table.md` decisions             |
| Building types other than condo and house                                         | Saad's call, 2026-12-06                            |
| Address search                                                                    | Not in the stack; panning is enough to find a site |
| Globe projection                                                                  | The custom layer uses the Mercator matrix          |
| Real-time shadows, sun studies                                                    | Not in the brief                                   |
| Parking, unit mix, cost                                                           | Not in the brief                                   |

## Mapping to `docs/implementation-plan.md`

Proposed, not applied:

- replace sections 1 (remaining) to 7 with the iteration table above
- keep section 0
- keep 8 as iteration 5
- fix the name "Taj" to Saad in line 58
