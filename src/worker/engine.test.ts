import { describe, expect, it } from 'vitest'
import { fixtureInput } from '../geometry/test-plots'
import { polygonArea } from '../geometry/polygons'
import { run } from './engine'

describe('pure worker engine', () => {
  it.each([0, 1, 2, 3, 4])('reconciles every metric on reference plot %i', (i) => {
    const result = run({ id: i, plot: fixtureInput(i), buildingType: 'condo' })
    expect(result.id).toBe(i)
    if (result.kind !== 'ok') throw new Error(result.issues.join(','))
    for (const design of result.designs) {
      const m = design.metrics
      expect(design.floors.reduce((s, f) => s + polygonArea(f.area), 0)).toBeCloseTo(m.gfaM2, 2)
      expect(m.far * m.plotAreaM2).toBeCloseTo(m.gfaM2, 2)
      expect(m.openSpaceM2 + m.footprintM2).toBeCloseTo(m.plotAreaM2, 2)
      if (m.gfaM2) expect(m.osr * m.gfaM2).toBeCloseTo(m.openSpaceM2, 2)
    }
    expect(result.meshes.designs.length).toBe(result.designs.length)
    expect(result.envelope.every((f) => Number.isFinite(f.areaM2))).toBe(true)
  })
  it('returns typed invalid results without generating meshes', () => {
    expect(run({ id: 7, plot: { ring: [], roads: [] }, buildingType: 'condo' })).toMatchObject({
      id: 7,
      kind: 'invalid',
    })
  })
  it('runs plot A in less than 30 ms', () => {
    const request = { id: 1, plot: fixtureInput(0), buildingType: 'condo' as const }
    run(request)
    const start = performance.now()
    run(request)
    const elapsed = performance.now() - start
    console.info(`Plot A run(): ${elapsed.toFixed(2)} ms`)
    expect(elapsed).toBeLessThan(30)
  })
})

it.each([0, 1, 2, 3])('generated floors pass the envelope checks on reference plot %i', (i) => {
  const result = run({ id: i, plot: fixtureInput(i), buildingType: 'condo' })
  if (result.kind !== 'ok') throw new Error('Invalid reference plot')
  const envelopeRules = [
    'height-road',
    'bangkok-height',
    'high-rise-setback',
    'side-openings',
    'bangkok-side',
    'clear-space',
    'road-under-10',
    'road-10-20',
    'road-over-20',
    'bangkok-road',
  ]
  const failed = result.designs.flatMap((d) =>
    d.checks.filter((c) => envelopeRules.includes(c.id) && c.status === 'fail'),
  )
  expect(failed).toEqual([])
})
