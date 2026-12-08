import { pointInPolygonD, PointInPolygonResult } from 'clipper2-ts'
import type { LngLat, Vec2 } from '../types/geometry'
import { project } from './projection'

export type ZoneArea = {
  readonly subzone: string
  readonly polygons: readonly (readonly (readonly LngLat[])[])[]
}

export type PlotZone =
  | { readonly kind: 'inside'; readonly subzone: string }
  | { readonly kind: 'partly'; readonly subzones: readonly string[] }
  | { readonly kind: 'outside' }

type LocalPolygon = { readonly outer: Vec2[]; readonly holes: Vec2[][] }

function inside(point: Vec2, polygon: LocalPolygon): boolean {
  if (pointInPolygonD(point, polygon.outer) === PointInPolygonResult.IsOutside) return false
  return !polygon.holes.some(
    (hole) => pointInPolygonD(point, hole) === PointInPolygonResult.IsInside,
  )
}

function localPolygons(area: ZoneArea, origin: LngLat): LocalPolygon[] {
  return area.polygons.map(([outer = [], ...holes]) => ({
    outer: outer.map((point) => project(point, origin)),
    holes: holes.map((hole) => hole.map((point) => project(point, origin))),
  }))
}

export function plotZone(ring: readonly LngLat[], areas: readonly ZoneArea[]): PlotZone {
  const origin = ring[0]
  if (!origin) return { kind: 'outside' }
  const plot = ring.map((point) => project(point, origin))
  const touched: string[] = []
  for (const area of areas) {
    const polygons = localPolygons(area, origin)
    const held = plot.filter((point) => polygons.some((polygon) => inside(point, polygon)))
    if (held.length === plot.length) return { kind: 'inside', subzone: area.subzone }
    const surrounds = polygons.some(
      (polygon) =>
        polygon.outer[0] !== undefined &&
        pointInPolygonD(polygon.outer[0], plot) === PointInPolygonResult.IsInside,
    )
    if (held.length > 0 || surrounds) touched.push(area.subzone)
  }
  return touched.length > 0 ? { kind: 'partly', subzones: touched } : { kind: 'outside' }
}
