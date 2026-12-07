import data from './zone-y10.json'
import type { AppliedRule, RuleSource, RuleStatus } from '../types/rules'
import type { BuildingClass } from '../types/results'

export type Rule = AppliedRule & {
  readonly shortValue: string
  readonly unit: string
  readonly numbers: Readonly<Record<string, number>>
}

const SOURCED: readonly RuleStatus[] = ['VERIFIED', 'CROSS-CHECKED']

export function parseSource(input: unknown, allowed = SOURCED): RuleSource {
  if (
    typeof input !== 'object' ||
    input === null ||
    !('doc' in input) ||
    !('clause' in input) ||
    !('url' in input) ||
    !('status' in input)
  )
    throw new Error('Missing rule source')
  const { doc, clause, url, status } = input
  if (
    typeof doc !== 'string' ||
    !doc ||
    typeof clause !== 'string' ||
    !clause ||
    typeof url !== 'string' ||
    !url.startsWith('https://')
  )
    throw new Error('Invalid rule source')
  const parsedStatus = allowed.find((value) => value === status)
  if (!parsedStatus) throw new Error('Invalid rule source')
  return { doc, clause, url, status: parsedStatus }
}

export function parseNumbers(numbers: object, id: string): Readonly<Record<string, number>> {
  const parsed: Record<string, number> = {}
  for (const [key, number] of Object.entries(numbers)) {
    if (typeof number !== 'number' || !Number.isFinite(number))
      throw new Error(`Invalid number in ${id}`)
    parsed[key] = number
  }
  return parsed
}

export function loadRules(input: unknown = data): readonly Rule[] {
  if (!Array.isArray(input)) throw new Error('Rules must be an array')
  const ids = new Set<string>()
  return input.map((entry: unknown) => {
    if (
      typeof entry !== 'object' ||
      entry === null ||
      !('id' in entry) ||
      !('label' in entry) ||
      !('value' in entry) ||
      !('shortValue' in entry) ||
      !('unit' in entry) ||
      !('numbers' in entry) ||
      !('source' in entry)
    )
      throw new Error('Incomplete rule')
    const { id, label, value, shortValue, unit, numbers } = entry
    if (
      typeof id !== 'string' ||
      !id ||
      ids.has(id) ||
      typeof label !== 'string' ||
      typeof value !== 'string' ||
      typeof shortValue !== 'string' ||
      !shortValue ||
      typeof unit !== 'string' ||
      typeof numbers !== 'object' ||
      numbers === null
    )
      throw new Error('Invalid rule')
    ids.add(id)
    return {
      id,
      label,
      value,
      shortValue,
      unit,
      numbers: parseNumbers(numbers, id),
      source: parseSource(entry.source),
    }
  })
}

export function ruleNumber(rules: readonly Rule[], id: string, key: string): number {
  const value = rules.find((rule) => rule.id === id)?.numbers[key]
  if (value === undefined) throw new Error(`Missing rule value: ${id}.${key}`)
  return value
}

// roadTiers is decided per design from its building type and size, see regimeFor in geometry/designs.ts.
export type RuleClass = Pick<BuildingClass, 'highRise' | 'extraLarge'> & {
  readonly roadTiers: boolean
}

const SPECIAL_IDS = [
  'road-access',
  'fire-road',
  'high-rise-setback',
  'national-far',
  'high-rise-open-space',
]
const TIER_IDS = ['road-under-10', 'road-10-20', 'road-over-20']

function roadTier(widthM: number, rules: readonly Rule[]): string {
  if (widthM < ruleNumber(rules, 'road-under-10', 'widthBelowM')) return 'road-under-10'
  if (widthM <= ruleNumber(rules, 'road-10-20', 'widthThroughM')) return 'road-10-20'
  return 'road-over-20'
}

export function pickRules(
  widthM: number,
  ruleClass: RuleClass,
  rules = loadRules(),
): readonly Rule[] {
  if (!Number.isFinite(widthM) || widthM <= 0)
    throw new Error('Road width must be positive and finite')
  const tier = roadTier(widthM, rules)
  const special = ruleClass.highRise || ruleClass.extraLarge
  return rules.filter(({ id }) => {
    if (id === 'side-solid' || (id === 'side-openings' && ruleClass.highRise)) return false
    if (SPECIAL_IDS.includes(id)) return special
    if (TIER_IDS.includes(id)) return ruleClass.roadTiers && id === tier
    if (id === 'bangkok-road') return ruleClass.roadTiers
    if (id === 'road-narrow') return widthM < ruleNumber(rules, 'road-narrow', 'widthBelowM')
    return true
  })
}
