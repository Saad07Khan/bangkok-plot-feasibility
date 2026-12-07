import type { Vec2 } from '../types/geometry'

function distanceSquared(point: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x,
    dy = b.y - a.y
  const length = dx * dx + dy * dy
  const t = length
    ? Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / length))
    : 0
  return (point.x - a.x - t * dx) ** 2 + (point.y - a.y - t * dy) ** 2
}

export function simplifyRing<T extends Vec2>(ring: readonly T[], toleranceM: number): T[] {
  const first = ring[0]
  if (!first) return []
  const points = [...ring, first]
  const keep = new Set([0, points.length - 1])
  const pending = [[0, points.length - 1]]
  while (pending.length) {
    const interval = pending.pop()
    if (!interval) break
    const [start, end] = interval
    if (start === undefined || end === undefined) continue
    const a = points[start],
      b = points[end]
    if (!a || !b) continue
    let farthest = -1,
      maximum = toleranceM ** 2
    for (let i = start + 1; i < end; i++) {
      const point = points[i]
      if (!point) continue
      const distance = distanceSquared(point, a, b)
      if (distance > maximum) {
        farthest = i
        maximum = distance
      }
    }
    if (farthest >= 0) {
      keep.add(farthest)
      pending.push([start, farthest], [farthest, end])
    }
  }
  return ring.filter((_, index) => keep.has(index))
}
