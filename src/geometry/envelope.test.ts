import { describe, expect, it } from 'vitest'
import { plotFixtures } from '../fixtures/plots'
import { buildEnvelope, heightLimitAt, FLOOR_HEIGHT_M } from './envelope'
import { policyFor } from '../worker/policy'
import { roadSetback } from './setbacks'
import { polygonArea } from './polygons'
import { fixtureEdges } from './test-plots'

const highRise = { highRise: true, large: true, extraLarge: false, roadTiers: true }
describe('floor envelopes', () => {
  it('matches all reference height samples from the nearest road', () => {
    plotFixtures.slice(0, 5).forEach((f, i) => {
      for (const expected of f.expected)
        if (expected.id === 'max-height-at' && expected.at)
          expect(
            Math.abs(heightLimitAt(expected.at, fixtureEdges(i), policyFor()) - expected.value),
          ).toBeLessThanOrEqual(expected.tolerance)
    })
  })
  it('cuts each floor at its top, with decreasing areas', () => {
    const fixture = plotFixtures[0]
    if (!fixture) throw new Error('Missing fixture')
    const floors = buildEnvelope(fixture.ring, fixtureEdges(0), highRise, policyFor())
    expect(floors.length).toBeGreaterThan(12)
    floors.forEach((floor, i) => {
      expect(floor.heightM).toBe(FLOOR_HEIGHT_M)
      expect(floor.baseM).toBe(i * FLOOR_HEIGHT_M)
      expect(floor.areaM2).toBeCloseTo(polygonArea(floor.area), 6)
      if (i > 0) expect(floor.areaM2).toBeLessThanOrEqual((floors[i - 1]?.areaM2 ?? 0) + 0.01)
    })
  })
  it('uses the wider nearest road rather than the narrower farther road', () => {
    const fixture = plotFixtures[2]
    if (!fixture) throw new Error('Missing fixture')
    const floors = buildEnvelope(fixture.ring, fixtureEdges(2), highRise, policyFor())
    const floor = floors.find((f) => f.baseM + f.heightM === 51)
    expect(floor).toBeDefined()
    expect(floor?.area.some((p) => p.outer.some((v) => v.x < 7 && v.y >= 20))).toBe(true)
  })
})

it('changes the floor plate at the third storey under BMA44 ข้อ 54', () => {
  const f = plotFixtures[0]
  if (!f) throw new Error('Missing fixture')
  const p = policyFor()
  const ordinary = { highRise: false, large: false, extraLarge: false, roadTiers: true }
  const floors = buildEnvelope(f.ring, fixtureEdges(0), ordinary, p)
  const frontM = Math.max(roadSetback(12, p), p.clearLowM)
  const plate = (sideM: number) => (40 - 2 * sideM) * (50 - frontM - sideM)
  expect(floors[0]?.areaM2).toBeCloseTo(plate(p.sideLowM), 2)
  expect(floors[p.sideStoreys - 1]?.areaM2).toBeCloseTo(plate(p.sideLowM), 2)
  expect(floors[p.sideStoreys]?.areaM2).toBeCloseTo(plate(p.sideUpperM), 2)
  expect((p.sideStoreys + 1) * FLOOR_HEIGHT_M).toBeLessThanOrEqual(p.sideHeightM)
})
