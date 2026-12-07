import { expect, it } from 'vitest'
import { run } from './engine'
import { inputFor, fixtureInput } from '../geometry/test-plots'
import type { DesignOverrides } from '../types/engine'

function edited(values: DesignOverrides) {
  const result = run({
    id: 1,
    plot: fixtureInput(0),
    buildingType: 'condo',
    selectedDesignId: 'low-rise',
    overrides: values,
  })
  if (result.kind !== 'ok') throw new Error('Expected valid plot')
  const design = result.designs[0]
  if (!design) throw new Error('Missing design')
  return { result, design }
}

it('keeps attempted floors beyond FAR and height with margins, note and its own class', () => {
  const { design, result } = edited({ floorCount: 100, coverage: 1 })
  expect(design.metrics.floorCount).toBe(100)
  for (const id of ['far', 'height-road']) {
    expect(design.checks.find((c) => c.id === id)).toMatchObject({
      status: 'fail',
      margin: expect.any(String),
    })
  }
  expect(design.fits).toBe(false)
  expect(design.note).toMatch(/fails/i)
  expect(design.buildingClass.highRise).toBe(true)
  const baseline = run({ id: 1, plot: fixtureInput(0), buildingType: 'condo' })
  if (baseline.kind !== 'ok') throw new Error('Expected baseline')
  expect(result.designs[1]).toEqual(baseline.designs[1])
})
it('supports one floor and edited floor height', () => {
  const { design } = edited({ floorCount: 1, floorHeightM: 4 })
  expect(design.metrics.floorCount).toBe(1)
  expect(design.metrics.heightM).toBe(4)
})
it.each([{ coverage: 0 }, { footprintInsetM: 1000 }])(
  'explains empty overridden design %j',
  (values) => {
    const { design } = edited(values)
    expect(design.metrics.gfaM2).toBe(0)
    expect(design.fits).toBe(false)
    expect(design.note).toMatch(/no floor fits/i)
  },
)
it('does not change generated geometry for empty overrides', () => {
  const baseline = run({ id: 1, plot: fixtureInput(0), buildingType: 'condo' })
  expect(edited({}).result).toEqual(baseline)
})

it('reports floors lost to an inset instead of silently shortening the attempt', () => {
  const plot = inputFor([
    { x: 0, y: 0 },
    { x: 30, y: 0 },
    { x: 30, y: 40 },
    { x: 0, y: 40 },
  ])
  const result = run({
    id: 1,
    plot,
    buildingType: 'condo',
    selectedDesignId: 'low-rise',
    overrides: { floorCount: 6, coverage: 1, footprintInsetM: 12.5 },
  })
  if (result.kind !== 'ok') throw new Error('Expected plot')
  const design = result.designs[0]
  expect(design?.metrics.floorCount).toBeGreaterThan(0)
  expect(design?.metrics.floorCount).toBeLessThan(6)
  expect(design?.note).toMatch(/6 floors requested.*fit/i)
  expect(design?.fits).toBe(false)
  expect(design?.checks.find((c) => c.id === 'design-fit')?.status).toBe('fail')
})

it('shows failing open-space margins at full coverage', () => {
  const result = run({
    id: 1,
    plot: inputFor([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
    ]),
    buildingType: 'condo',
    selectedDesignId: 'low-rise',
    overrides: { floorCount: 1, coverage: 1 },
  })
  if (result.kind !== 'ok') throw new Error('Expected plot')
  const design = result.designs[0]
  expect(design?.checks.find((c) => c.id === 'bangkok-open-space')).toMatchObject({
    status: 'fail',
    margin: expect.stringMatching(/^-/),
  })
  expect(design?.fits).toBe(false)
  expect(design?.note).toMatch(/fails/i)
})

it('edits the tower without touching the low-rise and keeps omitted generated values', () => {
  const baseline = run({ id: 1, plot: fixtureInput(0), buildingType: 'condo' })
  const edited = run({
    id: 1,
    plot: fixtureInput(0),
    buildingType: 'condo',
    selectedDesignId: 'tower',
    overrides: { floorHeightM: 4 },
  })
  if (baseline.kind !== 'ok' || edited.kind !== 'ok') throw new Error('Expected plot')
  expect(edited.designs[0]).toEqual(baseline.designs[0])
  expect(edited.designs[1]?.metrics.floorCount).toBe(baseline.designs[1]?.metrics.floorCount)
  expect(edited.designs[1]?.generated).toEqual(baseline.designs[1]?.generated)
  expect(edited.designs[1]?.metrics.heightM).toBe(
    (baseline.designs[1]?.metrics.floorCount ?? 0) * 4,
  )
})

it('reports a road-height violation on the first requested floor', () => {
  const { design } = edited({ floorCount: 1, floorHeightM: 40, coverage: 1 })
  expect(design.metrics.floorCount).toBe(1)
  expect(design.metrics.heightM).toBe(40)
  expect(design.checks.find((c) => c.id === 'height-road')).toMatchObject({
    status: 'fail',
    margin: '-4.00 m',
  })
  expect(design.fits).toBe(false)
  expect(design.note).toMatch(/fails/i)
})

it('returns outside parts and area details without changing attempted metrics', () => {
  const { design, result } = edited({ floorCount: 1, floorHeightM: 40, coverage: 1 })
  expect(design.violations[0]?.outsideEnvelopeM2).toBeGreaterThan(0)
  expect(result.meshes.outside[0]?.indices.length).toBeGreaterThan(0)
  expect(result.meshes.heightPlane.indices.length).toBeGreaterThan(0)
  expect(design.checks.find((check) => check.id === 'height-road')).toMatchObject({
    detail: expect.stringMatching(/m² outside the envelope/),
    failureSummary: '4.00 m over',
    numericGap: '4.00 m over',
  })
  expect(design.metrics.heightM).toBe(40)
})
