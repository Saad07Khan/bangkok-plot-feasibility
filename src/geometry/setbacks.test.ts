import { describe, expect, it } from 'vitest'
import { plotFixtures } from '../fixtures/plots'
import { edgeSetback, setbacks, roadSetback } from './setbacks'
import { polygonArea } from './polygons'
import { policyFor } from '../worker/policy'

const highRise = { highRise: true, large: true, extraLarge: false, roadTiers: true }
const house = { highRise: false, large: false, extraLarge: false, roadTiers: false }
const side = { a: { x: 40, y: 0 }, b: { x: 40, y: 50 }, key: 'side', widthM: null }
const road = (widthM: number) => ({ a: { x: 0, y: 0 }, b: { x: 40, y: 0 }, key: 'road', widthM })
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

describe('house setbacks', () => {
  it('matches fixture F: no road tier, 1 m clear space at the road, 2 m to neighbours', () => {
    const f = plotFixtures.find((x) => x.id === 'F')
    if (!f) throw new Error('Missing fixture F')
    const edges = f.ring.map((a, i) => {
      const b = f.ring[(i + 1) % f.ring.length]
      if (!b) throw new Error('Missing endpoint')
      return { a, b, key: `${i}`, widthM: f.roads.find((r) => r.edge === i)?.widthM ?? null }
    })
    const ground = setbacks(f.ring, edges, house, 3, 0, policyFor())
    const area = f.expected.find((e) => e.id === 'ground-envelope-area')
    const roadM = f.expected.find((e) => e.id === 'road-setback')
    if (!area || !roadM) throw new Error('Missing expectations')
    expect(Math.abs(polygonArea(ground) - area.value)).toBeLessThanOrEqual(area.tolerance)
    expect(edgeSetback(road(12), house, 3, 0, policyFor())).toBeCloseTo(roadM.value, 6)
  })
  it('applies the narrow-road rule to a house below its width and not at it', () => {
    const p = policyFor()
    expect(edgeSetback(road(p.narrowBelowM - 0.001), house, 3, 0, p)).toBeCloseTo(
      Math.max(p.clearLowM, p.narrowCentreM - (p.narrowBelowM - 0.001) / 2),
      6,
    )
    expect(edgeSetback(road(p.narrowBelowM), house, 3, 0, p)).toBe(p.clearLowM)
    expect(edgeSetback(road(12), { ...house, roadTiers: true }, 3, 0, p)).toBe(
      Math.max(p.clearLowM, roadSetback(12, p)),
    )
  })
})

describe('side setbacks by storey and height (BMA44 ข้อ 54)', () => {
  const ordinary = { ...house, roadTiers: true }
  it('steps from 2 m to 3 m at the third storey even below 9 m', () => {
    const p = policyFor()
    expect(edgeSetback(side, ordinary, 3, 0, p)).toBe(p.sideLowM)
    expect(edgeSetback(side, ordinary, 6, p.sideStoreys - 1, p)).toBe(p.sideLowM)
    expect(edgeSetback(side, ordinary, 9, p.sideStoreys, p)).toBe(p.sideUpperM)
  })
  it('steps at the 9 m height boundary: equal stays low, just above goes up', () => {
    const p = policyFor()
    expect(edgeSetback(side, ordinary, p.sideHeightM, 0, p)).toBe(p.sideLowM)
    expect(edgeSetback(side, ordinary, p.sideHeightM - 0.01, 0, p)).toBe(p.sideLowM)
    expect(edgeSetback(side, ordinary, p.sideHeightM + 0.01, 0, p)).toBe(p.sideUpperM)
  })
  it('steps the clear space at the 15 m boundary (BMA44 ข้อ 55)', () => {
    const p = policyFor()
    const front = road(p.roadUnderM)
    const tierM = roadSetback(p.roadUnderM, p)
    expect(tierM).toBeLessThan(p.clearUpperM)
    expect(edgeSetback(front, ordinary, p.clearHeightM - 0.01, 9, p)).toBe(
      Math.max(p.clearLowM, tierM),
    )
    expect(edgeSetback(front, ordinary, p.clearHeightM, 9, p)).toBe(Math.max(p.clearLowM, tierM))
    expect(edgeSetback(front, ordinary, p.clearHeightM + 0.01, 9, p)).toBe(p.clearUpperM)
  })
})
