import { plotFixtures } from '../fixtures/plots'
import type { LngLat, Ring } from '../types/geometry'
import { edgeKey } from './plot'
import type { LocalEdge } from './plot'
import { unproject } from './projection'

const ORIGIN: LngLat = [100.56, 13.73]
export function inputFor(
  ring: Ring = [
    { x: 0, y: 0 },
    { x: 40, y: 0 },
    { x: 40, y: 50 },
    { x: 0, y: 50 },
  ],
  widthM = 12,
) {
  const points = ring.map((p) => unproject(p, ORIGIN))
  const a = points[0],
    b = points[1]
  if (!a || !b) throw new Error('Missing edge')
  return { ring: points, roads: [{ key: edgeKey(a, b), widthM }] }
}
export function fixtureEdges(index: number): LocalEdge[] {
  const fixture = plotFixtures[index]
  if (!fixture) throw new Error('Missing fixture')
  return fixture.ring.map((a, i) => {
    const b = fixture.ring[(i + 1) % fixture.ring.length]
    if (!b) throw new Error('Missing endpoint')
    return { a, b, key: `${i}`, widthM: fixture.roads.find((r) => r.edge === i)?.widthM ?? null }
  })
}
export function fixtureInput(index: number) {
  const f = plotFixtures[index]
  if (!f) throw new Error('Missing fixture')
  const ring = f.ring.map((v) => unproject(v, f.origin))
  return {
    ring,
    roads: f.roads.map((road) => {
      const a = ring[road.edge],
        b = ring[(road.edge + 1) % ring.length]
      if (!a || !b) throw new Error('Missing endpoint')
      return { key: edgeKey(a, b), widthM: road.widthM }
    }),
  }
}
