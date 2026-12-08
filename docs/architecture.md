# Architecture

Two halves, like a design tool: a geometry/render engine that owns the 3D, and a React UI around it. They meet only in the Zustand store.

```
UI (React) ──writes inputs──▶ store ◀──subscribe── engine bridge ──▶ worker (geometry)
                                 ▲                         │
                                 └──── results ◀───────────┘
                                                  render layer (three.js) reads results
```

## Data flow

1. User draws/edits the plot (terra-draw) or changes road width, edge types, building type.
2. Inputs go into the store. Design overrides persist per building type and concept id for the current plot, independently of plot history; loading a sample, drawing a replacement or deleting the plot clears them.
3. The engine bridge sends inputs plus the selected concept id and its overrides to the worker; one request runs at a time and responses are dropped whenever a newer input is queued.
4. Worker returns envelope floors, designs, metrics and checks as plain data plus transferable vertex buffers.
5. Store holds results; UI panels re-render via selectors; the render layer updates meshes in place.

## Modules

Shell: `src/main.tsx` mounts the app (`#kit` shows the UI kit, `#render` the render harness) and starts the engine worker. `src/App.tsx` composes the navbar, map, bottom dock and right assessment panel; `src/shell/` owns those frames and their open/tab state. Contracts in `src/types/`, reference plots A to F in `src/fixtures/plots.ts`.

| Path                               | Responsibility                                                                                                                               |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/rules/zone-y10.json`          | Rule values for ย.10, each with source document, clause and URL                                                                              |
| `src/rules/rules.ts`               | Load and type rule data; pick rules for a design's class and road width                                                                      |
| `src/rules/not-evaluated-y10.json` | Rules that apply but aren't modelled, and the corner height review, each with a plain reason and source                                      |
| `src/rules/not-evaluated.ts`       | Parse the not-evaluated file once; list the entries that apply to a site and its designs                                                     |
| `src/geometry/projection.ts`       | lon/lat ⇄ local metres around a plot origin                                                                                                  |
| `src/geometry/plot.ts`             | Plot ring in metres, edges, edge keys (shared with the map), validation issues                                                               |
| `src/geometry/polygons.ts`         | clipper2 boundary: paths ⇄ multipolygons, area, clipping helpers                                                                             |
| `src/geometry/roads.ts`            | Distance to the nearest road edge; height-from-road limit regions                                                                            |
| `src/geometry/road-strips.ts`      | Assumed right of way per road edge: outward strip clipped off the plot, centreline at half width                                             |
| `src/geometry/frontage.ts`         | Longest continuous chain of road edges wide enough for high-rise access                                                                      |
| `src/geometry/setbacks.ts`         | Per-edge setbacks for one floor, from the geometry policy                                                                                    |
| `src/geometry/envelope.ts`         | Floor-by-floor allowed area: setbacks per floor ∩ height-from-road limit                                                                     |
| `src/geometry/footprint.ts`        | Footprint and floor-area caps from the open-space rules; inset a plate to an area                                                            |
| `src/geometry/designs.ts`          | Classify a design; build one concept inside the envelope, capped by open space, FAR and OSR                                                  |
| `src/geometry/concepts.ts`         | The two concepts (low-rise, tower) per building type, class resolution with bounded passes, notes, combined envelope                         |
| `src/geometry/overrides.ts`        | Selected-concept controls, attempted floors, classification and generated baselines; legal height and area failures remain visible in checks |
| `src/geometry/metrics.ts`          | Areas, GFA, FAR, OSR, coverage; reconcile to the floors                                                                                      |
| `src/geometry/checks.ts`           | Pass, fail or check per design, with margin and rule source                                                                                  |
| `src/geometry/check-values.ts`     | Check context, numeric pass/fail with margin, review (warn) checks                                                                           |
| `src/geometry/spatial-checks.ts`   | Setback and road-height checks measured on each floor's geometry                                                                             |
| `src/geometry/access-check.ts`     | High-rise road access from the frontage chain, with the calculated shortfall                                                                 |
| `src/geometry/triangulate.ts`      | Floor triangulation via three.js Earcut, winding fixed per triangle                                                                          |
| `src/geometry/mesh.ts`             | Floors to mesh buffers (positions, indices, edge lines)                                                                                      |
| `src/worker/policy.ts`             | Rule values to the geometry policy                                                                                                           |
| `src/worker/engine.ts`             | One request to one result: validate, concepts, checks, road strips, not-evaluated, meshes                                                    |
| `src/worker/design.ts`             | Rules per design from its own class, its checks, `fits` and `note`                                                                           |
| `src/worker/transfer.ts`           | Runs the engine and transfers mesh buffers                                                                                                   |
| `src/worker/engine.worker.ts`      | Exposes the engine via comlink                                                                                                               |
| `src/engine/worker.ts`             | Creates the worker, reports a failed start to the store                                                                                      |
| `src/engine/bridge.ts`             | Store ⇄ worker; one call in flight, latest inputs win                                                                                        |
| `src/types/view.ts`                | Layer ids the user can show or hide                                                                                                          |
| `src/state/store.ts`               | Zustand store: inputs, selected road and design, latest-wins results, bounded plot/road history                                              |
| `src/state/samples.ts`             | Place fixtures A to F at the current map centre and load ring/roads as one plot history entry                                                |
| `src/map/map.ts`                   | MapLibre setup, OpenFreeMap style, 3D buildings, worker URL                                                                                  |
| `src/map/draw.ts`                  | terra-draw lifecycle, draft replacement, live edits and store/history synchronization                                                        |
| `src/map/drawingModes.ts`          | Polygon, rectangle, circle and freehand modes, common validation and ring parsing                                                            |
| `src/map/shortcuts.ts`             | Guarded drawing, delete and history keyboard shortcuts; listener cleanup                                                                     |
| `src/ui/DrawingToolbar.tsx`        | Area-tool selection, history and delete controls with store-backed disabled states                                                           |
| `src/map/edges.ts`                 | Pick the plot edge under a click, keep road flags across edits                                                                               |
| `src/map/camera.ts`                | Camera moves for the map buttons: zoom, turn, reset view                                                                                     |
| `src/map/MapControls.tsx`          | Zoom, turn and reset view buttons, bottom right of the map                                                                                   |
| `src/map/MapToolbar.tsx`           | One toolbar across the map: drawing, history, layers, focus plot and 2D/3D; labels go icon-only on narrow maps                               |
| `src/map/MapHints.tsx`             | Bottom-left map notes: draw error, zoom-in note, mode hint from `hints.ts`, draw a new plot, how to move                                     |
| `src/map/mapSession.ts`            | Creates map and drawing; on load adds overlays, edge picking and building hiding; view state                                                 |
| `src/map/overlay.ts`               | One GeoJSON source and its layers: install, data, visibility, style reload, removal                                                          |
| `src/map/zoneAreas.ts`             | BMA ย.10 outlines for 13 subzones: fill, boundary and labels; visibility only, no plot-in-zone check                                         |
| `src/map/plotOverlays.ts`          | Feeds labels, road edge marks and road strips from the store; re-measures on move and resize                                                 |
| `src/map/labels.ts`                | Edge length and plot area labels in metres; hides labels longer than their edge on screen                                                    |
| `src/map/plotEdges.ts`             | Plot edges as features for the hover and road layers                                                                                         |
| `src/map/roadStrips.ts`            | Assumed right of way: merged strip, centreline, cross-section and width; drops removed roads                                                 |
| `src/map/plotShape.ts`             | Plot ring in local metres: area, winding, a label point inside concave plots                                                                 |
| `src/map/format.ts`                | The one formatter per unit for map labels: metres and square metres                                                                          |
| `src/map/edgePicking.ts`           | Hover highlights an edge, a click marks or selects a road; corner handles keep priority                                                      |
| `src/map/contextBuildings.ts`      | Hides OSM buildings standing on the plot by tile id; the surrounding buildings switch                                                        |
| `src/map/LayersControl.tsx`        | Layer switches; visibility only                                                                                                              |
| `src/map/MapView.tsx`              | React boundary for the map; toolbar, hints and view controls float over it                                                                   |
| `src/render/attach.ts`             | Adds the three.js layer once the style is ready                                                                                              |
| `src/render/layer.ts`              | Custom layer: shared context, `autoClear=false`, `resetState()`, repaint only on change                                                      |
| `src/render/scene.ts`              | Store results and layer switches to the scene; origin matrix per plot                                                                        |
| `src/render/envelopeGhost.ts`      | Envelope as a ghost: walls and outlines per tier of identical floors, no stacked caps                                                        |
| `src/render/meshes.ts`             | Role meshes updated in place; dispose on replace                                                                                             |
| `src/render/materials.ts`          | Materials per role (envelope ghost, design, outside-envelope red)                                                                            |
| `src/render/origin.ts`             | Local metres to Mercator matrix                                                                                                              |
| `src/panels/*.tsx`                 | Status row, inputs, concepts, design metrics, grouped checks, not evaluated, rules table                                                     |
| `src/panels/AssessmentPanel.tsx`   | Status and summary chips above Checks, Review, Rules and How to use tabs                                                                     |
| `src/panels/AdjustPanel.tsx`       | Adjust building card: design sliders with the reset-to-generated icon                                                                        |
| `src/shell/*`                      | Navbar, bottom dock and right panel frames; `useWorkspaceLayout` holds dock, panel, tab and check-reveal state                               |
| `src/ui/Tabs.tsx`                  | Tab list with roving focus, arrows, Home and End; panels stay mounted                                                                        |
| `src/panels/DesignControls.tsx`    | Store-backed floors, floor height, footprint inset and coverage sliders, with generated reset                                                |
| `src/panels/checkGroups.ts`        | Checks to ordered category groups with status counts; whether a design fits                                                                  |
| `src/panels/statusLine.ts`         | The one-line inspector status from plot, result, engine error and selected design                                                            |
| `src/panels/format.ts`             | Number, area, length, percent and source-link formatting for the panels                                                                      |
| `src/ui/Collapsible.tsx`           | Heading button with `aria-expanded` and `aria-controls` over a hideable region                                                               |
| `src/ui/ConceptSwitcher.tsx`       | Side-by-side concept cards with fit status, key numbers, note and selection                                                                  |
| `src/ui/*`                         | Tokens and shared components. Rules in `.claude/rules/ui.md`                                                                                 |

Planned, not built: `src/render/animate.ts` (floor-stack and footprint tweens on discrete changes).

## Rendering spec

- Envelope: faint ghost, mostly lines; drawn after designs; never hides them.
- Designs: translucent fill (~0.3 opacity, `depthWrite: false`) by use, with opaque outline edges and floor lines so shape stays legible while dragging.
- Any design volume outside the envelope shows red.
- Existing OSM buildings inside the plot are hidden.
- While dragging: no animation, update buffers in place, labels refresh on release.
- Discrete changes (design, building type, road width): floor-stack tween ~250 ms, footprint morph via resampled outlines.
- Axis care: Mercator y points south; three.js is y-up, map is z-up.

## Design controls

`EngineRequest.overrides` has optional `floorCount`, `floorHeightM`, `footprintInsetM` and `coverage` fields. It applies only to `selectedDesignId`; omitted fields use that concept's generated baseline. `Design.generated` supplies the four baseline control values independently of edited metrics. Reset removes that concept's saved overrides for the current building type. Switching types restores each type's own saved adjustments. Current-plot and building-type edits preserve overrides; replacement and deletion clear them. Plot Undo/Redo stores only plot rings and roads, so undoing a deletion restores generated defaults.

The worker builds attempted floors without the generated FAR, OSR or road-height caps, then classifies and checks their actual geometry. Footprint inset is additional to required setbacks, and coverage is an upper bound on covered land. If no floor or only some requested floors fit the inset and setbacks, a note and failing design-fit check explain the shortfall. Class resolution is bounded and reports an unsettled class.

The How to use sample selector positions a fixture's bounding-box centre at the map centre, preserves its metre dimensions, roads and building type, commits one plot history entry, selects the drawing and focuses the camera. Building type stays outside plot history, as before.

Freehand completion projects to local metres and uses `src/geometry/simplify.ts` for Douglas-Peucker simplification at 0.5 m before revalidation and normalization.

`src/types/roadLabel.ts` shares road-list lettering between map labels and road inputs, including letters beyond Z.

`src/geometry/ground-setbacks.ts` computes the band between the plot and ground-floor envelope and one measured gap per edge in the worker. EngineOk.setbacks carries this plain local-metre data. `src/map/setbacks.ts` converts it and the ground envelope outline into a light fill, dashed line and labels. Plot overlays manage updates, style restoration and the independent setbacks layer switch.

Concept cards show a picture per building type and concept from `public/concepts/`. `src/ui/Separated.tsx` joins short values with a bold bar separator.

`src/types/format.ts` owns shared number/unit formatters for map, panels and generated checks: grouped values with fixed two decimals for metres, square metres, ratios and percentages, and whole floor counts.

## Queue 2 corrections

`src/geometry/road-rematching.ts` owns endpoint-based road and selected-edge rematching, shared by map edits and store reconciliation. The store keeps one selected road key for inputs and map highlights. Sample provenance is `sampleId`, set atomically on load and cleared by plot/road edits, deletion and history navigation; result, selection and design-control changes retain it.

`src/geometry/violations.ts` measures each attempted floor against its own class, actual top height and storey setbacks. `Design.violations` retains the outside polygons and area plus a FAR flag. The floor crossing the cumulative FAR budget and all higher floors are highlighted whole; highlighted area may exceed the exact FAR excess. Attempted floors and metrics remain unchanged. Normal and red meshes partition the attempted geometry without overlapping fills.

`src/geometry/height-plane.ts` builds separate patches from cached nearest-road cells, using the existing finite-segment distance and narrower-road tie rule. Adaptive triangles bound vertical interpolation error to 0.05 m, in addition to the existing millimetre cell-boundary approximation. Road strips extend the surface to zero at the far boundary. Result meshes include aligned outside buffers and a height-plane buffer, transferred with existing geometry. The independent `heightPlane` layer controls visibility only. All new scene roles use existing buffer reuse and disposal paths.

Ground setback labels carry quarter-edge, dashed-boundary and direction anchors in local metres. Map projection determines readable rotation and thin-band placement; camera changes refresh placement and collisions may suppress labels.

`src/panels/RuleInfo.tsx` and `ruleExplanations.ts` provide plain explanations alongside unchanged official wording and sources. Info tips use a viewport-bounded portal outside clipping containers. Numeric checks supply `numericGap` and failing summaries from original calculated values, with optional detail for offending area. Status links open the relevant group and row before scrolling and focusing it. The expanded status shows numeric gap tags instead of a Difference column; collapsed summaries retain actual and required values only.

## Failure evidence and unassessed inputs

Calculated checks retain raw numeric measurements, a plain explanation and an optional visual target. `src/geometry/failure-meshes.ts` partitions attempted geometry per failed height, setback or FAR rule; open-space and OSR checks use a footprint outline instead of a fictional missing-ground patch. New buffers are transferred and disposed with the existing scene roles. `selectedCheckId` isolates one calculated check and resets on input, request and concept changes. Pending or invalid states suppress stale red evidence.

`src/map/checkEvidence.ts` draws only measured road strips and actual road edges with numeric actual/required labels. `src/map/invalidPlot.ts` marks crossing segments only for a current invalid ring; rejecting a draft never marks the retained valid plot. Existing layer switches and overlay lifecycle apply.

`src/panels/UnassessedPanel.tsx` separates applicable evidence-dependent checks from calculated groups and classification facts. It describes the missing information and its source without a confirm-to-pass action. `failureExplanation.ts` formats plain calculated failure messages from original numeric data. The status row measures its height for scroll clearance; row details wrap below the name/status. Rules-table info controls occupy a reserved corner of the Limit cell.
