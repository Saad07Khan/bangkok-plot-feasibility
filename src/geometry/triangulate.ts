import type { Polygon, Vec2 } from '../types/geometry'
import { cross } from './plot'

export type Triangle = readonly [Vec2, Vec2, Vec2]
const EPSILON = 1e-10
const equal = (a: Vec2, b: Vec2) => Math.abs(a.x - b.x) < EPSILON && Math.abs(a.y - b.y) < EPSILON
function inside(p: Vec2, a: Vec2, b: Vec2, c: Vec2): boolean {
  return cross(a, b, p) >= -EPSILON && cross(b, c, p) >= -EPSILON && cross(c, a, p) >= -EPSILON
}
function crossing(a: Vec2, b: Vec2, c: Vec2, d: Vec2): boolean {
  return cross(a, b, c) * cross(a, b, d) < -EPSILON && cross(c, d, a) * cross(c, d, b) < -EPSILON
}
function contains(p: Vec2, ring: readonly Vec2[]): boolean {
  let result = false
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]
    if (b && a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x)
      result = !result
  })
  return result
}
function bridgeHoles(polygon: Polygon): Vec2[] {
  let ring = [...polygon.outer]
  for (const hole of polygon.holes) {
    const h = hole.reduce<Vec2 | undefined>(
      (best, p) => (!best || p.x < best.x ? p : best),
      undefined,
    )
    if (!h) continue
    const hi = hole.indexOf(h)
    const candidates = ring
      .map((p, i) => ({ p, i, d: Math.hypot(p.x - h.x, p.y - h.y) }))
      .sort((a, b) => a.d - b.d)
    const candidate = candidates.find(({ p }) => {
      const midpoint = { x: (p.x + h.x) / 2, y: (p.y + h.y) / 2 }
      return (
        contains(midpoint, polygon.outer) &&
        !polygon.holes.some((r) => contains(midpoint, r)) &&
        [ring, ...polygon.holes].every((r) =>
          r.every((a, i) => {
            const b = r[(i + 1) % r.length]
            return (
              !b ||
              equal(a, h) ||
              equal(b, h) ||
              equal(a, p) ||
              equal(b, p) ||
              !crossing(h, p, a, b)
            )
          }),
        )
      )
    })
    if (!candidate) throw new Error('Could not triangulate a polygon hole')
    ring = [
      ...ring.slice(0, candidate.i + 1),
      ...hole.slice(hi),
      ...hole.slice(0, hi),
      h,
      candidate.p,
      ...ring.slice(candidate.i + 1),
    ]
  }
  return ring
}
export function triangulate(polygon: Polygon): Triangle[] {
  const ring = bridgeHoles(polygon)
  const result: Triangle[] = []
  while (ring.length > 3) {
    let found = false
    for (let i = 0; i < ring.length; i++) {
      const a = ring[(i + ring.length - 1) % ring.length],
        b = ring[i],
        c = ring[(i + 1) % ring.length]
      if (!a || !b || !c || cross(a, b, c) <= EPSILON) continue
      if (ring.some((p) => !equal(p, a) && !equal(p, b) && !equal(p, c) && inside(p, a, b, c)))
        continue
      result.push([a, b, c])
      ring.splice(i, 1)
      found = true
      break
    }
    if (!found) {
      const index = ring.findIndex((b, i) => {
        const a = ring[(i + ring.length - 1) % ring.length],
          c = ring[(i + 1) % ring.length]
        return a && c && Math.abs(cross(a, b, c)) <= EPSILON
      })
      if (index < 0) throw new Error('Could not triangulate the floor outline')
      ring.splice(index, 1)
    }
  }
  const [a, b, c] = ring
  if (a && b && c && cross(a, b, c) > EPSILON) result.push([a, b, c])
  return result
}
