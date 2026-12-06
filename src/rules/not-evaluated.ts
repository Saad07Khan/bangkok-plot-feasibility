import data from './not-evaluated-y10.json'
import type { BuildingType } from '../types/plot'
import type { NotEvaluated } from '../types/results'
import { parseNumbers, parseSource } from './rules'

const APPLIES = ['always', 'corner', 'special', 'high-rise', 'eia'] as const
const BUILDING_TYPES: readonly BuildingType[] = ['condo', 'house']

export type Applies = (typeof APPLIES)[number]

export type Notice = NotEvaluated & {
  readonly applies: Applies
  readonly buildingTypes: readonly BuildingType[]
  readonly numbers: Readonly<Record<string, number>>
}

export type Notices = {
  readonly notEvaluated: readonly Notice[]
  readonly reviewChecks: readonly Notice[]
}

export type SiteFacts = {
  readonly buildingType: BuildingType
  readonly roadCount: number
  readonly anyHighRise: boolean
  readonly anySpecial: boolean
  readonly maxGfaM2: number
}

function parseBuildingTypes(input: unknown): readonly BuildingType[] {
  if (!Array.isArray(input)) throw new Error('Invalid not-evaluated building types')
  return input.map((value: unknown) => {
    const type = BUILDING_TYPES.find((t) => t === value)
    if (!type) throw new Error('Invalid not-evaluated building type')
    return type
  })
}

function parseNotice(entry: unknown): Notice {
  if (
    typeof entry !== 'object' ||
    entry === null ||
    !('id' in entry) ||
    !('label' in entry) ||
    !('reason' in entry) ||
    !('applies' in entry) ||
    !('buildingTypes' in entry) ||
    !('numbers' in entry) ||
    !('source' in entry)
  )
    throw new Error('Incomplete not-evaluated entry')
  const { id, label, reason, numbers } = entry
  if (
    typeof id !== 'string' ||
    !id ||
    typeof label !== 'string' ||
    !label ||
    typeof reason !== 'string' ||
    !reason ||
    typeof numbers !== 'object' ||
    numbers === null
  )
    throw new Error('Invalid not-evaluated entry')
  const applies = APPLIES.find((value) => value === entry.applies)
  if (!applies) throw new Error(`Invalid applies in ${id}`)
  return {
    id,
    label,
    reason,
    applies,
    buildingTypes: parseBuildingTypes(entry.buildingTypes),
    numbers: parseNumbers(numbers, id),
    source: parseSource(entry.source, ['UNVERIFIED']),
  }
}

function parseList(input: unknown): readonly Notice[] {
  if (!Array.isArray(input)) throw new Error('Not-evaluated list must be an array')
  return input.map(parseNotice)
}

export function loadNotices(input: unknown = data): Notices {
  if (
    typeof input !== 'object' ||
    input === null ||
    !('notEvaluated' in input) ||
    !('reviewChecks' in input)
  )
    throw new Error('Not-evaluated data needs notEvaluated and reviewChecks lists')
  return {
    notEvaluated: parseList(input.notEvaluated),
    reviewChecks: parseList(input.reviewChecks),
  }
}

function applies(notice: Notice, facts: SiteFacts): boolean {
  if (!notice.buildingTypes.includes(facts.buildingType)) return false
  switch (notice.applies) {
    case 'always':
      return true
    case 'corner':
      return facts.roadCount >= 2
    case 'special':
      return facts.anySpecial
    case 'high-rise':
      return facts.anyHighRise
    case 'eia': {
      const thresholdM2 = notice.numbers.usableAreaM2
      if (thresholdM2 === undefined) throw new Error(`Missing usableAreaM2 in ${notice.id}`)
      return facts.maxGfaM2 >= thresholdM2
    }
  }
}

export function applicableNotices(
  notices: readonly Notice[],
  facts: SiteFacts,
): readonly NotEvaluated[] {
  return notices
    .filter((notice) => applies(notice, facts))
    .map(({ id, label, reason, source }) => ({ id, label, reason, source }))
}
