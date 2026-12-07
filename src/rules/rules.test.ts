import { describe, expect, it } from 'vitest'
import data from './zone-y10.json'
import { loadRules, pickRules, ruleNumber } from './rules'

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
      expect('shortValue' in rule && rule.shortValue).toBeTruthy()
    }
    expect(rules).toEqual(data)
  })
  it('selects tiers at their exact boundaries and class-specific rows', () => {
    const ordinary = { highRise: false, large: false, extraLarge: false, roadTiers: true }
    for (const width of [5.999, 6, 9.999, 10, 19.999, 20, 20.001]) {
      const picked = pickRules(width, ordinary)
      const id = width < 10 ? 'road-under-10' : width <= 20 ? 'road-10-20' : 'road-over-20'
      expect(picked.map((rule) => rule.id)).toContain(id)
      expect(picked.map((rule) => rule.id)).not.toContain('high-rise-setback')
    }
    expect(pickRules(12, { ...ordinary, highRise: true }).map((r) => r.id)).toContain(
      'high-rise-setback',
    )
    expect(() => pickRules(NaN, ordinary)).toThrow(/road width/i)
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
    pickRules(12, { highRise: true, extraLarge: false, roadTiers: true }).map((r) => r.id),
  ).not.toContain('side-openings')
})

describe('house rules', () => {
  const house = { highRise: false, large: false, extraLarge: false, roadTiers: false }
  const tiers = ['road-under-10', 'road-10-20', 'road-over-20', 'bangkok-road']
  it('drops the road tiers for a house of up to 2 storeys and 8 m, keeping the house rows', () => {
    const picked = pickRules(12, house).map((r) => r.id)
    for (const id of tiers) expect(picked).not.toContain(id)
    for (const id of [
      'far',
      'osr',
      'permeable',
      'open-space-floor',
      'bangkok-open-space',
      'height-road',
      'bangkok-height',
      'side-openings',
      'bangkok-side',
      'clear-space',
    ])
      expect(picked).toContain(id)
    for (const id of ['road-access', 'fire-road', 'high-rise-setback', 'high-rise-open-space'])
      expect(picked).not.toContain(id)
  })
  it('applies the narrow-road rule below its width, exactly at the boundary too', () => {
    const narrowM = ruleNumber(loadRules(), 'road-narrow', 'widthBelowM')
    expect(pickRules(narrowM - 0.001, house).map((r) => r.id)).toContain('road-narrow')
    expect(pickRules(narrowM, house).map((r) => r.id)).not.toContain('road-narrow')
  })
  it('takes the road tier once the house crosses into it', () => {
    const picked = pickRules(12, { ...house, roadTiers: true }).map((r) => r.id)
    expect(picked).toContain('road-10-20')
    expect(picked).toContain('bangkok-road')
  })
})
