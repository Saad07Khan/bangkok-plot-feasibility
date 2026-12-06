import type { MultiPolygon, Ring } from '../types/geometry'
import type { Floor, MeshBuffers } from '../types/results'

const SAME_POINT_M = 1e-6

type Tier = { readonly area: MultiPolygon; readonly bottomM: number; readonly topM: number }

function sameRing(a: Ring, b: Ring): boolean {
  return (
    a.length === b.length &&
    a.every((p, i) => {
      const q = b[i]
      return !!q && Math.abs(p.x - q.x) < SAME_POINT_M && Math.abs(p.y - q.y) < SAME_POINT_M
    })
  )
}

function sameArea(a: MultiPolygon, b: MultiPolygon): boolean {
  return (
    a.length === b.length &&
    a.every((p, i) => {
      const q = b[i]
      return (
        !!q &&
        sameRing(p.outer, q.outer) &&
        p.holes.length === q.holes.length &&
        p.holes.every((hole, j) => sameRing(hole, q.holes[j] ?? []))
      )
    })
  )
}

// Consecutive floors with the same outline merge into one tier, so lines appear only where it changes.
function tiers(floors: readonly Floor[]): Tier[] {
  const result: Tier[] = []
  for (const floor of floors) {
    const topM = floor.baseM + floor.heightM
    const last = result.at(-1)
    if (last && Math.abs(last.topM - floor.baseM) < SAME_POINT_M && sameArea(last.area, floor.area))
      result[result.length - 1] = { ...last, topM }
    else result.push({ area: floor.area, bottomM: floor.baseM, topM })
  }
  return result
}

// The envelope as a light ghost: walls and outlines per tier, no stacked floor caps.
export function envelopeGhost(floors: readonly Floor[]): MeshBuffers {
  const positions: number[] = []
  const indices: number[] = []
  const edges: number[] = []
  for (const { area, bottomM, topM } of tiers(floors))
    for (const ring of area.flatMap((polygon) => [polygon.outer, ...polygon.holes]))
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length]
        if (!b) return
        const first = positions.length / 3
        positions.push(a.x, a.y, bottomM, b.x, b.y, bottomM, b.x, b.y, topM, a.x, a.y, topM)
        indices.push(first, first + 1, first + 2, first, first + 2, first + 3)
        edges.push(a.x, a.y, bottomM, b.x, b.y, bottomM)
        edges.push(a.x, a.y, topM, b.x, b.y, topM)
        edges.push(a.x, a.y, bottomM, a.x, a.y, topM)
      })
  return {
    positions: new Float32Array(positions),
    indices: new Uint32Array(indices),
    edges: new Float32Array(edges),
  }
}
