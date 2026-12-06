import type { Floor, MeshBuffers } from '../types/results'
import type { Vec2 } from '../types/geometry'
import { triangulate } from './triangulate'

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
  for (const floor of floors)
    for (const polygon of floor.area) {
      const bottom = floor.baseM,
        top = bottom + floor.heightM
      for (const [a, b, c] of triangulate(polygon)) {
        indices.push(vertex(c, bottom), vertex(b, bottom), vertex(a, bottom))
        indices.push(vertex(a, top), vertex(b, top), vertex(c, top))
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
  return {
    positions: new Float32Array(positions),
    indices: new Uint32Array(indices),
    edges: new Float32Array(edges),
  }
}
