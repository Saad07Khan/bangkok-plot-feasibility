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
