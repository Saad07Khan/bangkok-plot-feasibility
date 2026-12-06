# Session 1b: map and drawing

Own: `src/map/**`.

Build, test-first:

- **`src/map/map.ts`:** create the MapLibre map in a given container.
  - OpenFreeMap Liberty style (`https://tiles.openfreemap.org/styles/liberty`), Mercator, `canvasContextAttributes: { antialias: true }`
  - start view: Bangkok at about [100.56, 13.73], zoom 16, pitch 50
  - attribution kept
  - return the map and a teardown
- **`src/map/draw.ts`:** terra-draw with the MapLibre adapter, created after the map's `load`.
  - polygon mode with validation (`ValidateNotSelfIntersecting`, `ValidateMinAreaSquareMeters` at 50 m²), and the rejection reason surfaced through a callback
  - select mode with draggable coordinates and midpoints
  - on every `change` to the plot feature, write the ring to the store with `appStore.getState().setRing(ring)`, with the closing point dropped
  - one plot at a time: drawing a new one replaces the old
- **`src/map/edges.ts`:**
  - edge keys from lon/lat endpoints, order-independent. Session 1a exports the same function from `src/geometry/plot.ts`. Write yours to the same rule (endpoints rounded to 7 decimals, sorted, joined) so the two match, and note it for the merge.
  - nearest-edge pick: a map click within 12 px of an edge returns its key
  - re-match road keys after a vertex insert or delete: an edge whose endpoints both survive keeps its key; an edge split by a midpoint passes its road flag to both halves
- **`src/map/MapView.tsx`:** a React component that mounts the map in a div and tears it down on unmount.
  - Clicking an edge in select mode calls `setRoad(key, 12)` if it isn't a road yet; otherwise it selects it.
  - It renders no panel UI.

Tests, in jsdom with a fake map:

- GeoJSON ring to store ring (closing point dropped)
- edge keys stable regardless of vertex order
- nearest-edge pick
- road keys surviving a vertex insert and delete

Don't fetch tiles in tests.

Not yours: hiding OSM buildings (iteration 2), and checking building ids in tiles (Claude does this in the browser).
