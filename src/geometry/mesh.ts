import type { Floor, MeshBuffers } from '../types/results'
import type { Ring, Vec2 } from '../types/geometry'
import { triangulate } from './triangulate'

const SAME_POINT_M = 0.001

const sameRing = (a: Ring, b: Ring) =>
  a.length === b.length &&
  a.every((p, i) => {
    const q = b[i]
    return !!q && Math.abs(p.x - q.x) < SAME_POINT_M && Math.abs(p.y - q.y) < SAME_POINT_M
  })

// A cap between two floors is hidden inside the solid when the upper one sits on the lower with the same outline.
function stacked(lower: Floor | undefined, upper: Floor | undefined): boolean {
  if (!lower || !upper) return false
  if (Math.abs(lower.baseM + lower.heightM - upper.baseM) > SAME_POINT_M) return false
  if (lower.area.length !== upper.area.length) return false
  return lower.area.every((polygon, i) => {
    const other = upper.area[i]
    return (
      !!other &&
      sameRing(polygon.outer, other.outer) &&
      polygon.holes.length === other.holes.length &&
      polygon.holes.every((hole, h) => {
        const otherHole = other.holes[h]
        return !!otherHole && sameRing(hole, otherHole)
      })
    )
  })
}

export function meshBuffers(floors: readonly Floor[]): MeshBuffers {
  const positions: number[] = [],
    indices: number[] = [],
    edges: number[] = []
  const vertex = (p: Vec2, z: number) => {
    const i = positions.length / 3
    positions.push(p.x, p.y, z)
    return i
  }
  const line = (a: Vec2, za: number, b: Vec2, zb: number) => edges.push(a.x, a.y, za, b.x, b.y, zb)
  floors.forEach((floor, f) => {
    const capBelow = !stacked(floors[f - 1], floor),
      capAbove = !stacked(floor, floors[f + 1])
    for (const polygon of floor.area) {
      const bottom = floor.baseM,
        top = bottom + floor.heightM
      for (const [a, b, c] of triangulate(polygon)) {
        if (capBelow) indices.push(vertex(c, bottom), vertex(b, bottom), vertex(a, bottom))
        if (capAbove) indices.push(vertex(a, top), vertex(b, top), vertex(c, top))
      }
      for (const ring of [polygon.outer, ...polygon.holes])
        ring.forEach((a, i) => {
          const b = ring[(i + 1) % ring.length]
          if (!b) return
          const a0 = vertex(a, bottom),
            b0 = vertex(b, bottom),
            b1 = vertex(b, top),
            a1 = vertex(a, top)
          indices.push(a0, b0, b1, a0, b1, a1)
          line(a, bottom, b, bottom)
          line(a, top, b, top)
          line(a, bottom, a, top)
        })
    }
  })
  return {
    positions: new Float32Array(positions),
    indices: new Uint32Array(indices),
    edges: new Float32Array(edges),
  }
}
