import { differenceD, FillRule, pointInPolygonD, PointInPolygonResult } from 'clipper2-ts'
import type { RoadStrip } from '../types/engine'
import type { Ring, Vec2 } from '../types/geometry'
import type { LocalEdge } from './plot'
import { polygonArea, polygons, PRECISION } from './polygons'

// Just outside the road edge, to find which clipped piece still touches it.
const PROBE_M = 0.01

function offset(p: Vec2, normal: Vec2, distanceM: number): Vec2 {
  return { x: p.x + normal.x * distanceM, y: p.y + normal.y * distanceM }
}

function clippedStrip(ring: Ring, raw: Ring, probe: Vec2): Ring {
  const pieces = polygons(differenceD([[...raw]], [[...ring]], FillRule.NonZero, PRECISION))
  const touching = pieces.find(
    (piece) => pointInPolygonD(probe, [...piece.outer]) !== PointInPolygonResult.IsOutside,
  )
  const largest = [...pieces].sort((a, b) => polygonArea([b]) - polygonArea([a]))[0]
  return (touching ?? largest)?.outer ?? []
}

// Outer rings are CCW, so the plot lies left of a to b and the road to its right.
function roadStrip(ring: Ring, edge: LocalEdge, widthM: number): RoadStrip {
  const { a, b } = edge
  const lengthM = Math.hypot(b.x - a.x, b.y - a.y)
  const normal = { x: (b.y - a.y) / lengthM, y: -(b.x - a.x) / lengthM }
  const raw = [a, offset(a, normal, widthM), offset(b, normal, widthM), b]
  const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  return {
    key: edge.key,
    widthM,
    strip: clippedStrip(ring, raw, offset(middle, normal, Math.min(PROBE_M, widthM / 2))),
    centreline: [offset(a, normal, widthM / 2), offset(b, normal, widthM / 2)],
  }
}

export function roadStrips(ring: Ring, edges: readonly LocalEdge[]): readonly RoadStrip[] {
  return edges.flatMap((edge) => (edge.widthM === null ? [] : [roadStrip(ring, edge, edge.widthM)]))
}
