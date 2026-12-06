import { pointInPolygonD, PointInPolygonResult } from 'clipper2-ts'
import type { Vec2 } from '../types/geometry'
import { interiorPoint, ringAreaM2 } from './plotShape'

const inside = (ring: readonly Vec2[], p: Vec2) =>
  pointInPolygonD(p, [...ring]) === PointInPolygonResult.IsInside

const L: Vec2[] = [
  { x: 0, y: 0 },
  { x: 30, y: 0 },
  { x: 30, y: 5 },
  { x: 5, y: 5 },
  { x: 5, y: 30 },
  { x: 0, y: 30 },
]
const waisted: Vec2[] = [
  { x: 0, y: 0 },
  { x: 40, y: 0 },
  { x: 40, y: 20 },
  { x: 21, y: 11 },
  { x: 19, y: 11 },
  { x: 0, y: 20 },
]

describe('plot shape in local metres', () => {
  it('measures area whatever the winding', () => {
    expect(ringAreaM2(L)).toBeCloseTo(275, 6)
    expect(ringAreaM2([...L].reverse())).toBeCloseTo(275, 6)
  })
  it('finds a point inside concave, waisted and thin plots, where the centroid can fall outside', () => {
    expect(inside(L, interiorPoint(L))).toBe(true)
    expect(inside(waisted, interiorPoint(waisted))).toBe(true)
    const thin = [
      { x: 0, y: 0 },
      { x: 200, y: 0 },
      { x: 200, y: 0.5 },
      { x: 0, y: 0.5 },
    ]
    expect(inside(thin, interiorPoint(thin))).toBe(true)
    const u = [
      { x: 0, y: 0 },
      { x: 30, y: 0 },
      { x: 30, y: 30 },
      { x: 25, y: 30 },
      { x: 25, y: 5 },
      { x: 5, y: 5 },
      { x: 5, y: 30 },
      { x: 0, y: 30 },
    ]
    expect(inside(u, interiorPoint(u))).toBe(true)
  })
})
