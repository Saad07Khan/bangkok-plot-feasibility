import { FillRule, intersectD } from 'clipper2-ts'
import type { MultiPolygon, Ring } from '../types/geometry'
import type { BuildingType } from '../types/plot'
import type { BuildingClass, Floor, Metrics } from '../types/results'
import type { LocalEdge } from './plot'
import type { GeometryPolicy, Regime } from './setbacks'
import { buildEnvelope } from './envelope'
import { roadCellsFor } from './roads'
import type { RoadCells } from './roads'
import { footprintCapM2, insetToArea, openSpaceGfaCapM2 } from './footprint'
import { metrics } from './metrics'
import { paths, polygonArea, polygons, PRECISION } from './polygons'

const BUDGET_PRECISION = 6
const BUDGET_SEARCH_STEPS = 40
const CLIP_MARGIN_M = 1
// A partial top floor smaller than this share of its plate is a sliver, not a floor, so it is dropped.
export const MIN_PARTIAL_FLOOR_SHARE = 0.25

export type Site = {
  readonly ring: Ring
  readonly edges: readonly LocalEdge[]
  readonly plotAreaM2: number
  readonly policy: GeometryPolicy
  // Nearest-road partition of the plot, computed once per plot and shared by every concept and check.
  readonly roadCells: RoadCells
}

export function siteFor(
  ring: Ring,
  edges: readonly LocalEdge[],
  plotAreaM2: number,
  policy: GeometryPolicy,
): Site {
  return { ring, edges, plotAreaM2, policy, roadCells: roadCellsFor(ring, edges) }
}

export type ConceptLimits = { readonly maxFloors: number; readonly maxGfaM2: number }

export type BuiltConcept = {
  readonly envelope: readonly Floor[]
  readonly floors: readonly Floor[]
  readonly metrics: Metrics
}

export function classify(m: Metrics, p: GeometryPolicy): BuildingClass {
  return {
    highRise: m.heightM >= p.highRiseM,
    large: m.gfaM2 > p.largeM2 || (m.heightM >= p.largeHeightM && m.gfaM2 > p.largeHeightM2),
    extraLarge: m.gfaM2 >= p.extraLargeM2,
  }
}

// Condos always take the road tiers; a house only past MR55 ข้อ 41 para 2's storey and height limits, or when large.
export function regimeFor(type: BuildingType, m: Metrics, p: GeometryPolicy): Regime {
  const cls = classify(m, p)
  const roadTiers =
    type === 'condo' ||
    cls.large ||
    cls.highRise ||
    cls.extraLarge ||
    m.floorCount > p.tierStoreysOver ||
    m.heightM > p.tierHeightOverM
  return { ...cls, roadTiers }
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

export function fillFloors(plates: readonly Floor[], capM2: number): readonly Floor[] {
  const floors: Floor[] = []
  let remainingM2 = capM2
  for (const plate of plates) {
    if (remainingM2 <= 0) break
    if (plate.areaM2 <= remainingM2) {
      floors.push(plate)
      remainingM2 -= plate.areaM2
      continue
    }
    const partial = partialFloor(plate, remainingM2)
    if (partial.areaM2 >= plate.areaM2 * MIN_PARTIAL_FLOOR_SHARE) floors.push(partial)
    break
  }
  return floors
}

function clipFloor(floor: Floor, plate: MultiPolygon): Floor {
  const area = polygons(intersectD(paths(floor.area), paths(plate), FillRule.NonZero, PRECISION))
  return { ...floor, area, areaM2: polygonArea(area) }
}

// A height-limited concept spreads its floor area over its allowed floors instead of one wide slab.
function spreadPlateM2(budgetM2: number, limits: ConceptLimits, floorCount: number): number {
  return Number.isFinite(limits.maxFloors) ? budgetM2 / floorCount : Infinity
}

// Envelope floors nest upward, so clipping each to the capped ground plate keeps the footprint at that plate.
export function buildConcept(site: Site, regime: Regime, limits: ConceptLimits): BuiltConcept {
  const p = site.policy,
    landM2 = site.plotAreaM2
  const envelope = buildEnvelope(site.ring, site.edges, regime, p, limits.maxFloors, site.roadCells)
  const ground = envelope[0]
  if (!ground) return { envelope, floors: [], metrics: metrics(landM2, []) }
  const areaBudgetM2 = Math.min(landM2 * p.far, limits.maxGfaM2)
  const plateM2 = Math.min(
    footprintCapM2(landM2, regime.highRise || regime.extraLarge, p),
    spreadPlateM2(areaBudgetM2, limits, envelope.length),
  )
  const capped = insetToArea(ground.area, plateM2)
  const plates =
    capped === ground.area
      ? envelope
      : envelope.map((floor) => clipFloor(floor, capped)).filter((floor) => floor.areaM2 > 0)
  const footprintM2 = plates[0]?.areaM2 ?? 0
  const budgetM2 = Math.min(areaBudgetM2, openSpaceGfaCapM2(landM2, footprintM2, p))
  const floors = fillFloors(plates, budgetM2)
  return { envelope, floors, metrics: metrics(landM2, floors) }
}
