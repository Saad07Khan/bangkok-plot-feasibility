import { describe, expect, it } from 'vitest'
import { buildDesign, classify, fillFloors } from './designs'
import { metrics } from './metrics'
import { policyFor } from '../worker/policy'
import { plotFixtures } from '../fixtures/plots'
import { fixtureEdges } from './test-plots'
import { polygonArea } from './polygons'

describe('one FAR-limited design', () => {
  it('fills plot A to its reference FAR cap and settles its own class', () => {
    const f = plotFixtures[0]
    if (!f) throw new Error('Missing fixture')
    const result = buildDesign(f.ring, fixtureEdges(0), f.areaM2, policyFor())
    const cap = f.expected.find((e) => e.id === 'far-cap-gfa')
    if (!cap) throw new Error('Missing cap')
    expect(Math.abs(result.metrics.gfaM2 - cap.value)).toBeLessThanOrEqual(cap.tolerance)
    expect(result.buildingClass).toEqual(classify(result.metrics, policyFor()))
    expect(result.metrics.gfaM2).toBeLessThanOrEqual(f.areaM2 * policyFor().far)
    expect(
      result.floors.every((floor) => Math.abs(polygonArea(floor.area) - floor.areaM2) < 0.01),
    ).toBe(true)
  })
  it('classifies exact thresholds from the sourced policy', () => {
    const p = policyFor(),
      m = metrics(2000, [])
    expect(classify({ ...m, heightM: p.highRiseM }, p).highRise).toBe(true)
    expect(classify({ ...m, gfaM2: p.extraLargeM2 }, p).extraLarge).toBe(true)
    expect(classify({ ...m, gfaM2: p.largeM2 }, p).large).toBe(false)
    expect(
      classify({ ...m, gfaM2: p.largeHeightM2 + 0.01, heightM: p.largeHeightM }, p).large,
    ).toBe(true)
  })
  it('cuts a fractional last floor without exceeding its budget', () => {
    const area = [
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
    const result = fillFloors([{ index: 0, baseM: 0, heightM: 3, area, areaM2: 200 }], 123.456)
    expect(result[0]?.areaM2).toBeCloseTo(123.456, 2)
    expect(result[0]?.areaM2).toBeLessThanOrEqual(123.456)
  })
})

it('uses the fixed high-rise concept when classification cycles on a small plot', () => {
  const f = plotFixtures[4]
  if (!f) throw new Error('Missing fixture')
  const result = buildDesign(f.ring, fixtureEdges(4), f.areaM2, policyFor())
  expect(result.fixedClass).toBe(true)
  expect(result.envelope).toEqual([])
  expect(result.floors).toEqual([])
  expect(result.buildingClass).toEqual(classify(result.metrics, policyFor()))
})
