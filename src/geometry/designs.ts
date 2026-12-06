import { FillRule, intersectD } from 'clipper2-ts'
import type { Ring } from '../types/geometry'
import type { BuildingClass, Floor, Metrics } from '../types/results'
import type { LocalEdge } from './plot'
import type { GeometryPolicy } from './setbacks'
import { buildEnvelope } from './envelope'
import { metrics } from './metrics'
import { paths, polygonArea, polygons } from './polygons'

const BUDGET_PRECISION = 6
const BUDGET_SEARCH_STEPS = 40
const CLIP_MARGIN_M = 1
export function classify(m: Metrics, p: GeometryPolicy): BuildingClass {
  return {
    highRise: m.heightM >= p.highRiseM,
    large: m.gfaM2 > p.largeM2 || (m.heightM >= p.largeHeightM && m.gfaM2 > p.largeHeightM2),
    extraLarge: m.gfaM2 >= p.extraLargeM2,
  }
}
function partialFloor(floor: Floor, budgetM2: number): Floor {
  const points = paths(floor.area).flat()
  let low = Math.min(...points.map((v) => v.x)),
    high = Math.max(...points.map((v) => v.x))
  const minY = Math.min(...points.map((v) => v.y)) - CLIP_MARGIN_M,
    maxY = Math.max(...points.map((v) => v.y)) + CLIP_MARGIN_M
  const minX = low - CLIP_MARGIN_M
  let best: Floor = { ...floor, area: [], areaM2: 0 }
  for (let step = 0; step < BUDGET_SEARCH_STEPS; step++) {
    const x = (low + high) / 2
    const box = [
      { x: minX, y: minY },
      { x, y: minY },
      { x, y: maxY },
      { x: minX, y: maxY },
    ]
    const area = polygons(intersectD(paths(floor.area), [box], FillRule.NonZero, BUDGET_PRECISION)),
      areaM2 = polygonArea(area)
    if (areaM2 <= budgetM2) {
      best = { ...floor, area, areaM2 }
      low = x
    } else high = x
  }
  return best
}
export function fillFloors(envelope: readonly Floor[], capM2: number): readonly Floor[] {
  const floors: Floor[] = []
  let remainingM2 = capM2
  for (const floor of envelope) {
    if (remainingM2 <= 0) break
    const next = floor.areaM2 <= remainingM2 ? floor : partialFloor(floor, remainingM2)
    if (next.areaM2 > 0) floors.push(next)
    remainingM2 -= next.areaM2
    if (next !== floor) break
  }
  return floors
}
const sameClass = (a: BuildingClass, b: BuildingClass) =>
  a.highRise === b.highRise && a.large === b.large && a.extraLarge === b.extraLarge
export function buildDesign(
  ring: Ring,
  edges: readonly LocalEdge[],
  plotAreaM2: number,
  p: GeometryPolicy,
) {
  let cls: BuildingClass = { highRise: true, large: false, extraLarge: false }
  const seen: BuildingClass[] = []
  for (;;) {
    const envelope = buildEnvelope(ring, edges, cls, p)
    const floors = fillFloors(envelope, plotAreaM2 * p.far),
      measured = metrics(plotAreaM2, floors)
    const actual = classify(measured, p)
    if ((cls.highRise || cls.extraLarge) === (actual.highRise || actual.extraLarge))
      return { envelope, floors, metrics: measured, buildingClass: actual, fixedClass: false }
    seen.push(cls)
    if (seen.some((previous) => sameClass(previous, actual))) break
    cls = actual
  }
  // A class cycle fixes this concept as high-rise, as specified in the build-plan fallback.
  const fixed: BuildingClass = { highRise: true, large: true, extraLarge: true }
  const envelope = buildEnvelope(ring, edges, fixed, p)
  const floors = fillFloors(envelope, plotAreaM2 * p.far),
    measured = metrics(plotAreaM2, floors)
  return {
    envelope,
    floors,
    metrics: measured,
    buildingClass: classify(measured, p),
    fixedClass: true,
  }
}
