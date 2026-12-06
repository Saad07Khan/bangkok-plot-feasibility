import { differenceD, FillRule, unionD } from 'clipper2-ts'
import type { PathsD } from 'clipper2-ts'
import type { MultiPolygon, Ring, Vec2 } from '../types/geometry'
import type { BuildingClass } from '../types/results'
import type { LocalEdge } from './plot'
import { ARC_TOLERANCE_M, polygons, PRECISION } from './polygons'

// The class decides the special setbacks; roadTiers says whether MR55 ข้อ 41 para 2 tiers apply.
export type Regime = BuildingClass & { readonly roadTiers: boolean }

export type GeometryPolicy = {
  readonly narrowBelowM: number
  readonly narrowCentreM: number
  readonly tierStoreysOver: number
  readonly tierHeightOverM: number
  readonly roadUnderM: number
  readonly roadThroughM: number
  readonly roadCentreM: number
  readonly roadRatio: number
  readonly roadWideM: number
  readonly sideHeightM: number
  readonly sideStoreys: number
  readonly sideLowM: number
  readonly sideUpperM: number
  readonly clearHeightM: number
  readonly clearLowM: number
  readonly clearUpperM: number
  readonly specialSetbackM: number
  readonly heightFactor: number
  readonly far: number
  readonly highRiseM: number
  readonly largeM2: number
  readonly largeHeightM: number
  readonly largeHeightM2: number
  readonly extraLargeM2: number
  readonly landOpenRatio: number
  readonly specialLandOpenRatio: number
  readonly floorOpenRatio: number
  readonly gfaOpenRatio: number
}
export function roadSetback(widthM: number, p: GeometryPolicy): number {
  if (!Number.isFinite(widthM) || widthM <= 0)
    throw new Error('Road width must be positive and finite')
  return widthM < p.roadUnderM
    ? Math.max(0, p.roadCentreM - widthM / 2)
    : widthM <= p.roadThroughM
      ? widthM * p.roadRatio
      : p.roadWideM
}
function narrowSetback(widthM: number, p: GeometryPolicy): number {
  return widthM < p.narrowBelowM ? Math.max(0, p.narrowCentreM - widthM / 2) : 0
}
function frontSetback(widthM: number, cls: Regime, p: GeometryPolicy): number {
  return cls.roadTiers ? roadSetback(widthM, p) : narrowSetback(widthM, p)
}
export function edgeSetback(
  edge: LocalEdge,
  cls: Regime,
  topM: number,
  index: number,
  p: GeometryPolicy,
): number {
  const clearM = topM <= p.clearHeightM ? p.clearLowM : p.clearUpperM
  const sideM = topM <= p.sideHeightM && index < p.sideStoreys ? p.sideLowM : p.sideUpperM
  const ordinaryM = edge.widthM === null ? sideM : frontSetback(edge.widthM, cls, p)
  return Math.max(ordinaryM, clearM, cls.highRise || cls.extraLarge ? p.specialSetbackM : 0)
}
// Points within distanceM of the segment: a stadium with its arc vertices on the circle, chords within ARC_TOLERANCE_M.
function stadium(a: Vec2, b: Vec2, radiusM: number): Vec2[] {
  const heading = Math.atan2(b.y - a.y, b.x - a.x)
  const stepRad = 2 * Math.acos(Math.max(-1, 1 - ARC_TOLERANCE_M / radiusM))
  const steps = Math.max(1, Math.ceil(Math.PI / stepRad))
  const arc = (centre: Vec2, fromRad: number) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const angle = fromRad + (Math.PI * i) / steps
      return { x: centre.x + radiusM * Math.cos(angle), y: centre.y + radiusM * Math.sin(angle) }
    })
  return [...arc(b, heading - Math.PI / 2), ...arc(a, heading + Math.PI / 2)]
}
export function edgeStrip(edge: LocalEdge, distanceM: number): PathsD {
  return distanceM > 0 ? [stadium(edge.a, edge.b, distanceM)] : []
}
export function setbacks(
  ring: Ring,
  edges: readonly LocalEdge[],
  cls: Regime,
  topM: number,
  index: number,
  p: GeometryPolicy,
): MultiPolygon {
  const strips = edges.flatMap((edge) => edgeStrip(edge, edgeSetback(edge, cls, topM, index, p)))
  const forbidden = strips.length ? unionD(strips, [], FillRule.NonZero, PRECISION) : []
  return polygons(differenceD([[...ring]], forbidden, FillRule.NonZero, PRECISION))
}
