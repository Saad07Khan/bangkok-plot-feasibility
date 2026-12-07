import { formatNumber } from '../types/format'
import type { BuildingType } from '../types/plot'
import type { AppliedRule } from '../types/rules'
import type { BuildingClass, Check, Floor, Metrics, NotEvaluated } from '../types/results'
import type { LocalEdge } from './plot'
import type { RoadCells } from './roads'
import { PRECISION } from './polygons'
import type { GeometryPolicy } from './setbacks'

export const COORDINATE_ERROR_M = Math.SQRT2 * 10 ** -PRECISION
const METRIC_EPSILON = 1e-8

export type RawCheck = Omit<Check, 'category'>
export type CheckRule = AppliedRule & { readonly numbers: Readonly<Record<string, number>> }
export type CheckContext = {
  readonly requestedFloorCount?: number
  readonly floors: readonly Floor[]
  readonly metrics: Metrics
  readonly buildingClass: BuildingClass
  readonly edges: readonly LocalEdge[]
  readonly roadCells: RoadCells
  readonly policy: GeometryPolicy
  readonly buildingType: BuildingType
  // Source and wording for the corner-plot height review, shown when two or more roads front the plot.
  readonly cornerReview: NotEvaluated | undefined
}

export function number(rule: CheckRule, key: string): number {
  const value = rule.numbers[key]
  if (value === undefined) throw new Error(`Missing check limit: ${rule.id}.${key}`)
  return value
}

export function numeric(
  rule: CheckRule,
  actual: number,
  limit: number,
  minimum: boolean,
  unit: string,
  tolerance = METRIC_EPSILON,
): RawCheck {
  const margin = minimum ? actual - limit : limit - actual
  const numericGap = `${formatNumber(Math.abs(margin))} ${unit} ${margin >= -tolerance ? 'spare' : minimum ? 'short' : 'over'}`
  return {
    id: rule.id,
    label: rule.label,
    status: margin >= -tolerance ? 'pass' : 'fail',
    actual: `${formatNumber(actual)} ${unit}`,
    limit: `${minimum ? '≥' : '≤'} ${formatNumber(limit)} ${unit}`,
    margin: `${formatNumber(margin)} ${unit}`,
    source: rule.source,
    numericGap,
    numeric: { actual, limit, minimum, unit },
    ...(margin < -tolerance ? { failureSummary: numericGap } : {}),
  }
}

export function review(rule: CheckRule, actual: string, margin: string): RawCheck {
  return {
    id: rule.id,
    label: rule.label,
    status: 'warn',
    actual,
    limit: rule.value,
    margin,
    source: rule.source,
  }
}
