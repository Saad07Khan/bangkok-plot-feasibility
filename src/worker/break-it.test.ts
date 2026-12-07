import { describe, expect, it } from 'vitest'
import { run } from './engine'
import { plotFixtures } from '../fixtures/plots'
import { edgeKey } from '../geometry/plot'
import { inputFor, fixtureInput } from '../geometry/test-plots'
import { polygonArea } from '../geometry/polygons'
import type { Ring } from '../types/geometry'
import type { EngineResult } from '../types/engine'
import { classify } from '../geometry/designs'
import { metrics } from '../geometry/metrics'
import { policyFor } from './policy'
import { edgeSetback, roadSetback } from '../geometry/setbacks'

function reconciles(result: EngineResult) {
  if (result.kind === 'invalid') {
    expect(result.issues.length).toBeGreaterThan(0)
    expect(result.issues.every((issue) => typeof issue === 'string' && issue.length > 0)).toBe(true)
    return
  }
  for (const d of result.designs) {
    const m = d.metrics
    expect(Object.values(m).every(Number.isFinite)).toBe(true)
    expect(d.floors.reduce((sum, floor) => sum + polygonArea(floor.area), 0)).toBeCloseTo(
      m.gfaM2,
      2,
    )
    expect(d.floors.reduce((sum, floor) => sum + floor.areaM2, 0)).toBeCloseTo(m.gfaM2, 2)
    expect(m.far * m.plotAreaM2).toBeCloseTo(m.gfaM2, 2)
    expect(m.coverage * m.plotAreaM2).toBeCloseTo(m.footprintM2, 2)
    expect(m.footprintM2 + m.openSpaceM2).toBeCloseTo(m.plotAreaM2, 2)
    if (m.gfaM2) expect(m.osr * m.gfaM2).toBeCloseTo(m.openSpaceM2, 2)
    expect(d.buildingClass).toEqual(classify(m, policyFor()))
    if (!d.fits) expect(d.note).toBeTruthy()
    expect(d.checks.every((c) => c.source.clause && c.margin)).toBe(true)
  }
}

const shapes: Record<string, Ring> = {
  'irregular L': [
    { x: 0, y: 0 },
    { x: 65, y: 0 },
    { x: 60, y: 21 },
    { x: 27, y: 23 },
    { x: 22, y: 60 },
    { x: 0, y: 55 },
  ],
  'irregular U': [
    { x: 0, y: 0 },
    { x: 65, y: 0 },
    { x: 60, y: 60 },
    { x: 43, y: 55 },
    { x: 42, y: 20 },
    { x: 22, y: 21 },
    { x: 20, y: 58 },
    { x: 0, y: 60 },
  ],
  narrow: [
    { x: 0, y: 0 },
    { x: 3, y: 0 },
    { x: 3, y: 80 },
    { x: 0, y: 80 },
  ],
  collapsed: [
    { x: 0, y: 0 },
    { x: 7, y: 0 },
    { x: 7, y: 8 },
    { x: 0, y: 8 },
  ],
}
it.each(Object.entries(shapes))('runs and reconciles %s offsets', (_, ring) => {
  reconciles(run({ id: 1, plot: inputFor(ring), buildingType: 'condo' }))
})
it.each([0, -1, NaN])('rejects malformed road %s with a named issue', (width) => {
  expect(run({ id: 1, plot: inputFor(undefined, width), buildingType: 'house' })).toMatchObject({
    kind: 'invalid',
    issues: ['bad-road-width'],
  })
})
it('rejects no road and keeps unequal corner widths independent', () => {
  expect(
    run({ id: 1, plot: { ...fixtureInput(0), roads: [] }, buildingType: 'condo' }),
  ).toMatchObject({ kind: 'invalid', issues: ['no-road-edge'] })
  const result = run({ id: 1, plot: fixtureInput(2), buildingType: 'condo' })
  reconciles(result)
  if (result.kind !== 'ok') throw new Error('Expected corner plot')
  expect(result.roads.map((r) => r.widthM).sort()).toEqual([12, 20])
})

const p = policyFor()
describe('sourced threshold boundaries', () => {
  it.each([-0.001, 0, 0.001])(
    'checks classifications and side/clear setbacks at delta %s',
    (delta) => {
      const empty = metrics(10000, [])
      for (const area of [p.largeM2, p.extraLargeM2]) {
        const cls = classify({ ...empty, gfaM2: area + delta }, p)
        expect(cls.large).toBe(area + delta > p.largeM2)
        expect(cls.extraLarge).toBe(area + delta >= p.extraLargeM2)
      }
      expect(
        classify({ ...empty, heightM: p.largeHeightM + delta, gfaM2: p.largeHeightM2 + 1 }, p)
          .large,
      ).toBe(delta >= 0)
      expect(classify({ ...empty, heightM: p.highRiseM + delta }, p).highRise).toBe(delta >= 0)
      const ordinary = { highRise: false, large: false, extraLarge: false, roadTiers: false }
      const side = { a: { x: 0, y: 0 }, b: { x: 50, y: 0 }, key: 'side', widthM: null }
      expect(edgeSetback(side, ordinary, p.sideHeightM + delta, 0, p)).toBe(
        delta > 0 ? p.sideUpperM : p.sideLowM,
      )
      const road = { ...side, widthM: 30 }
      expect(edgeSetback(road, ordinary, p.clearHeightM + delta, 0, p)).toBe(
        delta > 0 ? p.clearUpperM : p.clearLowM,
      )
      for (const width of [p.roadUnderM, p.roadThroughM]) {
        const w = width + delta
        expect(roadSetback(w, p)).toBe(
          w < p.roadUnderM
            ? Math.max(0, p.roadCentreM - w / 2)
            : w <= p.roadThroughM
              ? w * p.roadRatio
              : p.roadWideM,
        )
      }
      const narrowWidth = p.narrowBelowM + delta
      expect(edgeSetback({ ...road, widthM: narrowWidth }, ordinary, 3, 0, p)).toBe(
        Math.max(p.clearLowM, delta < 0 ? p.narrowCentreM - narrowWidth / 2 : 0),
      )
    },
  )
  it.each(
    [p.sideHeightM, p.clearHeightM, p.highRiseM].flatMap((height) =>
      [-0.001, 0, 0.001].map((delta) => ({ height, delta })),
    ),
  )('engine checks edited height around $height m at delta $delta', ({ height, delta }) => {
    const result = run({
      id: 1,
      plot: fixtureInput(0),
      buildingType: 'condo',
      selectedDesignId: 'low-rise',
      overrides: { floorCount: 1, floorHeightM: height + delta },
    })
    reconciles(result)
    if (result.kind !== 'ok') throw new Error('Expected result')
    expect(result.designs[0]?.metrics.heightM).toBeCloseTo(height + delta, 6)
    expect(result.designs[0]?.buildingClass.highRise).toBe(height + delta >= p.highRiseM)
  })
})

it.each([0, 1, 2, 3])(
  '100 seeded plots in batch %i never throw and reconcile',
  (batch) => {
    let seed = 0x4a2026 + batch
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 4294967296
    }
    const waisted = plotFixtures.find((f) => f.id === 'D')
    if (!waisted) throw new Error('Missing waisted fixture')
    let valid = 0,
      invalid = 0,
      split = 0
    for (let step = 0; step < 100; step++) {
      const i = batch * 100 + step
      const family = i % 5
      const width = 20 + random() * 60,
        depth = 20 + random() * 60
      const count = 6 + Math.floor(random() * 4) * 2
      const angleOffset = random() * Math.PI
      let ring: Ring = Array.from({ length: count }, (_, j) => {
        const angle = (2 * Math.PI * j) / count + angleOffset
        const radius = family === 1 && j % 2 ? 0.35 : 1
        return { x: Math.cos(angle) * width * radius, y: Math.sin(angle) * depth * radius }
      })
      if (family === 2) {
        const thin = 0.1 + random() * 3
        ring = [
          { x: 0, y: 0 },
          { x: thin, y: 0 },
          { x: thin, y: depth },
          { x: 0, y: depth },
        ]
      }
      if (family === 3)
        ring = waisted.ring.map((p) => ({ x: (p.x * width) / 40, y: (p.y * depth) / 40 }))
      if (family === 4)
        ring = [
          { x: 0, y: 0 },
          { x: width, y: 0 },
          { x: width, y: depth },
          { x: 0, y: depth },
          { x: 0, y: 0 },
          { x: width / 4, y: depth / 4 },
          { x: width / 4, y: (depth * 3) / 4 },
          { x: (width * 3) / 4, y: (depth * 3) / 4 },
          { x: (width * 3) / 4, y: depth / 4 },
          { x: width / 4, y: depth / 4 },
        ]
      if (i % 7 === 0) ring = [...ring].reverse()
      const plot = inputFor(ring, 2 + random() * 28)
      const a = plot.ring[2],
        b = plot.ring[3]
      const roads =
        i % 3 === 0 && a && b
          ? [...plot.roads, { key: edgeKey(a, b), widthM: 2 + random() * 28 }]
          : plot.roads
      const result = run({
        id: i,
        plot: { ...plot, roads },
        buildingType: i % 2 ? 'house' : 'condo',
        ...(i % 5 === 0
          ? {
              selectedDesignId: 'tower',
              overrides: { floorCount: 1 + Math.floor(random() * 15), coverage: random() },
            }
          : {}),
      })
      reconciles(result)
      expect(result.id).toBe(i)
      if (result.kind === 'ok') {
        valid++
        if (result.envelope.some((f) => f.area.length > 1)) split++
      } else {
        invalid++
        if (family === 4) expect(result.issues).toContain('self-intersecting')
      }
    }
    expect(valid).toBeGreaterThan(0)
    expect(invalid).toBeGreaterThan(0)
    expect(split).toBeGreaterThan(0)
  },
  30000,
)

it('uses the longest disjoint frontage rather than their sum in the engine', () => {
  const ring: Ring = [
    { x: 0, y: 0 },
    { x: 8, y: 0 },
    { x: 40, y: 20 },
    { x: 40, y: 60 },
    { x: 8, y: 80 },
    { x: 0, y: 80 },
    { x: -20, y: 60 },
    { x: -20, y: 20 },
  ]
  const input = inputFor(ring)
  const a = input.ring[4],
    b = input.ring[5]
  if (!a || !b) throw new Error('Missing road')
  const result = run({
    id: 1,
    plot: { ...input, roads: [...input.roads, { key: edgeKey(a, b), widthM: 12 }] },
    buildingType: 'condo',
    selectedDesignId: 'tower',
    overrides: { floorCount: 8, coverage: 0.5 },
  })
  reconciles(result)
  if (result.kind !== 'ok') throw new Error('Expected plot')
  const design = result.designs[1]
  expect(design?.buildingClass.highRise).toBe(true)
  expect(design?.checks.find((c) => c.id === 'road-access')).toMatchObject({
    status: 'fail',
    actual: expect.stringMatching(/^8.00 m/),
    margin: expect.stringMatching(/-4.00/),
  })
  expect(design?.note).toMatch(/fails/i)
})

it('area overrides trigger large and extra-large classes below high-rise height', () => {
  const plot = inputFor([
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 100 },
    { x: 0, y: 100 },
  ])
  for (const [floorCount, coverage, large, extraLarge] of [
    [1, 0.1, false, false],
    [1, 0.3, true, false],
    [2, 1, true, true],
  ] as const) {
    const result = run({
      id: 1,
      plot,
      buildingType: 'condo',
      selectedDesignId: 'low-rise',
      overrides: { floorCount, coverage },
    })
    reconciles(result)
    if (result.kind !== 'ok') throw new Error('Expected plot')
    expect(result.designs[0]?.buildingClass).toEqual({ highRise: false, large, extraLarge })
  }
})
