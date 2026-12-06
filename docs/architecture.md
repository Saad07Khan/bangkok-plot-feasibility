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
2. Inputs go into the store.
3. The engine bridge sends inputs to the worker; only the latest request is kept, stale results are dropped.
4. Worker returns envelope floors, designs, metrics and checks as plain data plus transferable vertex buffers.
5. Store holds results; UI panels re-render via selectors; the render layer updates meshes in place.

## Modules (planned; update as built)

Built so far: `src/main.tsx` (mounts the app; `#kit` shows the UI kit), `src/App.tsx` (app shell), `src/ui/tokens.css` (design tokens), `src/ui/icons.tsx` (outline icons), `src/ui/*.tsx` (Button, Card, NumberField, Select, SegmentedControl, Slider, Switch, StatusChip, Stat/Stats, Alert, RulesTable, Checklist), `src/ui/kit/KitPage.tsx` (every component on one page). Contracts in `src/types/` (geometry, plot, rules, results, engine), reference plots A to F in `src/fixtures/plots.ts`, and the vanilla Zustand store in `src/state/store.ts` (inputs, latest-wins results, design selection).

| Path                          | Responsibility                                                                                                                      |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `src/rules/zone-*.json`       | Rule values for the chosen zone, each with source document, clause and URL                                                          |
| `src/rules/rules.ts`          | Load and type rule data; pick rules for a building type and road width                                                              |
| `src/geometry/projection.ts`  | lon/lat ⇄ local metres around a plot origin (tangent plane)                                                                         |
| `src/geometry/plot.ts`        | Plot polygon in metres, edge list, edge types (road / neighbour), validation                                                        |
| `src/geometry/setbacks.ts`    | Per-edge setback: offset each edge as an open path, union strips, subtract from plot                                                |
| `src/geometry/envelope.ts`    | Floor-by-floor allowed area: setback polygon ∩ road-height cut-off at each floor height                                             |
| `src/geometry/designs.ts`     | Concept designs generated inside the envelope, capped by FAR and OSR                                                                |
| `src/geometry/metrics.ts`     | Areas, GFA, FAR, OSR, coverage; all reconcile                                                                                       |
| `src/geometry/checks.ts`      | Pass/fail checklist per design with margins and rule source                                                                         |
| `src/worker/engine.worker.ts` | Runs geometry; exposed via comlink                                                                                                  |
| `src/engine/bridge.ts`        | Store ⇄ worker; latest-wins requests                                                                                                |
| `src/state/store.ts`          | Zustand store: inputs, results, UI state                                                                                            |
| `src/map/map.ts`              | MapLibre setup, OpenFreeMap style, context buildings, hide buildings on the plot                                                    |
| `src/map/draw.ts`             | terra-draw setup and validation                                                                                                     |
| `src/render/layer.ts`         | three.js custom layer: shared context, `autoClear=false`, `resetState()`, origin matrix, repaint only while animating               |
| `src/render/meshes.ts`        | Build/update envelope and design meshes and edge lines; dispose on replace                                                          |
| `src/render/materials.ts`     | Materials per role (envelope ghost, design by use, outside-envelope red)                                                            |
| `src/render/animate.ts`       | Floor-stack and footprint tweens on discrete changes only                                                                           |
| `src/ui/*`                    | Tokens and shared components; panels (inputs, rules, design cards, checklist, metrics) compose them. Rules in `.claude/rules/ui.md` |

## Rendering spec

- Envelope: faint ghost, mostly lines; drawn after designs; never hides them.
- Designs: translucent fill (~0.3 opacity, `depthWrite: false`) by use, with opaque outline edges and floor lines so shape stays legible while dragging.
- Any design volume outside the envelope shows red.
- Existing OSM buildings inside the plot are hidden.
- While dragging: no animation, update buffers in place, labels refresh on release.
- Discrete changes (design, building type, road width): floor-stack tween ~250 ms, footprint morph via resampled outlines.
- Axis care: Mercator y points south; three.js is y-up, map is z-up.
