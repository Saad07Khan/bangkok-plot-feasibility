import { describe, expect, it } from 'vitest'
import { run } from '../worker/engine'
import { inputFor } from './test-plots'
import { checks } from './checks'
import type { CheckContext } from './check-values'
import { metrics } from './metrics'
import { roadCellsFor } from './roads'
import type { LocalEdge } from './plot'
import { policyFor } from '../worker/policy'
import { loadRules } from '../rules/rules'
import { loadNotices } from '../rules/not-evaluated'
import type { Ring } from '../types/geometry'
import type { Check } from '../types/results'
import { formatMetres } from '../types/format'

describe('sourced design checklist', () => {
  it('checks each applicable rule and warns for the three unprovable assumptions', () => {
    const result = run({ id: 1, plot: inputFor(), buildingType: 'condo' })
    if (result.kind !== 'ok') throw new Error('Invalid reference plot')
    const design = result.designs[1]
    if (!design) throw new Error('Missing design')
    for (const rule of result.rules)
      expect(result.designs.some((d) => d.checks.some((c) => c.id === rule.id))).toBe(true)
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

const p = policyFor()
const allRules = loadRules()
const rule = (id: string) => {
  const found = allRules.find((r) => r.id === id)
  if (!found) throw new Error(`Missing rule ${id}`)
  return found
}
const access = rule('road-access')
const areaThroughM2 = access.numbers.areaThroughM2 ?? NaN
const frontageM = access.numbers.frontageM ?? NaN
const corner = loadNotices().reviewChecks.find((n) => n.id === 'corner-height')
function edgesOf(ring: Ring, widths: readonly (number | null)[]): LocalEdge[] {
  return ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length]
    if (!b) throw new Error('Missing endpoint')
    return { a, b, key: `${i}`, widthM: widths[i] ?? null }
  })
}
const rect = (w: number, h: number): Ring => [
  { x: 0, y: 0 },
  { x: w, y: 0 },
  { x: w, y: h },
  { x: 0, y: h },
]
function context(edges: LocalEdge[], overrides: Partial<CheckContext> = {}): CheckContext {
  const m = metrics(2000, [])
  return {
    floors: [],
    metrics: m,
    buildingClass: { highRise: true, large: true, extraLarge: false },
    edges,
    roadCells: roadCellsFor(
      edges.map((e) => e.a),
      edges,
    ),
    policy: p,
    buildingType: 'condo',
    cornerReview: corner,
    ...overrides,
  }
}
const find = (list: readonly Check[], id: string) => {
  const check = list.find((c) => c.id === id)
  if (!check) throw new Error(`Missing check ${id}`)
  return check
}

describe('high-rise road access (MR33 ข้อ 2)', () => {
  it('explains entered width before qualifying frontage and identifies both shortfalls', () => {
    const width = find(checks([access], context(edgesOf(rect(40, 50), [4.5]))), 'road-access')
    expect(width.explanation).toMatch(/4.50 m.*10.00 m/)
    expect(width.failureSummary).toBe('4.50 m road; 10.00 m required')
    expect(width.visual).toEqual({
      kind: 'roads',
      roads: [{ key: '0', actual: 4.5, required: 10, reason: 'width' }],
    })
    const both = find(checks([access], context(edgesOf(rect(8, 20), [4.5]))), 'road-access')
    expect(both.explanation).toMatch(/8.00 m.*12.00 m/)
    const separated = find(
      checks([access], context(edgesOf(rect(8, 20), [12, null, 12]))),
      'road-access',
    )
    expect(separated.visual).toEqual({
      kind: 'roads',
      roads: [{ key: '2', actual: 8, required: 12, reason: 'frontage' }],
    })
  })
  it('passes 12 m of frontage and fails 11.99 m with the exact shortfall', () => {
    const pass = find(checks([access], context(edgesOf(rect(frontageM, 30), [12]))), 'road-access')
    expect(pass.status).toBe('pass')
    const fail = find(
      checks([access], context(edgesOf(rect(frontageM - 0.01, 30), [12]))),
      'road-access',
    )
    expect(fail.status).toBe('fail')
    expect(fail.suggestion).toMatch(/0\.01 m/)
    expect(fail.suggestion).not.toMatch(/widen/i)
  })
  it('does not sum disconnected road edges', () => {
    const ring: Ring = [
      { x: 0, y: 0 },
      { x: 8, y: 0 },
      { x: 8, y: 20 },
      { x: 0, y: 20 },
    ]
    const check = find(checks([access], context(edgesOf(ring, [12, null, 12]))), 'road-access')
    expect(check.status).toBe('fail')
    expect(check.actual).toMatch(/^8\.00 m/)
  })
  it('needs the wider road just above 30,000 m², not at it', () => {
    const edges = edgesOf(rect(40, 50), [12])
    const at = metrics(2000, [])
    const under = find(
      checks([access], context(edges, { metrics: { ...at, gfaM2: areaThroughM2 } })),
      'road-access',
    )
    expect(under.status).toBe('pass')
    const over = find(
      checks([access], context(edges, { metrics: { ...at, gfaM2: areaThroughM2 + 0.01 } })),
      'road-access',
    )
    expect(over.status).toBe('fail')
    expect(over.limit).toMatch(new RegExp(`${access.numbers.wideM?.toFixed(2)} m`))
    expect(over.suggestion).toMatch(/reduce floor area by 0\.01 m²/i)
    expect(over.suggestion).not.toMatch(/widen/i)
  })
})

describe('calculated suggestions on failing checks', () => {
  it('gives the FAR excess in m²', () => {
    const m = metrics(2000, [])
    const gfaM2 = 2000 * (rule('far').numbers.ratio ?? NaN) + 123.45
    const far = find(
      checks(
        [rule('far')],
        context(edgesOf(rect(40, 50), [12]), {
          metrics: { ...m, gfaM2, far: gfaM2 / 2000 },
        }),
      ),
      'far',
    )
    expect(far.status).toBe('fail')
    expect(far.suggestion).toBe('Reduce floor area by 123.45 m²')
  })
  it('gives the height excess over the road limit', () => {
    const area = [{ outer: rect(40, 50), holes: [] }]
    const floors = [{ index: 0, baseM: 0, heightM: 30, area, areaM2: 2000 }]
    const height = find(
      checks([rule('height-road')], context(edgesOf(rect(40, 50), [12]), { floors })),
      'height-road',
    )
    expect(height.status).toBe('fail')
    expect(height.suggestion).toBe('Lower the building by 6.00 m')
    expect(
      find(checks([rule('far')], context(edgesOf(rect(40, 50), [12]))), 'far').suggestion,
    ).toBe(undefined)
  })
})

describe('corner plots and categories', () => {
  it('warns that the wider-road exception may apply with two or more roads', () => {
    const two = checks([rule('height-road')], context(edgesOf(rect(30, 30), [12, null, null, 20])))
    const check = find(two, 'corner-height')
    expect(check.status).toBe('warn')
    expect(check.category).toBe('height')
    expect(check.source.clause).toMatch(/ข้อ 45/)
    const one = checks([rule('height-road')], context(edgesOf(rect(30, 30), [12])))
    expect(one.some((c) => c.id === 'corner-height')).toBe(false)
  })
  it('names the building type in the zone check', () => {
    const edges = edgesOf(rect(30, 30), [12])
    expect(find(checks([rule('zone')], context(edges)), 'zone').actual).toMatch(/^Condo/)
    expect(
      find(checks([rule('zone')], context(edges, { buildingType: 'house' })), 'zone').actual,
    ).toMatch(/^House/)
  })
  it('throws for a check without a category', () => {
    expect(() => checks([{ ...rule('far'), id: 'mystery' }], context([]))).toThrow(/category/i)
  })
})

it.each([-0.01, 0, 0.01])('checks road access below, at and above 30,000 m²: delta %s', (delta) => {
  const edges = edgesOf(rect(40, 50), [12])
  const check = find(
    checks(
      [access],
      context(edges, { metrics: { ...metrics(2000, []), gfaM2: areaThroughM2 + delta } }),
    ),
    'road-access',
  )
  expect(check.status).toBe(delta > 0 ? 'fail' : 'pass')
  const requiredWidthM = delta > 0 ? access.numbers.wideM : access.numbers.widthM
  if (requiredWidthM === undefined) throw new Error('Missing road access widths')
  expect(check.limit).toContain(formatMetres(requiredWidthM))
})

it('reports class applicability as information with yes and no answers', () => {
  const result = run({ id: 99, plot: inputFor(), buildingType: 'house' })
  if (result.kind !== 'ok') throw new Error('Invalid plot')
  for (const design of result.designs) {
    for (const check of design.checks.filter((check) => check.category === 'classification')) {
      expect(check.status).toBe('info')
      expect(['Yes', 'No']).toContain(check.margin)
      expect(check.limit).not.toMatch(/Height measured/)
    }
  }
})

it('retains excluded high-rise rules with reasons for an ordinary house', () => {
  const result = run({ id: 100, plot: inputFor(), buildingType: 'house' })
  if (result.kind !== 'ok') throw new Error('Invalid plot')
  const design = result.designs[0]
  const check = design?.checks.find((check) => check.id === 'high-rise-setback')
  expect(check).toHaveProperty('notApplicableReason', expect.stringMatching(/not high-rise/i))
  expect(check?.status).toBe('info')
})

it('groups check numbers and uses fixed unit decimals', () => {
  const m = metrics(2000, [])
  const check = find(
    checks([rule('high-rise')], context([], { metrics: { ...m, gfaM2: 1022.7, heightM: 6 } })),
    'high-rise',
  )
  expect(check.actual).toBe('1,022.70 m² · 6.00 m')
})
