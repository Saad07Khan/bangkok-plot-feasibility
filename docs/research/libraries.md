# Library research

Read 2026-12-06 from the installed packages (`node_modules`, versions pinned in `package.json`) and the upstream docs and examples linked below. "Verify" marks something not settled by a source, which the step that uses it must check first.

## MapLibre GL 6.21.0

- ESM only, named exports: `import { Map as MapLibreMap, MercatorCoordinate, LngLat } from 'maplibre-gl'`. Alias `Map` so it doesn't shadow the global `Map`.
- Pass `canvasContextAttributes: { antialias: true }` to the constructor, because custom layers only get MSAA if the context is created with it (official babylon and custom-style-layer examples).
- `CustomLayerInterface` (`maplibre-gl.d.ts`):
  - Fields: `id`, `type: 'custom'`, `renderingMode: '2d' | '3d'`. Use `'3d'` so the layer shares the depth buffer with the extruded buildings.
  - Methods: `onAdd(map, gl)`, `render(gl: WebGL2RenderingContext, options: CustomRenderMethodInput)`, and the optional `prerender` and `onRemove(map, gl)`.
- `CustomRenderMethodInput` carries:
  - matrices: `modelViewProjectionMatrix`, `projectionMatrix`, `defaultProjectionData.mainMatrix`
  - extras: `shaderData`, `getProjectionData`, `farZ`, `nearZ`, `fov`
- Matrix to use: `options.defaultProjectionData.mainMatrix`. Both official examples use it: `add-a-custom-style-layer.html` and `add-a-3d-model-with-babylonjs.html` in `maplibre/maplibre-gl-js/test/examples`.
  - That matrix is the Mercator camera, so keep the map in Mercator projection.
  - Globe needs `shaderData` and `getProjectionData` instead. It's out of scope.
- MapLibre blends custom layers with `blendFunc(ONE, ONE_MINUS_SRC_ALPHA)`, so translucent output must be premultiplied. Set `material.premultipliedAlpha = true` on translucent three materials.
  - Verify: the colours come out right over buildings.
- Placement:
  - `MercatorCoordinate.fromLngLat(origin, 0)` gives the origin.
  - `origin.meterInMercatorCoordinateUnits()` gives metres to Mercator units at that latitude.
  - Mercator y points south.
- `map.triggerRepaint()` requests one frame. Call it on change, and in a loop only while a tween runs.
  - The babylon example calls it every frame. Don't copy that.
- Context loss: MapLibre listens for `webglcontextlost` and `webglcontextrestored` on its canvas.
  - Verify how the custom layer is re-added after a restore. Test it with `WEBGL_lose_context`.

## OpenFreeMap (Liberty style) and OpenMapTiles schema

- Style URL: `https://tiles.openfreemap.org/styles/liberty`. No key.
- Vector source `openmaptiles` points at `https://tiles.openfreemap.org/planet`.
- The `building` source-layer has these properties: `render_height`, `render_min_height`, `colour`, `hide_3d`. Its ETL selects `osm_id`.
- Style layers:
  - `building` is a flat fill, z13 to z14.
  - `building-3d` is a `fill-extrusion` from minzoom 14, with filter `["!", ["has", "hide_3d"]]`, base `render_min_height`, height `render_height` and opacity 0.8.
  - Below z14 there are no 3D buildings, so the plot view should open at z16 or more.
- No `promoteId` and no `generateId` on the source, so `setFeatureState` by OSM id won't work as shipped.
  - To hide buildings on the plot, add an id exclusion to the `building-3d` filter.
  - Verify first: whether tiles carry `feature.id` or an `osm_id` property, using `queryRenderedFeatures` on a Bangkok tile. This is plan step 4.3.
- Many Bangkok buildings have no height tag, and `render_height` is approximated from levels or a default. Say so in the one-pager. Don't fix it.
- Attribution (OpenFreeMap, OpenMapTiles, OpenStreetMap) must stay visible, so keep the attribution control.

## three 0.187.0 inside the custom layer

The pattern below comes from the MapLibre examples, adapted to three:

```ts
onAdd(map, gl) {
  renderer = new WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true })
  renderer.autoClear = false
}
render(gl, options) {
  camera.projectionMatrix.fromArray(options.defaultProjectionData.mainMatrix).multiply(originMatrix)
  renderer.resetState()
  renderer.render(scene, camera)
}
```

- `resetState()` (WebGLRenderer.js:3656) resets three's cached GL state. Call it before every render, because MapLibre changes the state between frames.
- `originMatrix` is `makeTranslation(origin.x, origin.y, origin.z) · makeScale(s, -s, s)`, where `s = meterInMercatorCoordinateUnits()`.
  - Geometry is local metres: x east, y north, z up.
  - The negative y scale flips north to Mercator's south-pointing y, so no rotation is needed.
  - Build it once per origin change. Reuse `Matrix4` instances, with no allocation in `render`.
- `Matrix4` composes in JS doubles and uploads as float32. Keeping geometry local around the origin avoids the jitter the babylon example warns about.
- `forceContextLoss()` exists for testing context loss.
- On `onRemove`, dispose every geometry, material and texture, then call `renderer.dispose()`.
- `renderer.info.memory` gives geometry and texture counts, used for the leak check in step 5.4.

### From the threejs-performance and threejs-geometry skills (CloudAI-X/threejs-skills, MIT)

- A buffer attribute can't grow after its first render.
  - Allocate a capacity and use `geometry.setDrawRange(0, n)`.
  - When a drag adds vertices past the capacity, dispose the geometry and build a bigger one, doubling the capacity.
  - Set `attribute.needsUpdate = true` after edits, then call `computeBoundingSphere()`. A stale sphere culls a mesh that is still on screen.
- `transparent`, `side`, `blending` and `premultipliedAlpha` are compiled into the shader.
  - Never flip them at runtime. The outside-envelope red is its own material, not a toggled one.
- `material.dispose()` frees shader programs only, and `Object3D.dispose()` doesn't visit children.
  - Dispose geometry, material and textures per mesh, and traverse to free a group.
- Static meshes:
  - set `matrixAutoUpdate = false` and call `updateMatrix()` once
  - merge per design with `BufferGeometryUtils.mergeGeometries` (not the removed `mergeBufferGeometries`)
- Read `renderer.info.render.calls` after `render()`, because it resets at the start of each render.
- Use `Timer`, not the deprecated `Clock`, for tweens.
- `ShapeGeometry` and `ExtrudeGeometry` triangulate with Earcut, and holes come from `shape.holes`.
  - Floors with holes, from setbacks around a courtyard, need holes passed through. They can't be dropped.
- `EdgesGeometry(geo, thresholdAngle)` with `LineSegments` gives the outline edges and floor lines.
  - WebGL line width is always 1 px. Thicker lines need fat-line geometry, which isn't in the stack, so design around 1 px.

## terra-draw 1.40.0 and terra-draw-maplibre-gl-adapter 1.5.0

- `new TerraDraw({ adapter, modes, idStrategy?, tracked?, undoRedo? })`, then `draw.start()`.
  - Create it after the map's `load` event.
- Adapter: `new TerraDrawMapLibreGLAdapter({ map, coordinatePrecision?, renderBelowLayerId?, prefixId?, minPixelDragDistance... })`.
- Events: `ready`, `finish(id, ctx)`, `change(ids, type, ctx)`, `select`, `deselect`, `history`.
  - `change` fires on every drag move, so it drives the live update.
- Methods:
  - `getSnapshot`, `getSnapshotFeature`, `addFeatures`, `removeFeatures`, `updateFeatureGeometry`
  - `setMode`, `selectFeature`, `getFeaturesAtLngLat`, `clear`, `undo`, `redo`, `stop`
- `TerraDrawPolygonMode` options: `snapping`, `pointerDistance`, `keyEvents`, `editable`, `showCoordinatePoints`, `validation`.
- `validation(feature, { updateType: 'commit' | 'provisional' | 'finish', project, unproject, coordinatePrecision }) => { valid, reason }`.
  - Built-ins: `ValidateNotSelfIntersecting(feature)` and `ValidateMinAreaSquareMeters(feature, min)`.
  - A rejected edit is dropped, so the UI must say why, using `reason`.
- Select mode flags:
  - feature: `draggable`, `rotateable`, `scaleable`
  - `coordinates`: `midpoints`, `draggable`, `resizable`, `deletable`
- Output is GeoJSON in lon/lat. The ring repeats its first point and the winding is not guaranteed.
  - At the boundary, project to metres, drop the closing point, and force CCW.
- Picking the road edge isn't a terra-draw feature. It's our own code: a map click goes to metres, and the nearest edge within a pixel tolerance wins.

## clipper2-ts 3.0.0

- ESM, functional exports. Use the double-precision API, so there's no manual scaling:
  - `inflatePathsD(paths, delta, JoinType, EndType, miterLimit?, precision?, arcTolerance?)`
  - `intersectD`, `unionD`, `differenceD`, `xorD` (each `(subject, clip, FillRule, precision?)`)
  - `areaD`, `areaPathsD`, `isPositiveD`
- Points are `{ x, y }`, with `PathD = PointD[]` and `PathsD = PathD[]`.
  - `precision` is decimal places. Use 3, which is millimetres.
- `JoinType`: Miter, Square, Bevel, Round. `EndType`: Polygon, Joined, Butt, Square, Round.
- Per-edge setback: offset each edge as an open path by its own distance with `EndType.Round`, union the strips, and subtract them from the plot.
  - Round ends give the legal meaning, "distance from the boundary line ≥ d".
  - Butt ends under-cut near reflex corners.
- The output can be several polygons, or polygons with holes. A setback can split a waisted plot in two.
  - Every envelope and floor type must be a multipolygon, never a single ring.
- Use `FillRule.NonZero` for unions of strips.
- Sign of `areaD` for CCW in y-up metres: assert it in a test rather than assume it.
- The README warns about terser and BigInt. Vite 8 doesn't minify with terser, but check that `npm run build` output runs.

## comlink 4.4.2 and the Vite worker

- Main thread:

  ```ts
  const worker = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' })
  const api = wrap<EngineApi>(worker)
  ```

- Worker: `expose(api)`.
- Return buffers with `transfer(result, [buf.buffer, ...])`, which avoids a copy. Typed arrays are cloned otherwise.
- Calls can't be cancelled, so latest-wins is the bridge's job:
  - keep at most one call in flight plus one pending input
  - drop any result whose request id isn't the latest
- Errors reject the promise. A worker that fails to load fires `worker.onerror`, and the UI must show it.
- `releaseProxy` cleans up on teardown, including Vite HMR.
- Vitest runs in node with no `Worker`, so:
  - test the exposed `api` object directly
  - test the bridge with a fake api

## Zustand 5.1.0

- Engine and render use the vanilla store: `createStore` from `zustand/vanilla`, then `store.subscribe((state, prev) => …)`.
- React uses `useStore(store, selector)`.
- In v5, a selector that returns a new object or array each time causes a render loop. Use `useShallow` or select primitives.
- `subscribeWithSelector` middleware ships in the package (`zustand/middleware`), so it adds no dependency. Use it if comparing slices by hand gets repetitive.

## @turf/area 7.5.1 (dev only)

- Geodesic area of GeoJSON. Used only as the test oracle for `projection`: plot area in local metres within 0.1% of Turf.

## Vercel

- Static Vite app with build `npm run build` and output `dist`. No `vercel.json` is needed.
- Module workers and `new URL(..., import.meta.url)` are bundled by Vite.
- Verify after the first deploy: the worker chunk loads from the public URL with no login.
