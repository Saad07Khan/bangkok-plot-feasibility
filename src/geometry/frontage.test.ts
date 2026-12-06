import { describe, expect, it } from 'vitest'
import type { Ring } from '../types/geometry'
import { frontageChainM } from './frontage'
import type { LocalEdge } from './plot'

function edges(ring: Ring, widths: readonly (number | null)[]): LocalEdge[] {
  return ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length]
    if (!b) throw new Error('Missing endpoint')
    return { a, b, key: `${i}`, widthM: widths[i] ?? null }
  })
}
const rect = (w: number, h: number): Ring => [
  { x: 0, y: 0 },
  { x: w, y: 0 },
  { x: w, y: h },
  { x: 0, y: h },
]
// Six edges: 6 m, 6 m along the south, then the rest of the outline.
const split: Ring = [
  { x: 0, y: 0 },
  { x: 6, y: 0 },
  { x: 12, y: 0 },
  { x: 12, y: 20 },
  { x: 6, y: 20 },
  { x: 0, y: 20 },
]

describe('continuous qualifying frontage', () => {
  it('measures a single road edge exactly, 11.99 m and 12 m', () => {
    expect(frontageChainM(edges(rect(11.99, 30), [12]), 10)).toBeCloseTo(11.99, 9)
    expect(frontageChainM(edges(rect(12, 30), [12]), 10)).toBeCloseTo(12, 9)
  })
  it('joins adjacent qualifying edges that share a vertex', () => {
    expect(frontageChainM(edges(split, [12, 12]), 10)).toBeCloseTo(12, 9)
  })
  it('does not sum disconnected road edges', () => {
    expect(frontageChainM(edges(split, [12, null, null, null, 12]), 10)).toBeCloseTo(6, 9)
  })
  it('breaks the chain at a road narrower than required', () => {
    expect(frontageChainM(edges(split, [12, 9.99]), 10)).toBeCloseTo(6, 9)
    expect(frontageChainM(edges(split, [12, 10]), 10)).toBeCloseTo(12, 9)
  })
  it('joins across the ring closure and counts a fully fronted plot once', () => {
    expect(frontageChainM(edges(split, [12, null, null, null, null, 12]), 10)).toBeCloseTo(26, 9)
    expect(frontageChainM(edges(rect(10, 10), [12, 12, 12, 12]), 10)).toBeCloseTo(40, 9)
  })
  it('is zero without a qualifying road', () => {
    expect(frontageChainM(edges(rect(40, 50), [8]), 10)).toBe(0)
    expect(frontageChainM(edges(rect(40, 50), []), 10)).toBe(0)
  })
})
