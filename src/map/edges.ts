import { edgeKey, endpointKey } from '../geometry/plot'
import type { LngLat, Vec2 } from '../types/geometry'
import type { EdgeKey, RoadEdge } from '../types/plot'

export const EDGE_PICK_RADIUS_PX = 12
// A click this close to a corner belongs to the corner handle, capped so short edges stay clickable.
const CORNER_HANDLE_PX = 8
const CORNER_SHARE_OF_EDGE = 1 / 3

export type Edge = { a: LngLat; b: LngLat; key: EdgeKey }
export function ringEdges(ring: readonly LngLat[]): Edge[] {
  return ring.flatMap((a, index) => {
    const b = ring[(index + 1) % ring.length]
    return b && endpointKey(a) !== endpointKey(b) ? [{ a, b, key: edgeKey(a, b) }] : []
  })
}

type Projector = { project(point: LngLat): Vec2 }
function distanceSquared(point: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const lengthSquared = dx * dx + dy * dy
  const t =
    lengthSquared === 0
      ? 0
      : Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared))
  return (point.x - a.x - t * dx) ** 2 + (point.y - a.y - t * dy) ** 2
}

function onCorner(click: Vec2, a: Vec2, b: Vec2): boolean {
  const zone = Math.min(CORNER_HANDLE_PX, Math.hypot(b.x - a.x, b.y - a.y) * CORNER_SHARE_OF_EDGE)
  return (
    Math.hypot(click.x - a.x, click.y - a.y) < zone ||
    Math.hypot(click.x - b.x, click.y - b.y) < zone
  )
}

export function nearestEdge(map: Projector, ring: readonly LngLat[], click: Vec2): EdgeKey | null {
  let nearest: EdgeKey | null = null
  let bestSquared = EDGE_PICK_RADIUS_PX ** 2
  for (const edge of ringEdges(ring)) {
    const a = map.project(edge.a)
    const b = map.project(edge.b)
    if (onCorner(click, a, b)) continue
    const squared = distanceSquared(click, a, b)
    if (squared <= bestSquared) {
      nearest = edge.key
      bestSquared = squared
    }
  }
  return nearest
}

function replacementChain(
  edge: Edge,
  ring: readonly LngLat[],
  previous: readonly LngLat[],
): Edge[] | null {
  const start = ring.findIndex((point) => endpointKey(point) === endpointKey(edge.a))
  if (start < 0) return null
  const previousKeys = new Set(previous.map(endpointKey))
  for (const direction of [1, -1]) {
    const chain: Edge[] = []
    let a = edge.a
    for (let offset = 1; offset < ring.length; offset++) {
      const b = ring[(start + direction * offset + ring.length) % ring.length]
      if (!b) break
      chain.push({ a, b, key: edgeKey(a, b) })
      if (endpointKey(b) === endpointKey(edge.b)) return chain
      if (previousKeys.has(endpointKey(b))) break
      a = b
    }
  }
  return null
}

function followDraggedVertex(
  previous: readonly LngLat[],
  next: readonly LngLat[],
  roads: readonly RoadEdge[],
) {
  const oldKeys = new Set(previous.map(endpointKey))
  const newKeys = new Set(next.map(endpointKey))
  const removed = previous.filter((point) => !newKeys.has(endpointKey(point)))
  const added = next.filter((point) => !oldKeys.has(endpointKey(point)))
  const oldPoint = removed[0]
  const newPoint = added[0]
  if (
    previous.length !== next.length ||
    removed.length !== 1 ||
    added.length !== 1 ||
    !oldPoint ||
    !newPoint
  )
    return { previous, roads }
  const neighbours = (ring: readonly LngLat[], point: LngLat) => {
    const index = ring.findIndex((candidate) => endpointKey(candidate) === endpointKey(point))
    const before = ring[(index - 1 + ring.length) % ring.length]
    const after = ring[(index + 1) % ring.length]
    return before && after ? edgeKey(before, after) : null
  }
  if (neighbours(previous, oldPoint) !== neighbours(next, newPoint)) return { previous, roads }
  const replace = (point: LngLat) =>
    endpointKey(point) === endpointKey(oldPoint) ? newPoint : point
  const keys = new Map(
    ringEdges(previous).map((edge) => [edge.key, edgeKey(replace(edge.a), replace(edge.b))]),
  )
  return {
    previous: previous.map(replace),
    roads: roads.map((road) => ({ ...road, key: keys.get(road.key) ?? road.key })),
  }
}

export function rematchRoads(
  previous: readonly LngLat[],
  next: readonly LngLat[],
  roads: readonly RoadEdge[],
): RoadEdge[] {
  const adjusted = followDraggedVertex(previous, next, roads)
  previous = adjusted.previous
  const widths = new Map(adjusted.roads.map((road) => [road.key, road.widthM]))
  const nextEdges = ringEdges(next)
  const nextKeys = new Set(nextEdges.map((edge) => edge.key))
  const matched = new Map<EdgeKey, number>()
  for (const edge of ringEdges(previous)) {
    const widthM = widths.get(edge.key)
    if (widthM === undefined) continue
    if (nextKeys.has(edge.key)) matched.set(edge.key, widthM)
    else
      for (const part of replacementChain(edge, next, previous) ?? []) matched.set(part.key, widthM)
  }
  for (const edge of nextEdges) {
    if (matched.has(edge.key)) continue
    const chain = replacementChain(edge, previous, next)
    const widthM = chain?.[0] && widths.get(chain[0].key)
    if (widthM !== undefined && chain?.every((part) => widths.get(part.key) === widthM))
      matched.set(edge.key, widthM)
  }
  return nextEdges.flatMap((edge) => {
    const widthM = matched.get(edge.key)
    return widthM === undefined ? [] : [{ key: edge.key, widthM }]
  })
}
