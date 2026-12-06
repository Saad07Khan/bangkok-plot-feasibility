import data from './zone-y10.json'
import type { AppliedRule, RuleSource } from '../types/rules'
import type { BuildingClass } from '../types/results'
import type { BuildingType } from '../types/plot'

export type Rule = AppliedRule & {
  readonly unit: string
  readonly numbers: Readonly<Record<string, number>>
}

function parseSource(input: unknown): RuleSource {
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
    !url.startsWith('https://') ||
    (status !== 'VERIFIED' && status !== 'CROSS-CHECKED')
  )
    throw new Error('Invalid rule source')
  return { doc, clause, url, status }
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
      !('unit' in entry) ||
      !('numbers' in entry) ||
      !('source' in entry)
    )
      throw new Error('Incomplete rule')
    const { id, label, value, unit, numbers } = entry
    if (
      typeof id !== 'string' ||
      !id ||
      ids.has(id) ||
      typeof label !== 'string' ||
      typeof value !== 'string' ||
      typeof unit !== 'string' ||
      typeof numbers !== 'object' ||
      numbers === null
    )
      throw new Error('Invalid rule')
    const parsed: Record<string, number> = {}
    for (const [key, number] of Object.entries(numbers)) {
      if (typeof number !== 'number' || !Number.isFinite(number))
        throw new Error(`Invalid number in ${id}`)
      parsed[key] = number
    }
    ids.add(id)
    return { id, label, value, unit, numbers: parsed, source: parseSource(entry.source) }
  })
}

export function ruleNumber(rules: readonly Rule[], id: string, key: string): number {
  const value = rules.find((rule) => rule.id === id)?.numbers[key]
  if (value === undefined) throw new Error(`Missing rule value: ${id}.${key}`)
  return value
}

export function pickRules(
  buildingType: BuildingType,
  widthM: number,
  buildingClass: BuildingClass,
  rules = loadRules(),
): readonly Rule[] {
  if (buildingType !== 'condo') throw new Error('House rules are scheduled for iteration 2')
  if (!Number.isFinite(widthM) || widthM <= 0)
    throw new Error('Road width must be positive and finite')
  const tier =
    widthM < ruleNumber(rules, 'road-under-10', 'widthBelowM')
      ? 'road-under-10'
      : widthM <= ruleNumber(rules, 'road-10-20', 'widthThroughM')
        ? 'road-10-20'
        : 'road-over-20'
  const special = buildingClass.highRise || buildingClass.extraLarge
  const specialIds = [
    'road-access',
    'fire-road',
    'high-rise-setback',
    'national-far',
    'high-rise-open-space',
  ]
  return rules.filter(({ id }) => {
    if (id === 'side-solid' || (id === 'side-openings' && buildingClass.highRise)) return false
    if (specialIds.includes(id)) return special
    if (['road-under-10', 'road-10-20', 'road-over-20'].includes(id)) return id === tier
    if (id === 'road-narrow') return widthM < ruleNumber(rules, 'road-narrow', 'widthBelowM')
    return true
  })
}
