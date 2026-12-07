import { formatMetres } from '../types/format'
import { FillRule, intersectD } from 'clipper2-ts'
import type { Vec2 } from '../types/geometry'
import type { Floor } from '../types/results'
import type { CheckContext, CheckRule, RawCheck } from './check-values'
import { COORDINATE_ERROR_M, number, numeric } from './check-values'
import type { LocalEdge } from './plot'
import { cross } from './plot'
import { paths, polygons, PRECISION } from './polygons'
import { distanceToEdge } from './roads'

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

function roadLimitM(rule: CheckRule, widthM: number, c: CheckContext): number | undefined {
  const p = c.policy
  if (rule.id === 'road-narrow' && widthM < number(rule, 'widthBelowM'))
    return Math.max(0, number(rule, 'centreM') - widthM / 2)
  if (rule.id === 'road-under-10' && widthM < p.roadUnderM)
    return Math.max(0, number(rule, 'centreM') - widthM / 2)
  if (rule.id === 'road-10-20' && widthM >= p.roadUnderM && widthM <= p.roadThroughM)
    return widthM * number(rule, 'ratio')
  if (rule.id === 'road-over-20' && widthM > p.roadThroughM) return number(rule, 'distanceM')
  if (rule.id === 'bangkok-road')
    return widthM < p.roadUnderM
      ? Math.max(0, p.roadCentreM - widthM / 2)
      : widthM <= p.roadThroughM
        ? widthM * p.roadRatio
        : p.roadWideM
  return undefined
}

function wallLimitM(rule: CheckRule, floor: Floor): number | undefined {
  const topM = floor.baseM + floor.heightM
  if (rule.id === 'high-rise-setback') return number(rule, 'distanceM')
  if (rule.id === 'clear-space')
    return topM <= number(rule, 'heightThroughM') ? number(rule, 'lowM') : number(rule, 'upperM')
  return undefined
}

function sideLimitM(rule: CheckRule, floor: Floor, c: CheckContext): number | undefined {
  if (rule.id !== 'side-openings' && rule.id !== 'bangkok-side') return undefined
  const topM = floor.baseM + floor.heightM,
    p = c.policy
  const low = topM <= p.sideHeightM && (rule.id !== 'bangkok-side' || floor.index < p.sideStoreys)
  return low ? p.sideLowM : p.sideUpperM
}

export function edgeLimitM(rule: CheckRule, floor: Floor, edge: LocalEdge, c: CheckContext) {
  const own = edge.widthM === null ? sideLimitM(rule, floor, c) : roadLimitM(rule, edge.widthM, c)
  return own ?? wallLimitM(rule, floor)
}

export function setbackCheck(rule: CheckRule, c: CheckContext): RawCheck {
  const margins = c.floors.flatMap((floor) =>
    c.edges.flatMap((edge) => {
      const limitM = edgeLimitM(rule, floor, edge, c)
      return limitM === undefined ? [] : [{ actual: floorDistance(floor, edge), limit: limitM }]
    }),
  )
  const worst = margins.sort((a, b) => a.actual - a.limit - (b.actual - b.limit))[0]
  if (!worst)
    return {
      ...numeric(rule, 0, 0, true, 'm'),
      numeric: undefined,
      numericGap: undefined,
      actual: 'No applicable wall',
    }
  const check = numeric(rule, worst.actual, worst.limit, true, 'm', COORDINATE_ERROR_M)
  if (check.status !== 'fail') return check
  return {
    ...check,
    visual: { kind: 'volume' },
    explanation: `The closest wall is ${formatMetres(worst.actual)} from the boundary; at least ${formatMetres(worst.limit)} is required.`,
    suggestion: `Move the affected wall back by at least ${formatMetres(worst.limit - worst.actual)}`,
  }
}

export function heightCheck(rule: CheckRule, c: CheckContext): RawCheck {
  const cells = c.roadCells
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
  const check = numeric(
    rule,
    worst?.actual ?? 0,
    worst?.limit ?? 0,
    false,
    'm',
    c.policy.heightFactor * COORDINATE_ERROR_M,
  )
  if (check.status !== 'fail' || !worst) return check
  return {
    ...check,
    visual: { kind: 'volume' },
    explanation: `The building reaches ${formatMetres(worst.actual)} where the road allows ${formatMetres(worst.limit)}.`,
    suggestion: `Lower the building by ${formatMetres(worst.actual - worst.limit)}`,
  }
}
