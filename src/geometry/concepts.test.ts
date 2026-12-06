import { describe, expect, it } from 'vitest'
import { plotFixtures } from '../fixtures/plots'
import type { BuildingType } from '../types/plot'
import type { Floor } from '../types/results'
import { policyFor } from '../worker/policy'
import { buildConcepts, combinedEnvelope } from './concepts'
import { regimeFor, siteFor } from './designs'
import { footprintCapM2 } from './footprint'
import { polygonArea } from './polygons'
import { fixtureEdges } from './test-plots'

const p = policyFor()
function conceptsFor(index: number, type: BuildingType = 'condo') {
  const f = plotFixtures[index]
  if (!f) throw new Error('Missing fixture')
  return buildConcepts(siteFor(f.ring, fixtureEdges(index), f.areaM2, p), type)
}

const rect = (w: number, h: number) => [
  { x: 0, y: 0 },
  { x: w, y: 0 },
  { x: w, y: h },
  { x: 0, y: h },
]
function conceptsOn(ring: ReturnType<typeof rect>, roadWidthM: number) {
  const edges = ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length]
    if (!b) throw new Error('Missing endpoint')
    return { a, b, key: `${i}`, widthM: i === 0 ? roadWidthM : null }
  })
  return buildConcepts(siteFor(ring, edges, polygonArea([{ outer: ring, holes: [] }]), p), 'condo')
}
const sameAreas = (a: readonly Floor[], b: readonly Floor[]) =>
  a.length === b.length && a.every((f, i) => Math.abs(f.areaM2 - (b[i]?.areaM2 ?? 0)) < 0.01)

describe('two concepts per plot', () => {
  it('gives plot A a wider low-rise block and a slimmer, taller tower', () => {
    const [low, tower] = conceptsFor(0)
    expect([low.id, tower.id]).toEqual(['low-rise', 'tower'])
    expect([low.concept, tower.concept]).toEqual(['low-rise', 'tower'])
    expect(low.metrics.heightM).toBeLessThan(p.highRiseM)
    expect(low.metrics.gfaM2).toBeLessThan(p.extraLargeM2)
    expect(low.buildingClass.highRise || low.buildingClass.extraLarge).toBe(false)
    expect(tower.buildingClass.highRise).toBe(true)
    expect(tower.metrics.heightM).toBeGreaterThan(low.metrics.heightM)
    expect(tower.metrics.footprintM2).toBeLessThan(low.metrics.footprintM2)
    expect(low.notes).toEqual([])
    expect(tower.notes).toEqual([])
  })
  it.each([0, 1, 2, 3])('keeps both concepts within FAR and every open-space basis on %i', (i) => {
    const f = plotFixtures[i]
    if (!f) throw new Error('Missing fixture')
    for (const c of conceptsFor(i)) {
      const m = c.metrics,
        special = c.ruleClass.highRise || c.ruleClass.extraLarge
      expect(m.gfaM2).toBeGreaterThan(0)
      expect(m.gfaM2).toBeLessThanOrEqual(f.areaM2 * p.far + 1e-6)
      expect(m.footprintM2).toBeLessThanOrEqual(footprintCapM2(f.areaM2, special, p) + 1e-6)
      expect(m.openSpaceM2).toBeGreaterThanOrEqual(m.gfaM2 * p.gfaOpenRatio - 1e-6)
      const largest = Math.max(...c.floors.map((floor) => floor.areaM2))
      expect(m.openSpaceM2).toBeGreaterThanOrEqual(largest * p.floorOpenRatio - 1e-6)
      expect(c.floors.reduce((s, floor) => s + polygonArea(floor.area), 0)).toBeCloseTo(m.gfaM2, 2)
      expect(c.ruleClass).toEqual(regimeFor('condo', m, p))
    }
  })
  it('says plainly when the high-rise setbacks consume the plot', () => {
    const [low, tower] = conceptsFor(4)
    expect(tower.floors).toEqual([])
    expect(tower.notes.join(' ')).toMatch(/no floor fits/i)
    expect(low.floors.length).toBeGreaterThan(0)
    expect(low.buildingClass.highRise).toBe(false)
  })
  it('says so when the tower class does not settle, and keeps the stricter setbacks', () => {
    const [, tower] = conceptsOn(rect(14, 14), 2)
    expect(tower.notes.join(' ')).toMatch(/doesn't settle/)
    expect(tower.floors.length).toBeGreaterThan(0)
    expect(tower.ruleClass).toEqual(regimeFor('condo', tower.metrics, p))
    const insetM = p.specialSetbackM
    for (const floor of tower.floors)
      for (const v of floor.area.flatMap((poly) => poly.outer)) {
        expect(v.x).toBeGreaterThanOrEqual(insetM - 0.01)
        expect(v.y).toBeGreaterThanOrEqual(insetM - 0.01)
      }
  })
  it('says so when both concepts come out the same', () => {
    const [low, tower] = conceptsOn(rect(8, 12), 2)
    expect(sameAreas(low.floors, tower.floors)).toBe(true)
    for (const c of [low, tower]) expect(c.notes.join(' ')).toMatch(/same floors/)
  })
})

describe('house concepts', () => {
  const f = plotFixtures.find((x) => x.id === 'F')
  const index = plotFixtures.findIndex((x) => x.id === 'F')
  if (!f) throw new Error('Missing fixture F')
  const expected = (id: string) => f.expected.find((e) => e.id === id)
  it('builds fixture F as a 2-storey house within the house rules', () => {
    const [low] = conceptsFor(index, 'house')
    const cap = expected('max-footprint-for-open-space')
    if (!cap) throw new Error('Missing expectation')
    expect(low.metrics.floorCount).toBeLessThanOrEqual(p.tierStoreysOver)
    expect(low.metrics.heightM).toBeLessThanOrEqual(p.tierHeightOverM)
    expect(low.buildingClass.large).toBe(false)
    expect(low.ruleClass.roadTiers).toBe(false)
    expect(low.metrics.footprintM2).toBeLessThanOrEqual(cap.value + cap.tolerance)
    expect(low.notes).toEqual([])
  })
  it('shows the tallest house crossing into the road tier and the wider side setback', () => {
    const [, tower] = conceptsFor(index, 'house')
    expect(tower.metrics.floorCount).toBeGreaterThan(p.tierStoreysOver)
    expect(tower.ruleClass.roadTiers).toBe(true)
    expect(tower.buildingClass.highRise).toBe(false)
    expect(tower.notes.join(' ')).toMatch(/road setback tier/i)
  })
  it('matches the fixture F ground envelope in the combined envelope', () => {
    const area = expected('ground-envelope-area')
    if (!area) throw new Error('Missing expectation')
    const ground = combinedEnvelope(conceptsFor(index, 'house'))[0]
    expect(Math.abs((ground?.areaM2 ?? 0) - area.value)).toBeLessThanOrEqual(area.tolerance)
  })
  it('gives a house and a condo different designs on the same plot', () => {
    const house = conceptsFor(0, 'house'),
      condo = conceptsFor(0, 'condo')
    expect(house[0].metrics.floorCount).not.toBe(condo[0].metrics.floorCount)
    expect(house[1].metrics.gfaM2).not.toBeCloseTo(condo[1].metrics.gfaM2, 0)
  })
})

describe('combined envelope', () => {
  it('holds every floor of both concepts', () => {
    const concepts = conceptsFor(0)
    const envelope = combinedEnvelope(concepts)
    for (const c of concepts)
      for (const floor of c.floors)
        expect(envelope[floor.index]?.areaM2 ?? 0).toBeGreaterThanOrEqual(floor.areaM2 - 0.01)
  })
})
