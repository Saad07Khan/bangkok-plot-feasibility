import { areaD } from 'clipper2-ts'
import type { LngLat, Ring, Vec2 } from '../types/geometry'
import type { EdgeKey, PlotInput, PlotIssue, RoadEdge } from '../types/plot'
import { project } from './projection'

export type LocalEdge = {
  readonly a: Vec2
  readonly b: Vec2
  readonly key: EdgeKey
  readonly widthM: number | null
}
export type PreparedPlot = {
  readonly origin: LngLat
  readonly ring: Ring
  readonly edges: readonly LocalEdge[]
  readonly issues: readonly PlotIssue[]
}
const POSITION_EPSILON_M = 0.000001
// Drawn corners are rounded to about 1 cm, so a corner this close to a straight edge lies on it.
const STRAIGHT_TOLERANCE_M = 0.05
// Smallest plot the tool accepts; a product limit, not a rule value.
export const MIN_PLOT_AREA_M2 = 50

const EDGE_KEY_DECIMALS = 7

export function endpointKey(point: LngLat): string {
  return point.map((value) => value.toFixed(EDGE_KEY_DECIMALS)).join(',')
}

export function edgeKey(a: LngLat, b: LngLat): EdgeKey {
  return [endpointKey(a), endpointKey(b)].sort().join('|')
}

export function cross(a: Vec2, b: Vec2, c: Vec2): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
}

function onSegment(p: Vec2, a: Vec2, b: Vec2): boolean {
  return (
    Math.abs(cross(a, b, p)) < POSITION_EPSILON_M &&
    p.x >= Math.min(a.x, b.x) - POSITION_EPSILON_M &&
    p.x <= Math.max(a.x, b.x) + POSITION_EPSILON_M &&
    p.y >= Math.min(a.y, b.y) - POSITION_EPSILON_M &&
    p.y <= Math.max(a.y, b.y) + POSITION_EPSILON_M
  )
}

function intersects(a: Vec2, b: Vec2, c: Vec2, d: Vec2): boolean {
  return (
    (cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0) ||
    onSegment(a, c, d) ||
    onSegment(b, c, d) ||
    onSegment(c, a, b) ||
    onSegment(d, a, b)
  )
}

// A road marked on any piece of a merged collinear edge marks the whole edge, at the narrowest width.
function narrowestRoad(input: PlotInput, keys: readonly EdgeKey[]): RoadEdge | undefined {
  return input.roads
    .filter((r) => keys.includes(r.key))
    .reduce<RoadEdge | undefined>(
      (best, r) => (!best || r.widthM < best.widthM ? r : best),
      undefined,
    )
}

type MergedVertex = { readonly geo: LngLat; readonly p: Vec2; pieces: EdgeKey[] }

function onStraightEdge(p: Vec2, a: Vec2, b: Vec2): boolean {
  const lengthM = Math.hypot(b.x - a.x, b.y - a.y)
  if (lengthM <= POSITION_EPSILON_M) return false
  const along = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / lengthM ** 2
  return along > 0 && along < 1 && Math.abs(cross(a, b, p)) / lengthM < STRAIGHT_TOLERANCE_M
}

// Drops repeated corners and corners on a straight edge; each kept corner lists the drawn edges it now spans.
function mergeStraightEdges(input: readonly LngLat[], origin: LngLat): MergedVertex[] {
  const kept = input
    .map((geo) => ({ geo, p: project(geo, origin) }))
    .filter((v, i, all) => {
      const previous = all[(i + all.length - 1) % all.length]
      return (
        !previous || Math.hypot(v.p.x - previous.p.x, v.p.y - previous.p.y) > POSITION_EPSILON_M
      )
    })
  const vertices = kept.map((v, i) => {
    const next = kept[(i + 1) % kept.length]
    return { ...v, pieces: next ? [edgeKey(v.geo, next.geo)] : [] }
  })
  let removed = true
  while (removed && vertices.length >= 3) {
    removed = false
    for (let i = 0; i < vertices.length; i++) {
      const previous = vertices[(i + vertices.length - 1) % vertices.length],
        current = vertices[i],
        next = vertices[(i + 1) % vertices.length]
      if (previous && current && next && onStraightEdge(current.p, previous.p, next.p)) {
        previous.pieces = [...previous.pieces, ...current.pieces]
        vertices.splice(i, 1)
        removed = true
        break
      }
    }
  }
  return vertices
}

// Every drawn edge that lies on the same straight plot edge as the given one, in ring order.
export function straightEdgeKeys(ring: readonly LngLat[], key: EdgeKey): readonly EdgeKey[] {
  const origin = ring[0] ?? [0, 0]
  return mergeStraightEdges(ring, origin).find((v) => v.pieces.includes(key))?.pieces ?? [key]
}

export function preparePlot(input: PlotInput): PreparedPlot {
  const issues: PlotIssue[] = []
  const origin: LngLat = input.ring[0] ?? [0, 0]
  const vertices = mergeStraightEdges(input.ring, origin)
  const reversed = areaD(vertices.map((v) => v.p)) < 0
  if (reversed) vertices.reverse()
  const ring = vertices.map((v) => v.p)
  if (ring.length < 3 || ring.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y)))
    issues.push('too-few-points')
  const edges: LocalEdge[] = vertices.flatMap((v, i) => {
    const next = vertices[(i + 1) % vertices.length]
    if (!next) return []
    const key = edgeKey(v.geo, next.geo)
    const road = narrowestRoad(input, [key, ...(reversed ? next.pieces : v.pieces)])
    return [{ a: v.p, b: next.p, key: road?.key ?? key, widthM: road?.widthM ?? null }]
  })
  for (let i = 0; i < edges.length; i++)
    for (let j = i + 2; j < edges.length; j++) {
      if (i === 0 && j === edges.length - 1) continue
      const a = edges[i],
        b = edges[j]
      if (a && b && intersects(a.a, a.b, b.a, b.b) && !issues.includes('self-intersecting'))
        issues.push('self-intersecting')
    }
  if (Math.abs(areaD([...ring])) < MIN_PLOT_AREA_M2) issues.push('too-small')
  if (!edges.some((e) => e.widthM !== null)) issues.push('no-road-edge')
  if (input.roads.some((r) => !Number.isFinite(r.widthM) || r.widthM <= 0))
    issues.push('bad-road-width')
  return { origin, ring, edges, issues }
}
