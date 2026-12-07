import type { Check, CheckCategory, CheckStatus, Design } from '../types/results'
import { fixtureResult } from './fixtureResult'
import { countStatuses, designFits, formatCounts, groupChecks } from './checkGroups'

const base = fixtureResult.designs[0]
const sample = base?.checks[0]
if (!base || !sample) throw new Error('Missing fixture design')

const check = (id: string, category: CheckCategory, status: CheckStatus): Check => ({
  ...sample,
  id,
  category,
  status,
})

describe('countStatuses', () => {
  it('counts each status, zero when absent', () => {
    expect(countStatuses([])).toEqual({ pass: 0, fail: 0, warn: 0, info: 0 })
    expect(
      countStatuses([
        check('a', 'roads', 'pass'),
        check('b', 'roads', 'warn'),
        check('c', 'roads', 'warn'),
      ]),
    ).toEqual({ pass: 1, fail: 0, warn: 2, info: 0 })
  })
})

describe('formatCounts', () => {
  it('lists non-zero counts with warn read as to review', () => {
    expect(formatCounts({ pass: 3, fail: 1, warn: 2, info: 0 })).toEqual([
      '3 pass',
      '1 fail',
      '2 to review',
    ])
    expect(formatCounts({ pass: 0, fail: 0, warn: 2, info: 0 })).toEqual(['2 to review'])
    expect(formatCounts({ pass: 1, fail: 0, warn: 0, info: 0 })).toEqual(['1 pass'])
  })
})

describe('groupChecks', () => {
  it('orders categories, keeps check order and hides empty categories', () => {
    const groups = groupChecks([
      check('f', 'fire-access', 'pass'),
      check('z', 'zoning', 'pass'),
      check('h1', 'height', 'fail'),
      check('h2', 'height', 'pass'),
    ])
    expect(groups.map((g) => g.category)).toEqual(['zoning', 'height', 'fire-access'])
    expect(groups.map((g) => g.title)).toEqual(['Zoning', 'Height', 'Fire and access'])
    expect(groups[1]?.checks.map((c) => c.id)).toEqual(['h1', 'h2'])
    expect(groups[1]?.counts).toEqual({ pass: 1, fail: 1, warn: 0, info: 0 })
  })

  it('titles every category in the inspector order', () => {
    const order: readonly CheckCategory[] = [
      'zoning',
      'roads',
      'setbacks',
      'height',
      'far-open-space',
      'fire-access',
      'classification',
    ]
    const groups = groupChecks([...order].reverse().map((c) => check(c, c, 'pass')))
    expect(groups.map((g) => g.category)).toEqual(order)
    expect(groups.map((g) => g.title)).toEqual([
      'Zoning',
      'Roads',
      'Setbacks',
      'Height',
      'FAR and open space',
      'Fire and access',
      'Classification',
    ])
  })

  it('returns no groups for no checks', () => {
    expect(groupChecks([])).toEqual([])
  })
})

describe('designFits', () => {
  const withChecks = (fits: boolean, statuses: readonly CheckStatus[]): Design => ({
    ...base,
    fits,
    checks: statuses.map((s, i) => check(String(i), 'roads', s)),
  })

  it('fits only when the engine says so and no check fails', () => {
    expect(designFits(withChecks(true, ['pass', 'warn']))).toBe(true)
    expect(designFits(withChecks(false, ['pass']))).toBe(false)
    expect(designFits(withChecks(true, ['pass', 'fail']))).toBe(false)
  })
})

it('keeps unknown evidence out of calculated groups but retains classification information', () => {
  const groups = groupChecks([
    check('zone', 'zoning', 'warn'),
    check('fire-road', 'fire-access', 'warn'),
    check('high-rise', 'classification', 'info'),
  ])
  expect(groups.map((group) => group.category)).toEqual(['classification'])
})
