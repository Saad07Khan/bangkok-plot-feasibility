# Session 2b: map and 3D

Brief lines served: "real site", "live", "accurate" (visible), "any plot shape". Spec sections 1 and 2.

Own: `src/map/**`, `src/render/**`, and `src/App.tsx` / `src/App.module.css` for placing map controls only. Also `docs/architecture.md` rows for modules you add. Build against `result.roads` from the contract. Until 2a lands, the engine returns `roads: []`, so test with fixtures that follow `RoadStrip`.

## Plot labels, in metres

- **Every plot edge** gets a length label at its midpoint, just outside the plot, in metres with one decimal ("24.3 m"). Road edges read "Road 12 m · 24.3 m".
- **Plot area** in m² at an interior point that is inside even for concave plots (not the plain centroid).
- **One formatter per unit**, as `.claude/rules/engineering.md` says. Lengths come from the same local-metre projection the engine uses (`src/geometry/projection.ts`). Don't use another distance formula.
- **Live during a corner drag**, without React re-renders: a GeoJSON source updated in place.
- **Hide** a label whose edge is shorter on screen than the label itself. Hide all labels below zoom 15.
- **Labels follow** undo, redo, delete and draw-new-plot. They vanish when the plot is deleted.

## Road edges, directly on the map

- **Hover:** in select mode, hovering an edge highlights the whole edge, with a pointer cursor.
- **Click an edge** to mark it as a road, as today. Click a road edge to select it.
- **Vertex handles keep priority:** dragging a corner never marks a road.
- **Colours:** road edges have their own colour. The selected road is thicker.
- **No dropdown needed:** everything works from the map. The panel dropdown stays as a fallback; don't remove it.

## Road right of way overlay

- From `result.roads`, draw each strip as a map fill with an outline and a dashed centreline.
- Add a width label across the strip, plus a short cross-section line with the width.
- Label it "Assumed right of way" so it never reads as a surveyed or actual road.
- Basemap roads and buildings stay as they are.
- **Road width changes** (12 → 18 → 10 m): the strip, centreline and label update as soon as the result arrives. The plot never moves.
- **Corner plots:** two strips. Where they overlap at the corner, draw it once (no double-dark overlap).
- **Road removed or plot deleted:** the strip goes.

## Layers (`store.layers`, `setLayerVisible`)

- A Layers control on the map, at the top right, with a checkbox per `LayerId`. Labels: Envelope, Design, Road right of way, Measurements, Surrounding buildings.
- **What each toggles:**
  - Envelope: the render layer's envelope mesh.
  - Design: the selected design mesh.
  - Road right of way: the strip overlay.
  - Measurements: edge and area labels.
  - Surrounding buildings: the `building-3d` layer's visibility.
- **Visibility only:** a toggle never changes a rule, a check or the result.
- The render layer reads `layers` through `subscribe`, not React. Repaint only on change.

## Camera

- **2D/3D button** in the existing map controls (bottom right). 2D is pitch 0. 3D goes back to the start pitch from `src/map/camera.ts`. The bearing is kept.
- **Focus plot button:** fit the plot's bounds with padding, keeping pitch and bearing. Disabled with no plot.

## 3D legibility (from the rendering spec in `docs/architecture.md`)

- **Envelope:** a faint ghost, mostly lines, drawn after the designs and never hiding them. Today it renders as a near-black wedge of dense floor lines. Show floor lines only where the outline changes, plus the top and bottom outlines, and make the fill very light.
- **Design:** the selected concept as a translucent fill with opaque outline edges and floor lines. Only the selected concept shows; switching concepts swaps the mesh.
- **Live drag:** no allocation per frame; buffers updated in place; replaced GPU objects disposed.

## Surrounding buildings on the plot

- **Hide inside the plot:** OSM buildings inside the plot are hidden, and come back when the plot moves or is deleted.
- **Verify before building:** `docs/research/libraries.md` lists "building ids in tiles" as unverified. Check in the running app (port 5174) whether `building-3d` features carry ids, or whether a `within` filter works on them. If neither works, say so and leave buildings visible rather than hiding the wrong ones.
- **Below zoom 14:** there are no 3D buildings, so show a short note on the map: "Zoom in to see surrounding buildings". Never an empty site without a word.

## Edge cases to test

- Concave, very thin, and waisted plots: labels and strips are correct.
- A very short road edge: still clickable, and its label hides.
- More than one road edge, and a road edge deleted while selected.
- Rapid width edits: the latest result wins, with no stale strip.
- A drawing-mode switch mid-drag.
- Undo and redo with roads.
- Deleting the plot: labels, strips and highlight all go.
- WebGL context loss and restore; style reload; tab hidden then shown; window resize.
- Teardown removes every layer, source and listener.
- Memory stays flat after 100 edits (existing alloc test pattern).
