import { differenceD, FillRule } from 'clipper2-ts'
import type { GroundSetbacks } from '../types/engine'
import type { MultiPolygon, Ring, Vec2 } from '../types/geometry'
import type { LocalEdge } from './plot'
import { paths, polygons, PRECISION } from './polygons'

function closestPoint(point: Vec2, a: Vec2, b: Vec2): Vec2 {
  const dx = b.x - a.x,
    dy = b.y - a.y
  const length = dx * dx + dy * dy
  const t = length
    ? Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / length))
    : 0
  return { x: a.x + t * dx, y: a.y + t * dy }
}

export function groundSetbacks(
  ring: Ring,
  edges: readonly LocalEdge[],
  ground: MultiPolygon,
): GroundSetbacks {
  const band = polygons(differenceD([[...ring]], paths(ground), FillRule.NonZero, PRECISION))
  const segments = ground
    .flatMap((polygon) => [polygon.outer, ...polygon.holes])
    .flatMap((ring) =>
      ring.flatMap((a, index) => {
        const b = ring[(index + 1) % ring.length]
        return b ? [{ a, b }] : []
      }),
    )
  const labels = edges.flatMap((edge) => {
    const middle = {
      x: edge.a.x + (edge.b.x - edge.a.x) / 4,
      y: edge.a.y + (edge.b.y - edge.a.y) / 4,
    }
    let nearest: Vec2 | undefined,
      distanceM = Infinity
    for (const { a, b } of segments) {
      const point = closestPoint(middle, a, b)
      const distance = Math.hypot(point.x - middle.x, point.y - middle.y)
      if (distance < distanceM) {
        nearest = point
        distanceM = distance
      }
    }
    return nearest
      ? [
          {
            key: edge.key,
            edgeAt: middle,
            insetAt: nearest,
            edgeStart: edge.a,
            edgeEnd: edge.b,
            distanceM,
            at: { x: (middle.x + nearest.x) / 2, y: (middle.y + nearest.y) / 2 },
          },
        ]
      : []
  })
  return { band, labels }
}
