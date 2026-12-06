import type { AppliedRule } from '../types/rules'
import type { BuildingClass, Check, CheckCategory, Floor, Metrics } from '../types/results'

type RawCheck = Omit<Check, 'category'>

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

function categorised(check: RawCheck): Check {
  const category = CATEGORIES[check.id]
  if (!category) throw new Error(`Missing check category: ${check.id}`)
  return { ...check, category }
}
import type { LocalEdge } from './plot'
import { cross } from './plot'
import { distanceToEdge, nearestRoadCells } from './roads'
import { FillRule, intersectD } from 'clipper2-ts'
import { paths, polygons, PRECISION } from './polygons'
import type { GeometryPolicy } from './setbacks'
import type { Vec2 } from '../types/geometry'

const COORDINATE_ERROR_M = Math.SQRT2 * 10 ** -PRECISION
const METRIC_EPSILON = 1e-8

export type CheckRule = AppliedRule & { readonly numbers: Readonly<Record<string, number>> }
export type CheckContext = {
  readonly floors: readonly Floor[]
  readonly metrics: Metrics
  readonly buildingClass: BuildingClass
  readonly edges: readonly LocalEdge[]
  readonly policy: GeometryPolicy
}
function number(rule: CheckRule, key: string): number {
  const value = rule.numbers[key]
  if (value === undefined) throw new Error(`Missing check limit: ${rule.id}.${key}`)
  return value
}
function numeric(
  rule: CheckRule,
  actual: number,
  limit: number,
  minimum: boolean,
  unit: string,
  tolerance = METRIC_EPSILON,
): RawCheck {
  const margin = minimum ? actual - limit : limit - actual
  return {
    id: rule.id,
    label: rule.label,
    status: margin >= -tolerance ? 'pass' : 'fail',
    actual: `${actual.toFixed(2)} ${unit}`,
    limit: `${minimum ? '≥' : '≤'} ${limit.toFixed(2)} ${unit}`,
    margin: `${margin.toFixed(2)} ${unit}`,
    source: rule.source,
  }
}
function segmentDistance(a: Vec2, b: Vec2, edge: LocalEdge): number {
  const other = { a, b, key: '', widthM: null }
  if (
    cross(a, b, edge.a) * cross(a, b, edge.b) < 0 &&
    cross(edge.a, edge.b, a) * cross(edge.a, edge.b, b) < 0
  )
    return 0
  return Math.min(
    distanceToEdge(a, edge),
    distanceToEdge(b, edge),
    distanceToEdge(edge.a, other),
    distanceToEdge(edge.b, other),
  )
}
function floorDistance(floor: Floor, edge: LocalEdge): number {
  return Math.min(
    ...floor.area
      .flatMap((p) => [p.outer, ...p.holes])
      .flatMap((ring) =>
        ring.map((a, i) => {
          const b = ring[(i + 1) % ring.length]
          return b ? segmentDistance(a, b, edge) : Infinity
        }),
      ),
  )
}
function setbackCheck(rule: CheckRule, c: CheckContext): RawCheck {
  const margins = c.floors.flatMap((floor) =>
    c.edges.flatMap((edge) => {
      const topM = floor.baseM + floor.heightM,
        p = c.policy
      let limitM: number | undefined
      if (rule.id === 'high-rise-setback') limitM = number(rule, 'distanceM')
      if (rule.id === 'clear-space')
        limitM =
          topM <= number(rule, 'heightThroughM') ? number(rule, 'lowM') : number(rule, 'upperM')
      if ((rule.id === 'side-openings' || rule.id === 'bangkok-side') && edge.widthM === null)
        limitM =
          topM <= p.sideHeightM && (rule.id !== 'bangkok-side' || floor.index < p.sideStoreys)
            ? p.sideLowM
            : p.sideUpperM
      if (edge.widthM !== null) {
        if (rule.id === 'road-narrow' && edge.widthM < number(rule, 'widthBelowM'))
          limitM = Math.max(0, number(rule, 'centreM') - edge.widthM / 2)
        if (rule.id === 'road-under-10' && edge.widthM < p.roadUnderM)
          limitM = Math.max(0, number(rule, 'centreM') - edge.widthM / 2)
        if (
          rule.id === 'road-10-20' &&
          edge.widthM >= p.roadUnderM &&
          edge.widthM <= p.roadThroughM
        )
          limitM = edge.widthM * number(rule, 'ratio')
        if (rule.id === 'road-over-20' && edge.widthM > p.roadThroughM)
          limitM = number(rule, 'distanceM')
        if (rule.id === 'bangkok-road')
          limitM =
            edge.widthM < p.roadUnderM
              ? Math.max(0, p.roadCentreM - edge.widthM / 2)
              : edge.widthM <= p.roadThroughM
                ? edge.widthM * p.roadRatio
                : p.roadWideM
      }
      return limitM === undefined ? [] : [{ actual: floorDistance(floor, edge), limit: limitM }]
    }),
  )
  const worst = margins.sort((a, b) => a.actual - a.limit - (b.actual - b.limit))[0]
  return worst
    ? numeric(rule, worst.actual, worst.limit, true, 'm', COORDINATE_ERROR_M)
    : { ...numeric(rule, 0, 0, true, 'm'), actual: 'No applicable wall' }
}
function heightCheck(rule: CheckRule, c: CheckContext): RawCheck {
  const roads = c.edges.filter((edge) => edge.widthM !== null)
  const cells = nearestRoadCells(
    c.edges.map((edge) => edge.a),
    roads,
  )
  const samples = c.floors.flatMap((floor) =>
    cells.flatMap(({ edge, area: cell }) => {
      const area =
        cells.length === 1
          ? floor.area
          : polygons(intersectD(paths(floor.area), paths(cell), FillRule.NonZero, PRECISION))
      if (!area.length) return []
      const distanceM = floorDistance({ ...floor, area }, edge)
      return [
        {
          actual: floor.baseM + floor.heightM,
          limit: c.policy.heightFactor * (distanceM + (edge.widthM ?? 0)),
        },
      ]
    }),
  )
  const worst = samples.sort((a, b) => a.limit - a.actual - (b.limit - b.actual))[0]
  return numeric(
    rule,
    worst?.actual ?? 0,
    worst?.limit ?? 0,
    false,
    'm',
    c.policy.heightFactor * COORDINATE_ERROR_M,
  )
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
function checkRule(rule: CheckRule, c: CheckContext): RawCheck {
  const m = c.metrics
  switch (rule.id) {
    case 'far':
    case 'national-far':
      return numeric(rule, m.far, number(rule, 'ratio'), false, 'ratio')
    case 'osr':
      return numeric(rule, m.openSpaceM2, m.gfaM2 * number(rule, 'ratio'), true, 'm² (GFA basis)')
    case 'open-space-floor':
      return numeric(
        rule,
        m.openSpaceM2,
        Math.max(0, ...c.floors.map((f) => f.areaM2)) * number(rule, 'ratio'),
        true,
        'm² (largest floor basis)',
      )
    case 'high-rise-open-space':
    case 'bangkok-open-space':
      return numeric(
        rule,
        m.openSpaceM2,
        m.plotAreaM2 * number(rule, 'ratio'),
        true,
        'm² (land basis)',
      )
    case 'permeable':
    case 'fire-road':
      return {
        id: rule.id,
        label: rule.label,
        status: 'warn',
        actual: 'Needs site confirmation',
        limit: rule.value,
        margin: 'Not established by the plot',
        source: rule.source,
      }
    case 'road-access': {
      const requiredM =
        m.gfaM2 > number(rule, 'areaThroughM2') ? number(rule, 'wideM') : number(rule, 'widthM')
      const roads = c.edges.filter((e) => e.widthM !== null)
      const frontageM = roads.reduce((sum, e) => sum + Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y), 0)
      const widthM = Math.min(...roads.map((e) => e.widthM ?? 0))
      const frontage = numeric(rule, frontageM, number(rule, 'frontageM'), true, 'm frontage')
      return {
        ...frontage,
        status: frontage.status === 'pass' && widthM >= requiredM ? 'pass' : 'fail',
        actual: `${frontageM.toFixed(2)} m frontage; ${widthM.toFixed(2)} m road`,
        limit: `≥ ${number(rule, 'frontageM')} m frontage; ≥ ${requiredM} m road`,
        margin: `${(frontageM - number(rule, 'frontageM')).toFixed(2)} m frontage; ${(widthM - requiredM).toFixed(2)} m road`,
      }
    }
    case 'height-road':
    case 'bangkok-height':
      return heightCheck(rule, c)
    case 'large-building':
    case 'high-rise':
    case 'extra-large':
      return {
        id: rule.id,
        label: rule.label,
        status: 'pass',
        actual: `${m.gfaM2.toFixed(2)} m²; ${m.heightM.toFixed(2)} m`,
        limit: rule.value,
        margin: `Class applied: ${rule.id === 'large-building' ? c.buildingClass.large : rule.id === 'high-rise' ? c.buildingClass.highRise : c.buildingClass.extraLarge}`,
        source: rule.source,
      }
    case 'far-definition':
      return {
        ...numeric(rule, m.far, m.gfaM2 / m.plotAreaM2, false, 'ratio'),
        margin: 'Reconciled from floor areas / land',
      }
    case 'osr-definition':
      return {
        ...numeric(rule, m.osr, m.gfaM2 ? m.openSpaceM2 / m.gfaM2 : 0, false, 'ratio'),
        margin: 'Reconciled from uncovered land / GFA',
      }
    case 'zone':
      return {
        id: rule.id,
        label: rule.label,
        status: 'warn',
        actual: 'Condo in assumed zone ย.10',
        limit: rule.value,
        margin: 'Zone boundary needs confirmation',
        source: rule.source,
      }
    default:
      return setbackCheck(rule, c)
  }
}
export function checks(rules: readonly CheckRule[], context: CheckContext): readonly Check[] {
  const result: RawCheck[] = rules.map((rule) => checkRule(rule, context))
  const governingRule = rules
    .filter((rule) =>
      ['osr', 'open-space-floor', 'high-rise-open-space', 'bangkok-open-space'].includes(rule.id),
    )
    .sort((a, b) => openRequirementM2(b, context) - openRequirementM2(a, context))[0]
  const openSpace = result.find((check) => check.id === governingRule?.id)
  if (openSpace)
    result.push({
      ...openSpace,
      id: 'open-space-governing',
      label: `Open space (${openSpace.id === 'osr' ? 'total floor area' : openSpace.id === 'open-space-floor' ? 'largest floor' : 'land'} governs)`,
    })
  const access = rules.find((rule) => rule.id === 'road-access')
  if (access)
    result.push({
      id: 'road-continuation',
      label: 'Road continues to another public road',
      status: 'warn',
      actual: 'Needs site confirmation',
      limit: access.value,
      margin: 'Not established by the plot',
      source: access.source,
    })
  if (!context.floors.length) {
    const source = rules.find((rule) => rule.id === 'high-rise-setback')?.source ?? rules[0]?.source
    if (source)
      result.push({
        id: 'design-fit',
        label: 'No floors fit this building concept',
        status: 'fail',
        actual: '0 floors',
        limit: 'A buildable floor within the envelope',
        margin: 'Setbacks or road height consume the plot',
        source,
      })
  }
  return result.map(categorised)
}
