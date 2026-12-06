import { FillRule, unionD } from 'clipper2-ts'
import type { MultiPolygon, Ring, Vec2 } from '../types/geometry'
import type { LocalEdge } from './plot'
import { clipLinear, polygons, PRECISION } from './polygons'
import { triangulate } from './triangulate'
import type { Triangle } from './triangulate'

const CELL_ERROR_M = 0.00025
const MAX_CELL_DEPTH = 24
export function distanceToEdge(point: Vec2, edge: LocalEdge): number {
  const dx = edge.b.x - edge.a.x,
    dy = edge.b.y - edge.a.y
  const length2 = dx * dx + dy * dy
  const t = length2
    ? Math.max(0, Math.min(1, ((point.x - edge.a.x) * dx + (point.y - edge.a.y) * dy) / length2))
    : 0
  return Math.hypot(point.x - edge.a.x - t * dx, point.y - edge.a.y - t * dy)
}
function clipCell(triangle: Triangle, value: (p: Vec2) => number, depth = 0): Vec2[][] {
  const [a, b, c] = triangle
  const values = triangle.map(value)
  const midpoints: Triangle = [
    { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 },
    { x: (c.x + a.x) / 2, y: (c.y + a.y) / 2 },
  ]
  const actual = midpoints.map(value)
  const error = Math.max(
    ...actual.map((v, i) => Math.abs(v - ((values[i] ?? 0) + (values[(i + 1) % 3] ?? 0)) / 2)),
  )
  const all = [...values, ...actual]
  if (Math.min(...all) > error) return []
  if (Math.max(...all) < -error) return [[...triangle]]
  if (error <= CELL_ERROR_M || depth >= MAX_CELL_DEPTH) {
    const clipped = clipLinear(triangle, value)
    return clipped.length >= 3 ? [clipped] : []
  }
  const [ab, bc, ca] = midpoints
  return [
    [a, ab, ca],
    [ab, b, bc],
    [ca, bc, c],
    [ab, bc, ca],
  ].flatMap((points) => {
    const [p, q, r] = points
    return p && q && r ? clipCell([p, q, r], value, depth + 1) : []
  })
}
export type RoadCells = readonly { readonly edge: LocalEdge; readonly area: MultiPolygon }[]

export function roadCellsFor(ring: Ring, edges: readonly LocalEdge[]): RoadCells {
  return nearestRoadCells(
    ring,
    edges.filter((edge) => edge.widthM !== null),
  )
}
export function nearestRoadCells(
  ring: Ring,
  roads: readonly LocalEdge[],
): readonly { edge: LocalEdge; area: MultiPolygon }[] {
  if (roads.length === 1) {
    const edge = roads[0]
    return edge ? [{ edge, area: [{ outer: ring, holes: [] }] }] : []
  }
  return roads.map((edge) => {
    let triangles = triangulate({ outer: ring, holes: [] })
    for (const other of roads) {
      if (other === edge) continue
      const pieces = triangles.flatMap((t) =>
        clipCell(t, (p) => distanceToEdge(p, edge) - distanceToEdge(p, other)),
      )
      triangles = pieces.flatMap((outer) => triangulate({ outer, holes: [] }))
    }
    return {
      edge,
      area: polygons(
        unionD(
          triangles.map((t) => [...t]),
          [],
          FillRule.NonZero,
          PRECISION,
        ),
      ),
    }
  })
}
