import { describe, expect, it } from 'vitest'
import data from './zone-y10.json'
import { loadRules, pickRules } from './rules'

describe('sourced condo rules', () => {
  it('loads every row with units and a complete source', () => {
    const rules = loadRules()
    expect(rules.length).toBe(27)
    for (const rule of rules) {
      expect(rule.unit).toBeTruthy()
      expect(rule.source.doc).toBeTruthy()
      expect(rule.source.clause).toBeTruthy()
      expect(rule.source.url).toMatch(/^https:/)
      expect(['VERIFIED', 'CROSS-CHECKED']).toContain(rule.source.status)
      expect(rule.value).toBeTruthy()
    }
    expect(rules).toEqual(data)
  })
  it('selects tiers at their exact boundaries and class-specific rows', () => {
    const ordinary = { highRise: false, large: false, extraLarge: false }
    for (const width of [5.999, 6, 9.999, 10, 20, 20.001]) {
      const picked = pickRules('condo', width, ordinary)
      const id = width < 10 ? 'road-under-10' : width <= 20 ? 'road-10-20' : 'road-over-20'
      expect(picked.map((rule) => rule.id)).toContain(id)
      expect(picked.map((rule) => rule.id)).not.toContain('high-rise-setback')
    }
    expect(pickRules('condo', 12, { ...ordinary, highRise: true }).map((r) => r.id)).toContain(
      'high-rise-setback',
    )
    expect(() => pickRules('house', 12, ordinary)).toThrow(/iteration 2/i)
    expect(() => pickRules('condo', NaN, ordinary)).toThrow(/road width/i)
  })
})

it('rejects missing sources, duplicate ids and non-finite rule values', () => {
  expect(() => loadRules([{ id: 'missing-source' }])).toThrow()
  const first = data[0]
  if (!first) throw new Error('Missing rule')
  expect(() => loadRules([first, first])).toThrow(/invalid rule/i)
  expect(() => loadRules([{ ...first, numbers: { ratio: NaN } }])).toThrow(/invalid number/i)
})

it('omits the under-23 m openings row for a high-rise design', () => {
  expect(
    pickRules('condo', 12, { highRise: true, large: true, extraLarge: false }).map((r) => r.id),
  ).not.toContain('side-openings')
})
