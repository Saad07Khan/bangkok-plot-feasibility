import { describe, expect, it } from 'vitest'
import type { Ring } from '../types/geometry'
import { plotFixtures } from './plots'

function signedArea(ring: Ring): number {
  let sum = 0
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]
    if (b) sum += a.x * b.y - b.x * a.y
  })
  return sum / 2
}

describe('plot fixtures', () => {
  it('covers reference plots A to F', () => {
    expect(plotFixtures.map((f) => f.id)).toEqual(['A', 'B', 'C', 'D', 'E', 'F'])
  })

  it.each(plotFixtures)('$id has a CCW ring with no closing point', (f) => {
    expect(signedArea(f.ring)).toBeGreaterThan(0)
    expect(f.ring[0]).not.toEqual(f.ring[f.ring.length - 1])
  })

  it.each(plotFixtures)('$id states its plot area correctly', (f) => {
    expect(signedArea(f.ring)).toBeCloseTo(f.areaM2, 2)
  })

  it.each(plotFixtures)('$id names valid road edges with positive widths', (f) => {
    expect(f.roads.length).toBeGreaterThan(0)
    for (const road of f.roads) {
      expect(road.edge).toBeGreaterThanOrEqual(0)
      expect(road.edge).toBeLessThan(f.ring.length)
      expect(road.widthM).toBeGreaterThan(0)
    }
  })

  it.each(plotFixtures)('$id cites a clause for every expected value', (f) => {
    expect(f.expected.length).toBeGreaterThan(0)
    for (const e of f.expected) expect(e.clauses.length).toBeGreaterThan(0)
  })
})
