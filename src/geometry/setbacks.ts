import { differenceD, FillRule, inflatePathsD, JoinType, EndType, unionD } from 'clipper2-ts'
import type { MultiPolygon, Ring } from '../types/geometry'
import type { BuildingClass } from '../types/results'
import type { LocalEdge } from './plot'
import { ARC_TOLERANCE_M, polygons, PRECISION } from './polygons'

export type GeometryPolicy = {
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
export function edgeSetback(
  edge: LocalEdge,
  cls: BuildingClass,
  topM: number,
  index: number,
  p: GeometryPolicy,
): number {
  const clearM = topM <= p.clearHeightM ? p.clearLowM : p.clearUpperM
  const sideM = topM <= p.sideHeightM && index < p.sideStoreys ? p.sideLowM : p.sideUpperM
  const ordinaryM = edge.widthM === null ? sideM : roadSetback(edge.widthM, p)
  return Math.max(ordinaryM, clearM, cls.highRise || cls.extraLarge ? p.specialSetbackM : 0)
}
export function edgeStrip(edge: LocalEdge, distanceM: number) {
  return distanceM > 0
    ? inflatePathsD(
        [[edge.a, edge.b]],
        distanceM,
        JoinType.Round,
        EndType.Round,
        2,
        PRECISION,
        ARC_TOLERANCE_M,
      )
    : []
}
export function setbacks(
  ring: Ring,
  edges: readonly LocalEdge[],
  cls: BuildingClass,
  topM: number,
  index: number,
  p: GeometryPolicy,
): MultiPolygon {
  const strips = edges.flatMap((edge) => edgeStrip(edge, edgeSetback(edge, cls, topM, index, p)))
  const forbidden = strips.length ? unionD(strips, [], FillRule.NonZero, PRECISION) : []
  return polygons(differenceD([[...ring]], forbidden, FillRule.NonZero, PRECISION))
}
