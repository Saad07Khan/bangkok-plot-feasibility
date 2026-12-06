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

const MIN_PIECE = 1e-6

function crossingAt(a: Vec2, b: Vec2, c: Vec2, d: Vec2): number | null {
  const denominator = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x)
  if (denominator === 0) return null
  const t = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / denominator
  const u = ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / denominator
  return t > 0 && t < 1 && u >= 0 && u <= 1 ? t : null
}

function segmentInside(a: Vec2, b: Vec2, ring: Ring): (readonly [Vec2, Vec2])[] {
  const at = (t: number): Vec2 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
  const cuts = ring.flatMap((c, i) => {
    const d = ring[(i + 1) % ring.length]
    const t = d ? crossingAt(a, b, c, d) : null
    return t === null ? [] : [t]
  })
  const stops = [0, ...cuts.sort((x, y) => x - y), 1]
  const pieces: (readonly [Vec2, Vec2])[] = []
  let start: number | null = null
  stops.slice(1).forEach((end, i) => {
    const from = stops[i] ?? 0
    const inside =
      end - from > MIN_PIECE &&
      pointInPolygonD(at((from + end) / 2), [...ring]) !== PointInPolygonResult.IsOutside
    if (inside) start ??= from
    if ((!inside || end === 1) && start !== null) {
      const stop = inside ? end : from
      if (stop - start > MIN_PIECE) pieces.push([at(start), at(stop)])
      start = null
    }
  })
  return pieces
}

// Outer rings are CCW, so the plot lies left of a to b and the road to its right.
function roadStrip(ring: Ring, edge: LocalEdge, widthM: number): RoadStrip {
  const { a, b } = edge
  const lengthM = Math.hypot(b.x - a.x, b.y - a.y)
  const normal = { x: (b.y - a.y) / lengthM, y: -(b.x - a.x) / lengthM }
  const raw = [a, offset(a, normal, widthM), offset(b, normal, widthM), b]
  const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  const strip = clippedStrip(ring, raw, offset(middle, normal, Math.min(PROBE_M, widthM / 2)))
  return {
    key: edge.key,
    widthM,
    strip,
    centreline: segmentInside(offset(a, normal, widthM / 2), offset(b, normal, widthM / 2), strip),
  }
}

export function roadStrips(ring: Ring, edges: readonly LocalEdge[]): readonly RoadStrip[] {
  return edges.flatMap((edge) => (edge.widthM === null ? [] : [roadStrip(ring, edge, edge.widthM)]))
}
