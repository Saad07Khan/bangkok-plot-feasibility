import { edgeKey, endpointKey } from '../geometry/plot'
import type { LngLat, Vec2 } from '../types/geometry'
import type { EdgeKey } from '../types/plot'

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

// Midpoint clicks belong to road picking; the same visible handle remains available for dragging.
export function onMidpoint(map: Projector, ring: readonly LngLat[], click: Vec2): boolean {
  let midpointDistance = Infinity
  let cornerDistance = Infinity
  for (const edge of ringEdges(ring)) {
    const a = map.project(edge.a)
    const b = map.project(edge.b)
    midpointDistance = Math.min(
      midpointDistance,
      Math.hypot(click.x - (a.x + b.x) / 2, click.y - (a.y + b.y) / 2),
    )
    cornerDistance = Math.min(cornerDistance, Math.hypot(click.x - a.x, click.y - a.y))
  }
  return midpointDistance < EDGE_PICK_RADIUS_PX && midpointDistance <= cornerDistance
}

export { rematchRoads } from '../geometry/road-rematching'
