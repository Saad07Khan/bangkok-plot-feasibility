import { describe, expect, it } from 'vitest'
import {
  buildConcept,
  siteFor,
  classify,
  fillFloors,
  MIN_PARTIAL_FLOOR_SHARE,
  regimeFor,
} from './designs'
import { metrics } from './metrics'
import { policyFor } from '../worker/policy'
import { plotFixtures } from '../fixtures/plots'
import { fixtureEdges } from './test-plots'
import { polygonArea } from './polygons'
import { footprintCapM2 } from './footprint'

const p = policyFor()
const empty = metrics(2000, [])
const rectangle = [
  {
    outer: [
      { x: 0, y: 0 },
      { x: 20, y: 0 },
      { x: 20, y: 10 },
      { x: 0, y: 10 },
    ],
    holes: [],
  },
]
const plate = (index: number) => ({
  index,
  baseM: index * 3,
  heightM: 3,
  area: rectangle,
  areaM2: 200,
})

describe('classification at each threshold', () => {
  it('high-rise at 23 m: equal is high-rise, just below is not', () => {
    expect(classify({ ...empty, heightM: p.highRiseM }, p).highRise).toBe(true)
    expect(classify({ ...empty, heightM: p.highRiseM + 0.01 }, p).highRise).toBe(true)
    expect(classify({ ...empty, heightM: p.highRiseM - 0.01 }, p).highRise).toBe(false)
  })
  it('extra-large at 10,000 m²: equal is extra-large, just below is not', () => {
    expect(classify({ ...empty, gfaM2: p.extraLargeM2 }, p).extraLarge).toBe(true)
    expect(classify({ ...empty, gfaM2: p.extraLargeM2 - 0.01 }, p).extraLarge).toBe(false)
  })
  it('large over 2,000 m², or 15 m and over 1,000 m²', () => {
    expect(classify({ ...empty, gfaM2: p.largeM2 }, p).large).toBe(false)
    expect(classify({ ...empty, gfaM2: p.largeM2 + 0.01 }, p).large).toBe(true)
    const tall = { ...empty, gfaM2: p.largeHeightM2 + 0.01 }
    expect(classify({ ...tall, heightM: p.largeHeightM }, p).large).toBe(true)
    expect(classify({ ...tall, heightM: p.largeHeightM - 0.01 }, p).large).toBe(false)
    expect(classify({ ...empty, gfaM2: p.largeHeightM2, heightM: p.largeHeightM }, p).large).toBe(
      false,
    )
  })
})

describe('rule regime per design', () => {
  it('always gives a condo the road tiers', () => {
    expect(regimeFor('condo', empty, p).roadTiers).toBe(true)
  })
  it('gives a house the road tiers over 2 storeys, over 8 m, or when large', () => {
    const low = { ...empty, floorCount: p.tierStoreysOver, heightM: p.tierHeightOverM }
    expect(regimeFor('house', low, p).roadTiers).toBe(false)
    expect(regimeFor('house', { ...low, floorCount: p.tierStoreysOver + 1 }, p).roadTiers).toBe(
      true,
    )
    expect(regimeFor('house', { ...low, heightM: p.tierHeightOverM + 0.01 }, p).roadTiers).toBe(
      true,
    )
    expect(regimeFor('house', { ...low, gfaM2: p.largeM2 + 0.01 }, p).roadTiers).toBe(true)
  })
})

describe('filling floors to a floor-area budget', () => {
  it('cuts a real partial last floor without exceeding its budget', () => {
    const result = fillFloors([plate(0)], 123.456)
    expect(result[0]?.areaM2).toBeCloseTo(123.456, 2)
    expect(result[0]?.areaM2).toBeLessThanOrEqual(123.456)
  })
  it('drops a sliver last floor instead of keeping a token plate', () => {
    const sliverM2 = 200 * MIN_PARTIAL_FLOOR_SHARE - 1
    expect(fillFloors([plate(0), plate(1)], 200 + sliverM2).map((f) => f.areaM2)).toEqual([200])
  })
})

describe('one concept inside the envelope', () => {
  const f = plotFixtures[0]
  if (!f) throw new Error('Missing fixture')
  const site = siteFor(f.ring, fixtureEdges(0), f.areaM2, p)
  const ordinary = { highRise: false, large: false, extraLarge: false, roadTiers: true }
  it('caps the footprint by open space and the floor area by FAR and OSR', () => {
    const built = buildConcept(site, ordinary, { maxFloors: 7, maxGfaM2: Infinity })
    const m = built.metrics
    expect(m.footprintM2).toBeLessThanOrEqual(footprintCapM2(f.areaM2, false, p))
    expect(m.footprintM2).toBeGreaterThan(footprintCapM2(f.areaM2, false, p) - 1)
    expect(m.openSpaceM2).toBeGreaterThanOrEqual(m.gfaM2 * p.gfaOpenRatio)
    expect(m.gfaM2).toBeLessThanOrEqual(f.areaM2 * p.far)
    expect(m.floorCount).toBe(7)
    expect(built.envelope.length).toBe(7)
    for (const floor of built.floors)
      expect(Math.abs(polygonArea(floor.area) - floor.areaM2)).toBeLessThan(0.01)
  })
  it('respects its own floor-area limit', () => {
    const built = buildConcept(site, ordinary, { maxFloors: 7, maxGfaM2: 3500 })
    expect(built.metrics.gfaM2).toBeLessThanOrEqual(3500)
    expect(built.metrics.gfaM2).toBeGreaterThan(3499)
  })
  it('returns no floors on a plot the setbacks consume', () => {
    const e = plotFixtures[4]
    if (!e) throw new Error('Missing fixture')
    const built = buildConcept(
      siteFor(e.ring, fixtureEdges(4), e.areaM2, p),
      { ...ordinary, highRise: true },
      { maxFloors: Infinity, maxGfaM2: Infinity },
    )
    expect(built.floors).toEqual([])
    expect(built.metrics.gfaM2).toBe(0)
  })
})
