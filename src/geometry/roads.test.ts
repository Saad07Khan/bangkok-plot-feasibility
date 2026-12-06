import { describe, expect, it } from 'vitest'
import { pointInPolygonD, PointInPolygonResult } from 'clipper2-ts'
import { distanceToEdge, nearestRoadCells } from './roads'
import { polygonArea, unionAreas } from './polygons'
import type { LocalEdge } from './plot'
import type { Ring } from '../types/geometry'

const ring: Ring = [
  { x: 0, y: 0 },
  { x: 40, y: 0 },
  { x: 40, y: 20 },
  { x: 20, y: 20 },
  { x: 20, y: 40 },
  { x: 0, y: 40 },
]
const roads: LocalEdge[] = [
  { a: { x: 0, y: 0 }, b: { x: 40, y: 0 }, key: 'south', widthM: 12 },
  { a: { x: 40, y: 20 }, b: { x: 20, y: 20 }, key: 'notch', widthM: 20 },
]
describe('nearest public road partition', () => {
  it('measures to finite road endpoints, including very short edges', () => {
    const edge = { a: { x: 0, y: 0 }, b: { x: 0.001, y: 0 }, key: 'short', widthM: 12 }
    expect(distanceToEdge({ x: 4.001, y: 3 }, edge)).toBeCloseTo(5, 10)
  })
  it('covers a concave plot and agrees with true segment distances', () => {
    const cells = nearestRoadCells(ring, roads)
    expect(polygonArea(unionAreas(cells.map((c) => c.area)))).toBeCloseTo(1200, 2)
    for (let x = 1.37; x < 40; x += 3)
      for (let y = 1.19; y < 40; y += 3) {
        const point = { x, y }
        if (pointInPolygonD(point, [...ring]) === PointInPolygonResult.IsOutside) continue
        const minimum = Math.min(...roads.map((r) => distanceToEdge(point, r)))
        const containing = cells.filter((cell) =>
          cell.area.some(
            (p) => pointInPolygonD(point, [...p.outer]) !== PointInPolygonResult.IsOutside,
          ),
        )
        expect(containing.length).toBeGreaterThan(0)
        for (const cell of containing)
          expect(distanceToEdge(point, cell.edge) - minimum).toBeLessThan(0.002)
      }
  })
})
