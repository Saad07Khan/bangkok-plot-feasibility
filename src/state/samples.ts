import type { PlotFixture } from '../fixtures/plots'
import { edgeKey } from '../geometry/plot'
import { unproject } from '../geometry/projection'
import type { LngLat } from '../types/geometry'
import type { AppStore } from './store'

export function loadSample(store: AppStore, fixture: PlotFixture, centre: LngLat): void {
  const xs = fixture.ring.map((p) => p.x),
    ys = fixture.ring.map((p) => p.y)
  const x = (Math.min(...xs) + Math.max(...xs)) / 2
  const y = (Math.min(...ys) + Math.max(...ys)) / 2
  const ring = fixture.ring.map((p) => unproject({ x: p.x - x, y: p.y - y }, centre))
  const roads = fixture.roads.flatMap((road) => {
    const a = ring[road.edge],
      b = ring[(road.edge + 1) % ring.length]
    return a && b ? [{ key: edgeKey(a, b), widthM: road.widthM }] : []
  })
  store.getState().setBuildingType(fixture.buildingType)
  store.getState().commitPlot({ ring, roads }, undefined, fixture.id)
}
