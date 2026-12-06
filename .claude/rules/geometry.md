---
paths:
  - 'src/geometry/**'
  - 'src/rules/**'
  - 'src/worker/**'
---

# Geometry and rules

- Pure functions only: no DOM, no store imports, and no three.js except `ShapeUtils` in `triangulate.ts` (Saad's call).
- Units are metres in the local tangent plane from `projection.ts`. Convert at the boundary, never inside the maths.
- Polygons: counter-clockwise outer rings, no repeated closing point inside the engine.
- Use clipper2-ts for offsets and booleans. Per-edge setbacks = offset each edge as an open path by its own distance, union, subtract from the plot.
- The road-height rule is applied per floor as a 2D cut-off, not 3D booleans.
- Every rule value is read from `src/rules/zone-*.json`, and every check returns the rule's source with its result.
- Metrics must reconcile: sum of floor areas = GFA; FAR = GFA / the area the rule defines; OSR per its legal definition.
- Worker output: plain data plus transferable `Float32Array`s. No class instances.
