import { describe, expect, it } from 'vitest'
import { run } from '../worker/engine'
import { inputFor } from './test-plots'

describe('sourced design checklist', () => {
  it('checks each applicable rule and warns for the three unprovable assumptions', () => {
    const result = run({ id: 1, plot: inputFor(), buildingType: 'condo' })
    if (result.kind !== 'ok') throw new Error('Invalid reference plot')
    const design = result.designs[0]
    if (!design) throw new Error('Missing design')
    for (const rule of result.rules) expect(design.checks.some((c) => c.id === rule.id)).toBe(true)
    for (const check of design.checks) {
      expect(check.source.clause).toBeTruthy()
      expect(check.source.url).toMatch(/^https:/)
      expect(check.actual).toBeTruthy()
      expect(check.limit).toBeTruthy()
      expect(check.margin).toBeTruthy()
    }
    for (const id of ['road-continuation', 'fire-road', 'permeable'])
      expect(design.checks.find((c) => c.id === id)?.status).toBe('warn')
    expect(design.checks.find((c) => c.id === 'road-access')?.status).toBe('pass')
  })
})

it('names the governing open-space base and checks the minimum land requirement', () => {
  const result = run({ id: 2, plot: inputFor(), buildingType: 'condo' })
  if (result.kind !== 'ok') throw new Error('Invalid reference plot')
  const check = result.designs[0]?.checks.find((c) => c.id === 'open-space-governing')
  expect(check?.label).toMatch(/governs/)
  expect(check?.status).toBe('pass')
})
