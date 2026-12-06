import { describe, expect, it } from 'vitest'
import { plotFixtures } from '../fixtures/plots'
import { setbacks, roadSetback } from './setbacks'
import { polygonArea } from './polygons'
import { policyFor } from '../worker/policy'

const highRise = { highRise: true, large: true, extraLarge: false }
describe('per-edge setbacks', () => {
  for (const fixture of plotFixtures.filter((f) => f.id !== 'F')) {
    it(`matches the sourced ground envelope for ${fixture.id}`, () => {
      const edges = fixture.ring.map((a, i) => {
        const b = fixture.ring[(i + 1) % fixture.ring.length]
        if (!b) throw new Error('Missing endpoint')
        return {
          a,
          b,
          key: `${i}`,
          widthM: fixture.roads.find((r) => r.edge === i)?.widthM ?? null,
        }
      })
      const output = setbacks(fixture.ring, edges, highRise, 3, 0, policyFor())
      for (const expected of fixture.expected) {
        if (expected.id === 'ground-envelope-area')
          expect(Math.abs(polygonArea(output) - expected.value)).toBeLessThanOrEqual(
            expected.tolerance,
          )
        if (expected.id === 'envelope-pieces') expect(output.length).toBe(expected.value)
        if (expected.id === 'road-setback')
          expect(Math.abs(roadSetback(12, policyFor()) - expected.value)).toBeLessThanOrEqual(
            expected.tolerance,
          )
      }
    })
  }
  it('uses centreline distances and exact tier boundaries from the policy', () => {
    const p = policyFor()
    for (const width of [0.1, 5.999, 6, 9.999])
      expect(roadSetback(width, p)).toBe(Math.max(0, p.roadCentreM - width / 2))
    for (const width of [10, 20]) expect(roadSetback(width, p)).toBe(width * p.roadRatio)
    expect(roadSetback(20.001, p)).toBe(p.roadWideM)
  })
})
