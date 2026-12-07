import { formatAreaM2, formatMetres } from '../types/format'
import type { Check, CheckCategory } from '../types/results'
import { roadAccessCheck } from './access-check'
import type { CheckContext, CheckRule, RawCheck } from './check-values'
import { number, numeric, review } from './check-values'
import { heightCheck, setbackCheck } from './spatial-checks'

export type { CheckContext, CheckRule } from './check-values'

const CATEGORIES: Readonly<Record<string, CheckCategory>> = {
  zone: 'zoning',
  'far-definition': 'zoning',
  'osr-definition': 'zoning',
  'large-building': 'classification',
  'high-rise': 'classification',
  'extra-large': 'classification',
  'road-access': 'roads',
  'road-continuation': 'roads',
  'road-narrow': 'setbacks',
  'road-under-10': 'setbacks',
  'road-10-20': 'setbacks',
  'road-over-20': 'setbacks',
  'bangkok-road': 'setbacks',
  'side-openings': 'setbacks',
  'side-solid': 'setbacks',
  'bangkok-side': 'setbacks',
  'high-rise-setback': 'setbacks',
  'clear-space': 'setbacks',
  'design-fit': 'setbacks',
  'height-road': 'height',
  'bangkok-height': 'height',
  'corner-height': 'height',
  far: 'far-open-space',
  'national-far': 'far-open-space',
  osr: 'far-open-space',
  permeable: 'far-open-space',
  'open-space-floor': 'far-open-space',
  'high-rise-open-space': 'far-open-space',
  'bangkok-open-space': 'far-open-space',
  'open-space-governing': 'far-open-space',
  'fire-road': 'fire-access',
}
const OPEN_SPACE_IDS = ['osr', 'open-space-floor', 'high-rise-open-space', 'bangkok-open-space']

function categorised(check: RawCheck): Check {
  const category = CATEGORIES[check.id]
  if (!category) throw new Error(`Missing check category: ${check.id}`)
  return { ...check, category }
}

function farCheck(rule: CheckRule, c: CheckContext): RawCheck {
  const m = c.metrics,
    ratio = number(rule, 'ratio')
  const check = numeric(rule, m.far, ratio, false, 'ratio')
  if (check.status !== 'fail') return check
  const excessM2 = Math.max(0, m.gfaM2 - ratio * m.plotAreaM2)
  return {
    ...check,
    suggestion: `Reduce floor area by ${formatAreaM2(excessM2)}`,
    failureSummary: `${formatAreaM2(excessM2)} over`,
    explanation: `Total floor area is ${formatAreaM2(m.gfaM2)}; the maximum is ${formatAreaM2(ratio * m.plotAreaM2)}.`,
    visual: { kind: 'volume' },
  }
}

function openRequirementM2(rule: CheckRule, c: CheckContext): number {
  const basis =
    rule.id === 'osr'
      ? c.metrics.gfaM2
      : rule.id === 'open-space-floor'
        ? Math.max(0, ...c.floors.map((f) => f.areaM2))
        : c.metrics.plotAreaM2
  return basis * number(rule, 'ratio')
}

function openSpaceCheck(rule: CheckRule, c: CheckContext): RawCheck {
  const basis =
    rule.id === 'osr'
      ? 'GFA basis'
      : rule.id === 'open-space-floor'
        ? 'largest floor basis'
        : 'land basis'
  const requiredM2 = openRequirementM2(rule, c)
  const check = numeric(rule, c.metrics.openSpaceM2, requiredM2, true, `m² (${basis})`)
  if (check.status !== 'fail') return check
  const shortM2 = requiredM2 - c.metrics.openSpaceM2
  const suggestion =
    rule.id === 'osr'
      ? `Reduce total floor area to ${formatAreaM2(c.metrics.openSpaceM2 / number(rule, 'ratio'))}, or provide ${formatAreaM2(shortM2)} more uncovered ground`
      : rule.id === 'open-space-floor'
        ? `Reduce the largest floor to ${formatAreaM2(c.metrics.openSpaceM2 / number(rule, 'ratio'))}, or provide ${formatAreaM2(shortM2)} more uncovered ground`
        : `Reduce the covered footprint by at least ${formatAreaM2(shortM2)}`
  return {
    ...check,
    visual: { kind: 'footprint' },
    explanation: `Uncovered ground is ${formatAreaM2(c.metrics.openSpaceM2)}; at least ${formatAreaM2(requiredM2)} is required. The red outline marks the footprint, not a known illegal patch.`,
    suggestion,
    failureSummary: `${formatAreaM2(shortM2)} short`,
  }
}

function classCheck(rule: CheckRule, c: CheckContext): RawCheck {
  const m = c.metrics,
    cls = c.buildingClass
  const applied =
    rule.id === 'large-building'
      ? cls.large
      : rule.id === 'high-rise'
        ? cls.highRise
        : cls.extraLarge
  return {
    id: rule.id,
    label: rule.label,
    status: 'info',
    actual: `${formatAreaM2(m.gfaM2)} · ${formatMetres(m.heightM)}`,
    limit: rule.shortValue ?? rule.value,
    margin: applied ? 'Yes' : 'No',
    source: rule.source,
  }
}

function checkRule(rule: CheckRule, c: CheckContext): RawCheck {
  const m = c.metrics
  switch (rule.id) {
    case 'far':
    case 'national-far':
      return farCheck(rule, c)
    case 'osr':
    case 'open-space-floor':
    case 'high-rise-open-space':
    case 'bangkok-open-space':
      return openSpaceCheck(rule, c)
    case 'permeable':
    case 'fire-road':
      return review(rule, 'Needs site confirmation', 'Not established by the plot')
    case 'road-access':
      return roadAccessCheck(rule, c)
    case 'height-road':
    case 'bangkok-height':
      return heightCheck(rule, c)
    case 'large-building':
    case 'high-rise':
    case 'extra-large':
      return classCheck(rule, c)
    case 'far-definition':
      return {
        ...numeric(rule, m.far, m.gfaM2 / m.plotAreaM2, false, 'ratio'),
        margin: 'Reconciled from floor areas / land',
        numericGap: undefined,
        numeric: undefined,
      }
    case 'osr-definition':
      return {
        ...numeric(rule, m.osr, m.gfaM2 ? m.openSpaceM2 / m.gfaM2 : 0, false, 'ratio'),
        margin: 'Reconciled from uncovered land / GFA',
        numericGap: undefined,
        numeric: undefined,
      }
    case 'zone':
      return review(
        rule,
        `${c.buildingType === 'house' ? 'House' : 'Condo'} in assumed zone ย.10`,
        'Zone boundary needs confirmation',
      )
    default:
      return setbackCheck(rule, c)
  }
}

function governingOpenSpace(
  rules: readonly CheckRule[],
  results: readonly RawCheck[],
  c: CheckContext,
) {
  const governing = rules
    .filter((rule) => OPEN_SPACE_IDS.includes(rule.id))
    .sort((a, b) => openRequirementM2(b, c) - openRequirementM2(a, c))[0]
  const check = results.find((result) => result.id === governing?.id)
  if (!check) return []
  const basis =
    check.id === 'osr'
      ? 'total floor area'
      : check.id === 'open-space-floor'
        ? 'largest floor'
        : 'land'
  return [{ ...check, id: 'open-space-governing', label: `Open space (${basis} governs)` }]
}

function reviewChecks(rules: readonly CheckRule[], c: CheckContext): RawCheck[] {
  const result: RawCheck[] = []
  const access = rules.find((rule) => rule.id === 'road-access')
  if (access)
    result.push({
      ...review(access, 'Needs site confirmation', 'Not established by the plot'),
      id: 'road-continuation',
      label: 'Road continues to another public road',
    })
  const roadCount = c.edges.filter((edge) => edge.widthM !== null).length
  if (roadCount >= 2 && c.cornerReview)
    result.push({
      id: 'corner-height',
      label: c.cornerReview.label,
      status: 'warn',
      actual: `${roadCount} road edges; height uses the nearest road at each point`,
      limit: c.cornerReview.reason,
      margin: 'Needs review: the exception is not modelled',
      source: c.cornerReview.source,
    })
  return result
}

function fitCheck(rules: readonly CheckRule[], c: CheckContext): RawCheck[] {
  if (
    c.floors.length &&
    (c.requestedFloorCount === undefined || c.floors.length >= c.requestedFloorCount)
  )
    return []
  const source = rules.find((rule) => rule.id === 'high-rise-setback')?.source ?? rules[0]?.source
  if (!source) return []
  return [
    {
      id: 'design-fit',
      label: c.floors.length
        ? 'Requested floors do not fit this building concept'
        : 'No floors fit this building concept',
      status: 'fail',
      actual: `${c.floors.length} floors`,
      limit:
        c.requestedFloorCount === undefined
          ? 'A buildable floor within the envelope'
          : `${c.requestedFloorCount} requested floors`,
      margin: c.floors.length
        ? `${(c.requestedFloorCount ?? 0) - c.floors.length} requested floors have no buildable area`
        : 'Setbacks, footprint inset or coverage leave no floor',
      source,
      explanation: c.floors.length
        ? `Only ${c.floors.length} of ${c.requestedFloorCount} requested floors have a buildable footprint.`
        : 'The footprint inset or coverage leaves no buildable floor.',
      suggestion: 'Reduce the footprint inset, increase coverage, or request fewer floors',
    },
  ]
}

export function checks(rules: readonly CheckRule[], context: CheckContext): readonly Check[] {
  const results = rules.map((rule) => checkRule(rule, context))
  return [
    ...results,
    ...governingOpenSpace(rules, results, context),
    ...reviewChecks(rules, context),
    ...fitCheck(rules, context),
  ].map(categorised)
}

export function notApplicableCheck(rule: CheckRule, reason: string): Check {
  return categorised({
    id: rule.id,
    label: rule.label,
    status: 'info',
    actual: 'Not applicable',
    limit: rule.value,
    margin: reason,
    notApplicableReason: reason,
    source: rule.source,
  })
}
