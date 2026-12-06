---
paths:
  - 'src/render/**'
  - 'src/map/**'
---

# Rendering

- three.js shares MapLibre's canvas and GL context: `autoClear = false`, `renderer.resetState()` before every render.
- Place everything from one origin: `MercatorCoordinate.fromLngLat(origin)` and scale `meterInMercatorCoordinateUnits()`. Geometry stays in local metres.
- Never call `triggerRepaint()` every frame. Repaint on change, and only loop while a tween runs.
- Update existing buffers while dragging; call `computeBoundingSphere()` after editing vertices.
- When replacing a mesh, dispose its geometry and material (and textures).
- One merged mesh per design; context buildings are MapLibre fill-extrusions, not three.js.
- Translucent fills use `depthWrite: false` and explicit `renderOrder`; edges and floor lines stay opaque.
- No per-frame allocations in the render or animation loop.
- No real-time shadows unless profiled.
- React components never import from `src/render`; they talk to the store.
