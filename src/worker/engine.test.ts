import { describe, expect, it } from 'vitest'
import { fixtureInput } from '../geometry/test-plots'
import { polygonArea } from '../geometry/polygons'
import { run } from './engine'
import { classify } from '../geometry/designs'
import { policyFor } from './policy'
import { plotFixtures } from '../fixtures/plots'
import type { LngLat, Ring } from '../types/geometry'
import { unproject } from '../geometry/projection'
import { edgeKey } from '../geometry/plot'
import type { EngineRequest, EngineOk } from '../types/engine'

const fixtureType = (i: number) => plotFixtures[i]?.buildingType ?? 'condo'
const ORIGIN: LngLat = [100.56, 13.73]
function plotOn(ring: Ring, roads: readonly { edge: number; widthM: number }[]) {
  const points = ring.map((v) => unproject(v, ORIGIN))
  return {
    ring: points,
    roads: roads.map((road) => {
      const a = points[road.edge],
        b = points[(road.edge + 1) % points.length]
      if (!a || !b) throw new Error('Missing endpoint')
      return { key: edgeKey(a, b), widthM: road.widthM }
    }),
  }
}
const rect = (w: number, h: number): Ring => [
  { x: 0, y: 0 },
  { x: w, y: 0 },
  { x: w, y: h },
  { x: 0, y: h },
]
// Best of a few runs, so another process taking the CPU doesn't fail a budget.
const TIMED_RUNS = 3
function bestOfMs(work: () => void): number {
  const runsMs = Array.from({ length: TIMED_RUNS }, () => {
    const start = performance.now()
    work()
    return performance.now() - start
  })
  return Math.min(...runsMs)
}
function ok(request: EngineRequest): EngineOk {
  const result = run(request)
  if (result.kind !== 'ok') throw new Error(result.issues.join(','))
  return result
}

describe('pure worker engine', () => {
  it.each([0, 1, 2, 3, 4, 5])('reconciles every metric on reference plot %i', (i) => {
    const result = run({ id: i, plot: fixtureInput(i), buildingType: fixtureType(i) })
    expect(result.id).toBe(i)
    if (result.kind !== 'ok') throw new Error(result.issues.join(','))
    for (const design of result.designs) {
      const m = design.metrics
      expect(design.floors.reduce((s, f) => s + polygonArea(f.area), 0)).toBeCloseTo(m.gfaM2, 2)
      expect(m.far * m.plotAreaM2).toBeCloseTo(m.gfaM2, 2)
      expect(m.openSpaceM2 + m.footprintM2).toBeCloseTo(m.plotAreaM2, 2)
      if (m.gfaM2) expect(m.osr * m.gfaM2).toBeCloseTo(m.openSpaceM2, 2)
    }
    expect(result.designs.map((d) => [d.id, d.concept])).toEqual([
      ['low-rise', 'low-rise'],
      ['tower', 'tower'],
    ])
    expect(result.meshes.designs.length).toBe(result.designs.length)
    expect(result.meshes.outside).toHaveLength(result.designs.length)
    for (const design of result.designs) {
      expect(
        design.violations.every(
          (violation) => violation.outsideEnvelopeM2 === 0 && !violation.exceedsFar,
        ),
      ).toBe(true)
      expect(design.buildingClass).toEqual(classify(design.metrics, policyFor()))
      expect(design.fits).toBe(
        design.floors.length > 0 && design.checks.every((c) => c.status !== 'fail'),
      )
      if (!design.fits) expect(design.note).toBeTruthy()
    }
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
    const elapsed = bestOfMs(() => run(request))
    console.info(`Plot A run(): best of ${TIMED_RUNS} warm runs ${elapsed.toFixed(2)} ms`)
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

describe('concave plots that broke the old triangulation', () => {
  const plots = [
    {
      ring: [
        [100.5602565, 13.73],
        [100.5600749, 13.7300544],
        [100.5600792, 13.7302439],
        [100.5599714, 13.7300881],
        [100.5597925, 13.7301507],
        [100.5598484, 13.73],
        [100.5597925, 13.7298493],
        [100.5599687, 13.7299036],
        [100.5600792, 13.7297561],
        [100.5601074, 13.729922],
      ],
      roads: [
        { key: '100.5600749,13.7300544|100.5602565,13.7300000', widthM: 10 },
        { key: '100.5597925,13.7298493|100.5598484,13.7300000', widthM: 10 },
      ],
    },
    {
      ring: [
        [100.5605295, 13.73],
        [100.5601164, 13.730146],
        [100.5598822, 13.7305162],
        [100.5597983, 13.7300972],
        [100.5595229, 13.7297703],
        [100.5599559, 13.7298068],
        [100.5603301, 13.729586],
      ],
      roads: [
        { key: '100.5601164,13.7301460|100.5605295,13.7300000', widthM: 20 },
        { key: '100.5598822,13.7305162|100.5601164,13.7301460', widthM: 20 },
      ],
    },
  ] as const

  it.each(plots.map((plot, i) => [i, plot] as const))(
    'runs star plot %i and meshes every floor',
    (_, plot) => {
      const result = run({ id: 1, plot, buildingType: 'condo' })
      if (result.kind !== 'ok') throw new Error(result.issues.join(','))
      const triangleArea = (positions: Float32Array, indices: Uint32Array, z: number) => {
        let area = 0
        for (let i = 0; i < indices.length; i += 3) {
          const [a, b, c] = [indices[i]!, indices[i + 1]!, indices[i + 2]!].map((k) => k * 3)
          if (positions[a! + 2] !== z || positions[b! + 2] !== z || positions[c! + 2] !== z)
            continue
          area +=
            Math.abs(
              (positions[b!]! - positions[a!]!) * (positions[c! + 1]! - positions[a! + 1]!) -
                (positions[c!]! - positions[a!]!) * (positions[b! + 1]! - positions[a! + 1]!),
            ) / 2
        }
        return area
      }
      const ground = result.envelope[0]
      if (!ground) throw new Error('Expected a ground floor')
      const mesh = result.meshes.envelope
      expect(triangleArea(mesh.positions, mesh.indices, ground.baseM)).toBeCloseTo(ground.areaM2, 0)
    },
  )
})

describe('two concepts on every kind of plot', () => {
  it('gives plot A two fitting, distinct concepts', () => {
    const result = ok({ id: 1, plot: fixtureInput(0), buildingType: 'condo' })
    const [low, tower] = result.designs
    expect(low?.fits).toBe(true)
    expect(tower?.fits).toBe(true)
    expect(low?.metrics.floorCount).not.toBe(tower?.metrics.floorCount)
    expect(low?.note).toBeNull()
  })
  it('passes fixture F as a 2-storey house without a road tier', () => {
    const f = plotFixtures.findIndex((x) => x.id === 'F')
    const result = ok({ id: 1, plot: fixtureInput(f), buildingType: 'house' })
    const [house] = result.designs
    expect(house?.fits).toBe(true)
    expect(house?.metrics.floorCount).toBe(policyFor().tierStoreysOver)
    expect(
      house?.checks.some(
        (c) => !c.notApplicableReason && (c.id === 'road-10-20' || c.id === 'bangkok-road'),
      ),
    ).toBe(false)
    expect(result.designs[1]?.checks.some((c) => c.id === 'road-10-20')).toBe(true)
  })
  it('gives house and condo different rules and designs on the same plot', () => {
    const house = ok({ id: 1, plot: fixtureInput(0), buildingType: 'house' })
    const condo = ok({ id: 1, plot: fixtureInput(0), buildingType: 'condo' })
    expect(house.rules.map((r) => r.id)).not.toEqual(condo.rules.map((r) => r.id))
    expect(house.designs[0]?.metrics.gfaM2).not.toBeCloseTo(condo.designs[0]?.metrics.gfaM2 ?? 0, 0)
  })
  it('handles a waisted plot whose envelope splits in two', () => {
    const result = ok({ id: 1, plot: fixtureInput(3), buildingType: 'condo' })
    expect(result.designs[1]?.floors[0]?.area.length).toBe(2)
    expect(result.designs.every((d) => d.floors.length > 0)).toBe(true)
  })
  it('says why when neither concept fits a very thin plot', () => {
    const result = ok({
      id: 1,
      plot: plotOn(rect(4, 60), [{ edge: 0, widthM: 12 }]),
      buildingType: 'condo',
    })
    for (const design of result.designs) {
      expect(design.fits).toBe(false)
      expect(design.note).toMatch(/no floor fits/i)
    }
  })
  it('rejects a plot under 50 m² and explains each concept on the smallest allowed plot', () => {
    const tiny = run({
      id: 1,
      plot: plotOn(rect(6, 8), [{ edge: 0, widthM: 12 }]),
      buildingType: 'condo',
    })
    expect(tiny).toMatchObject({ kind: 'invalid', issues: ['too-small'] })
    const result = ok({
      id: 2,
      plot: plotOn(rect(5, 10), [{ edge: 0, widthM: 12 }]),
      buildingType: 'condo',
    })
    expect(result.designs).toHaveLength(2)
    for (const design of result.designs) if (!design.fits) expect(design.note).toBeTruthy()
  })
  it('names the failing check when a tower lacks frontage', () => {
    const flag: Ring = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 30, y: 20 },
      { x: 30, y: 60 },
      { x: -20, y: 60 },
      { x: -20, y: 20 },
    ]
    const result = ok({
      id: 1,
      plot: plotOn(flag, [{ edge: 0, widthM: 12 }]),
      buildingType: 'condo',
    })
    const tower = result.designs[1]
    expect(tower?.checks.find((c) => c.id === 'road-access')?.status).toBe('fail')
    expect(tower?.fits).toBe(false)
    expect(tower?.note).toMatch(/fails/i)
  })
  it('runs a district-sized plot within the budget', () => {
    const request = {
      id: 1,
      plot: plotOn(rect(600, 500), [{ edge: 0, widthM: 30 }]),
      buildingType: 'condo' as const,
    }
    const result = ok(request)
    const elapsed = bestOfMs(() => run(request))
    console.info(`District run(): best of ${TIMED_RUNS} warm runs ${elapsed.toFixed(0)} ms`)
    expect(result.designs.every((d) => d.floors.length > 0)).toBe(true)
    expect(elapsed).toBeLessThan(300)
  })
})

describe('road strips and not-evaluated rules', () => {
  it('returns a strip per road edge keyed like the input', () => {
    const input = fixtureInput(2)
    const result = ok({ id: 1, plot: input, buildingType: 'condo' })
    expect(result.roads.map((r) => r.key).sort()).toEqual(input.roads.map((r) => r.key).sort())
  })
  it('lists the unmodelled rules that apply, never as a pass', () => {
    const a = ok({ id: 1, plot: fixtureInput(0), buildingType: 'condo' })
    const ids = a.notEvaluated.map((n) => n.id)
    for (const id of [
      'parking',
      'eia',
      'aviation',
      'waterway-setback',
      'rooftop-evacuation',
      'far-bonus',
    ])
      expect(ids).toContain(id)
    expect(ids).not.toContain('corner-chamfer')
    const c = ok({ id: 1, plot: fixtureInput(2), buildingType: 'condo' })
    expect(c.notEvaluated.map((n) => n.id)).toContain('corner-chamfer')
    expect(c.designs[0]?.checks.find((x) => x.id === 'corner-height')?.status).toBe('warn')
  })
  it.each([0, -1, NaN])('keeps a road width of %s a plot issue, not a crash', (widthM) => {
    const result = run({
      id: 1,
      plot: plotOn(rect(40, 50), [{ edge: 0, widthM }]),
      buildingType: 'condo',
    })
    expect(result).toMatchObject({ kind: 'invalid' })
    if (result.kind === 'invalid') expect(result.issues).toContain('bad-road-width')
  })
})

it('keeps only failure explanations in concept card notes', () => {
  const result = ok({ id: 501, plot: fixtureInput(0), buildingType: 'house' })
  for (const design of result.designs) if (design.fits) expect(design.note).toBeNull()
})
