import { areaD, pointInPolygonD, PointInPolygonResult, unionD, FillRule } from 'clipper2-ts'
import type { PathsD } from 'clipper2-ts'
import type { MultiPolygon, Ring, Vec2 } from '../types/geometry'

export const PRECISION = 3
export const ARC_TOLERANCE_M = 0.0001
export function paths(area: MultiPolygon): PathsD {
  return area.flatMap((p) => [[...p.outer], ...p.holes.map((h) => [...h])])
}
export function polygons(input: PathsD): MultiPolygon {
  const outers: { outer: Vec2[]; holes: Vec2[][] }[] = input
    .filter((r) => areaD(r) > 0)
    .map((outer) => ({ outer, holes: [] }))
  for (const hole of input.filter((r) => areaD(r) < 0)) {
    const point = hole[0]
    if (!point) continue
    const parent = outers
      .filter((p) => pointInPolygonD(point, p.outer, PRECISION) !== PointInPolygonResult.IsOutside)
      .sort((a, b) => areaD(a.outer) - areaD(b.outer))[0]
    if (!parent) throw new Error('Polygon hole has no containing outer ring')
    parent.holes.push(hole)
  }
  return outers
}
export function polygonArea(area: MultiPolygon): number {
  return area.reduce(
    (sum, p) =>
      sum +
      Math.abs(areaD([...p.outer])) -
      p.holes.reduce((s, h) => s + Math.abs(areaD([...h])), 0),
    0,
  )
}
export function unionAreas(areas: readonly MultiPolygon[]): MultiPolygon {
  const input = areas.flatMap(paths)
  return input.length ? polygons(unionD(input, [], FillRule.NonZero, PRECISION)) : []
}
export function clipLinear(ring: Ring, value: (point: Vec2) => number): Vec2[] {
  const result: Vec2[] = []
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]
    if (!b) return
    const va = value(a),
      vb = value(b)
    if (va <= 0) result.push(a)
    if ((va < 0 && vb > 0) || (va > 0 && vb < 0)) {
      const t = va / (va - vb)
      result.push({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) })
    }
  })
  return result
}
