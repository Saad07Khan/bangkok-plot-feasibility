import type { Check, CheckCategory, CheckStatus, Design } from '../types/results'

export type StatusCounts = Readonly<Record<CheckStatus, number>>

export type CheckGroup = {
  readonly category: CheckCategory
  readonly title: string
  readonly checks: readonly Check[]
  readonly counts: StatusCounts
}

const categories: readonly { category: CheckCategory; title: string }[] = [
  { category: 'zoning', title: 'Zoning' },
  { category: 'roads', title: 'Roads' },
  { category: 'setbacks', title: 'Setbacks' },
  { category: 'height', title: 'Height' },
  { category: 'far-open-space', title: 'FAR and open space' },
  { category: 'fire-access', title: 'Fire and access' },
  { category: 'classification', title: 'Classification' },
]

const countWords: readonly { status: CheckStatus; word: string }[] = [
  { status: 'pass', word: 'pass' },
  { status: 'fail', word: 'fail' },
  { status: 'warn', word: 'to review' },
  { status: 'info', word: 'info' },
]

export function countStatuses(checks: readonly Check[]): StatusCounts {
  const counts = { pass: 0, fail: 0, warn: 0, info: 0 }
  for (const check of checks) if (!check.notApplicableReason) counts[check.status] += 1
  return counts
}

export function formatCounts(counts: StatusCounts): readonly string[] {
  return countWords
    .filter(({ status }) => counts[status] > 0)
    .map(({ status, word }) => `${counts[status]} ${word}`)
}

export function groupChecks(checks: readonly Check[]): readonly CheckGroup[] {
  return categories
    .map(({ category, title }) => {
      const inGroup = checks.filter(
        (check) =>
          check.category === category &&
          check.status !== 'warn' &&
          !check.id.endsWith('-definition') &&
          (!check.notApplicableReason || category === 'classification'),
      )
      return { category, title, checks: inGroup, counts: countStatuses(inGroup) }
    })
    .filter((group) => group.checks.length > 0)
}

// A design is never shown as fitting while any of its checks fails.
export function designFits(design: Design): boolean {
  return design.fits && design.checks.every((check) => check.status !== 'fail')
}
