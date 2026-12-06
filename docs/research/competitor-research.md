# Competitor research: zoning feasibility tools

Studied 2026-12-06 in the browser. Sources are vendor pages and docs, so feature claims are the vendors' own.

## Tools studied

| Tool                                    | What we saw                                                                                                                                                                                                                                                                                                                          | Source                                                                                                                                                     |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Autodesk Forma Site Design              | 1:43 demo: globe address search loads the site with real 3D context; sketch massing with handles; proposals list (left); live metrics (right); sun/wind/noise heatmaps draped on the ground                                                                                                                                          | https://www.autodesk.com/products/forma-site-design/overview                                                                                               |
| Zoneomics 3D Envelope (Forma extension) | Pick address or draw polygon; building controls in a side panel; generate translucent envelope; edit controls in the panel; envelope library. US/Canada only                                                                                                                                                                         | https://www.autodesk.com/blogs/design-with-forma/autodesk-and-zoneomics-partner-to-bring-zoning-responsive-building-envelopes-to-forma/                    |
| TestFit Site Solver / Urban Planner     | Draw site from parcel data; zoning profile (FAR, parking); setbacks "street face by street face and floor by floor"; road width traded against buildable area; FAR/coverage update on every edit; MCP connector drives a deterministic engine                                                                                        | https://www.testfit.io/product/site-solver, https://www.testfit.io/product/urban-planner, https://www.testfit.io/mcp                                       |
| Archistar                               | Plot outline on cadastre; design options grouped by typology with thumbnails; picked option shown in 3D on the plot with landscaped open space; risk layer toggles; AI PreCheck checks plans against planning controls                                                                                                               | https://www.archistar.ai/                                                                                                                                  |
| ArcGIS Urban                            | Envelope = max extent from height, setback and skyplane rules; FAR and coverage then limit what fills it. Rules at zone, overlay and parcel-override level. Setbacks per edge by orientation and street adjacency, in tiers by start height. Skyplanes: inclined planes by angle and offset. Warning labels validate drawn buildings | https://doc.esri.com/en/arcgis-urban/latest/help/help-zoning-envelopes.html, https://doc.esri.com/en/arcgis-urban/latest/help/help-zoning-regulations.html |
| Giraffe                                 | Engine runs in a background worker in the browser; recalculates only changed geometry plus dependants, including while dragging; map updates first, metrics a moment later; pause engine; per-geometry error states                                                                                                                  | https://intercom.help/giraffe-knowledgebase-v6/en/articles/13762978-giraffe-engine                                                                         |
| Gridics                                 | Zoning code text digitised into a rules engine; CodeHUB links code text to the map; ZoneIQ shows development potential in real-time 3D                                                                                                                                                                                               | https://gridics.com/                                                                                                                                       |

Not captured: Giraffe's demo video (behind a personal-details form). ArcGIS Urban and Gridics product videos were not opened.

## What to take for the Bangkok tool

| From                     | Take                                                | How it applies here                                                                                                                                  |
| ------------------------ | --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| ArcGIS Urban             | Envelope vs. fill split                             | Show the envelope (setbacks + height + road-angle plane) separately from the FAR/OSR budget that limits what fills it. Answers "floor areas add up". |
| ArcGIS Urban             | Per-edge attributes                                 | Each plot edge gets a type: road-facing (with road width) or neighbour. Setbacks and planes come from the edge type. Handles irregular plots.        |
| ArcGIS Urban             | Skyplanes                                           | Model the road-width height rule as an inclined plane from the far side of the road. Verify the exact Thai rule first.                               |
| ArcGIS Urban             | Rule levels                                         | Zone defaults, then overlays, then plot overrides. Keep it as data with sources.                                                                     |
| ArcGIS Urban / Archistar | Validate designs, don't just generate               | Each concept design runs through the same rule checks, giving the pass/fail checklist.                                                               |
| TestFit                  | Setbacks per street face and per floor              | Tiered setbacks (podium vs. tower) per edge.                                                                                                         |
| TestFit                  | Road width vs. buildable area                       | Road width input visibly changes the envelope and totals. Good demo moment.                                                                          |
| TestFit                  | Numbers never drift from the model                  | One computed state drives both 3D and the metrics panel.                                                                                             |
| TestFit MCP              | Deterministic engine, AI only as the driver         | Our rule engine is pure functions; AI (if any) never decides compliance. Worth a line in the one-pager.                                              |
| Giraffe                  | Background-worker engine with incremental recompute | Run geometry in a Web Worker; recompute only what changed; render the envelope first, metrics after. Keeps dragging smooth.                          |
| Giraffe                  | Visible error states                                | Invalid plot (self-intersecting, too small, no road edge) shows a clear state instead of breaking.                                                   |
| Forma                    | Real context on load                                | Address/map search, then OSM buildings around the plot in grey; ours in colour.                                                                      |
| Forma / Zoneomics        | Layout                                              | Left: options list. Centre: 3D. Right: rules and metrics, editable. Translucent envelope with solid massing inside.                                  |
| Archistar                | Option cards                                        | Design options as cards with thumbnail and key numbers; pick one to view in 3D. Show open space as landscaped area.                                  |
| Gridics                  | Code text linked to rules                           | Every rule row links to its clause in the Thai source.                                                                                               |

Gap none of them fill: no tool found covers Bangkok or Thai rules.

## Open resources (free to use or read), checked 2026-12-06

Candidate repos for this assignment deliberately excluded.

| Resource                                                                                                                     | Type / license                                  | Take                                                                                                                                                           |
| ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ZoningEnvelope (Rhino plugin) https://github.com/EthanAlong/ZoningEnvelope                                                   | Repo, NO license: ideas only, don't copy code   | Click street edge, side/rear auto-assigned; translucent envelope; setback lines + edge labels on the ground; volume outside envelope drawn red; JSON rule sets |
| Parametric Zoning Tool (Medium, NYC) https://medium.com/generative-design-course/parametric-zoning-tool-06b9565e2bca         | Article                                         | JSON rule-book separate from geometry; front edge = nearest road, opposite = rear, rest = sides; phase 1 envelope, phase 2 compliance check                    |
| Open Stoop https://github.com/gencodiv/open-stoop                                                                            | Python, MIT (Turkish rules)                     | Planar metres only; ADRs for decisions; envelope then compare massings                                                                                         |
| MapLibre + three.js custom layer https://maplibre.org/maplibre-gl-js/docs/examples/add-3d-model/                             | Official example, BSD                           | Base pattern for our 3D layer                                                                                                                                  |
| MapLibre 3D buildings https://maplibre.org/maplibre-gl-js/docs/examples/display-buildings-in-3d/                             | Official example                                | OpenFreeMap building layer extruded by render_height                                                                                                           |
| Terra Draw https://github.com/JamesLMilner/terra-draw                                                                        | MIT, 1.1k stars, active                         | Polygon draw/edit with MapLibre adapter                                                                                                                        |
| clipper2-ts https://github.com/countertype/clipper2-ts                                                                       | BSL-1.0, active                                 | Inward setbacks on concave plots                                                                                                                               |
| straight-skeleton https://github.com/StrandedKitty/straight-skeleton                                                         | MIT                                             | Only if we want sloped/hipped envelope tops                                                                                                                    |
| Codrops buildings wave https://tympanus.net/codrops/2019/01/30/buildings-wave-animation-with-three-js/                       | Tutorial                                        | Staggered per-element tweens for the floor-stack animation                                                                                                     |
| three.js forum: morph extruded shape https://discourse.threejs.org/t/morph-extruded-shape-geometry-end-to-another-shape/3520 | Forum                                           | Morph targets for footprint changes                                                                                                                            |
| Bangkok BDCTL_POLYGON (data.go.th) https://data.go.th/en/dataset/bdctl_polygon                                               | BMA dataset on building-control ordinance areas | Blocked from this connection; open in your own browser and check format/licence                                                                                |

## Rendering architecture notes (2026-12-06)

- Figma split: C++ document/canvas engine (asm.js, later Wasm) with its own GPU renderer; React/TS only for the UI around it. https://www.figma.com/blog/building-a-professional-design-tool-on-the-web/ , https://www.figma.com/blog/webassembly-cut-figmas-load-time-by-3x/ , https://www.figma.com/blog/figma-rendering-powered-by-webgpu/
- Our version: plain three.js engine module in a MapLibre custom layer; React only for panels; Zustand subscribe (transient) feeds the engine; geometry in a Worker.
- MapLibre three.js example (shared GL context, autoClear=false, resetState per frame, origin + meter scale): https://maplibre.org/maplibre-gl-js/docs/examples/add-3d-model/ ; custom layer contract: https://maplibre.org/maplibre-gl-js/docs/API/interfaces/CustomLayerInterface/
- Skills: https://github.com/CloudAI-X/threejs-skills (MIT, ~4.9k stars; threejs-performance, threejs-geometry, threejs-fundamentals relevant)
- Alternatives seen, not chosen: https://github.com/RodrigoHamuy/react-three-map (R3F inside MapLibre, MIT), https://github.com/dvt3d/maplibre-three-plugin (Apache-2.0)
- Perf reading: https://www.utsubo.com/blog/threejs-best-practices-100-tips ; zustand transient updates: https://github.com/pmndrs/zustand

## Curated open-source list (verified 2026-12-06, supersedes earlier lists)

KEEP (read the actual docs/code):

- MapLibre raw three.js custom layer (pre-#8567 version of test/examples/add-a-3d-model-using-threejs.html): shared canvas+context, autoClear=false, resetState() before render, origin MercatorCoordinate + meterInMercatorCoordinateUnits() scale, args.defaultProjectionData.mainMatrix. Example calls triggerRepaint() every frame: do NOT copy that.
- MapLibre display-buildings-in-3d: OpenFreeMap planet source, source-layer "building", filter hide_3d != true, height from render_height (bright style + our own extrusion layer).
- Terra Draw + terra-draw-maplibre-gl-adapter (MIT): polygon mode; built-in ValidateNotSelfIntersecting, ValidateMinAreaSquareMeters, ValidateMaxAreaSquareMeters; validation gets updateType finish/commit/provisional; select mode with draggable coordinates + midpoints.
- clipper2-ts (BSL-1.0): inflatePaths (JoinType, EndType incl. open paths), intersect/union/difference. Tracks PolyClipping/Clipper2.
- comlink (Apache-2.0, 12.8k stars): worker RPC.
- three.js BufferGeometryUtils.mergeGeometries; ShapeGeometry triangulates via built-in Earcut.
- CloudAI-X/threejs-skills threejs-performance (MIT): current (r182/r183 notes), concrete mistakes list.
- Zustand subscribe (transient updates).

INSPIRATION ONLY (no code reuse):

- ZoningEnvelope (no licence): click street edge, auto side/rear, outside-envelope volume in red.
- Parametric Zoning Tool (Medium): JSON rule-book, envelope then compliance phases.

DROPPED:

- Open Stoop (Python, Turkish rules; can't run in browser).
- straight-skeleton (we don't need hipped tops).
- react-three-map (R3F; we chose vanilla three).
- maplibre-gl-three (7 stars, ECEF + 3D Tiles focus; overkill).
- dvt3d/maplibre-three-plugin (not needed).
- Codrops buildings-wave (2019, TweenMax) and three.js forum morph thread (we do our own resample + tween).
- stats-gl (no licence in GitHub metadata; renderer.info + DevTools enough).
- Utsubo "100 tips" (generic; threejs-performance skill covers it).
