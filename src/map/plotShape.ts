import { project } from '../geometry/projection'
import type { LngLat, Vec2 } from '../types/geometry'

// Scanlines tried when looking for a label point; the widest inside span wins.
const SCANLINES = 7

export function localRing(ring: readonly LngLat[], origin: LngLat): Vec2[] {
  return ring.map((point) => project(point, origin))
}

export function signedAreaM2(ring: readonly Vec2[]): number {
  let twice = 0
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]
    if (b) twice += a.x * b.y - b.x * a.y
  })
  return twice / 2
}

export function ringAreaM2(ring: readonly Vec2[]): number {
  return Math.abs(signedAreaM2(ring))
}

function crossings(ring: readonly Vec2[], y: number): number[] {
  const xs: number[] = []
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]
    if (b && a.y > y !== b.y > y) xs.push(a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x))
  })
  return xs.sort((p, q) => p - q)
}

// A point inside any simple ring, concave or waisted, unlike the centroid.
export function interiorPoint(ring: readonly Vec2[]): Vec2 {
  const ys = ring.map((p) => p.y)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)
  let best: Vec2 = ring[0] ?? { x: 0, y: 0 }
  let bestWidth = -1
  for (let line = 1; line <= SCANLINES; line++) {
    const y = minY + ((maxY - minY) * line) / (SCANLINES + 1)
    const xs = crossings(ring, y)
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const left = xs[i] ?? 0
      const right = xs[i + 1] ?? 0
      if (right - left > bestWidth) {
        bestWidth = right - left
        best = { x: (left + right) / 2, y }
      }
    }
  }
  return best
}
