import { differenceD, FillRule, intersectD } from 'clipper2-ts'
import type { Ring, Vec2, MultiPolygon } from '../types/geometry'
import type { Floor } from '../types/results'
import type { LocalEdge } from './plot'
import type { GeometryPolicy, Regime } from './setbacks'
import { edgeSetback, edgeStrip, setbacks } from './setbacks'
import { paths, polygonArea, polygons, PRECISION, unionAreas } from './polygons'
import { distanceToEdge, roadCellsFor } from './roads'
import type { RoadCells } from './roads'

export const FLOOR_HEIGHT_M = 3.0
export function heightLimitAt(point: Vec2, edges: readonly LocalEdge[], p: GeometryPolicy): number {
  const roads = edges.filter((e) => e.widthM !== null)
  let nearest: LocalEdge | undefined,
    distance = Infinity
  for (const edge of roads) {
    const d = distanceToEdge(point, edge)
    if (
      d < distance ||
      (d === distance && edge.widthM !== null && edge.widthM < (nearest?.widthM ?? Infinity))
    ) {
      nearest = edge
      distance = d
    }
  }
  return nearest?.widthM !== null && nearest?.widthM !== undefined
    ? p.heightFactor * (distance + nearest.widthM)
    : 0
}
export function heightCut(
  area: MultiPolygon,
  cells: RoadCells,
  topM: number,
  p: GeometryPolicy,
): MultiPolygon {
  const clipped = cells.map(({ edge, area: cell }) => {
    const requiredM = Math.max(0, topM / p.heightFactor - (edge.widthM ?? 0))
    const inCell =
      cells.length === 1
        ? paths(area)
        : intersectD(paths(area), paths(cell), FillRule.NonZero, PRECISION)
    if (requiredM === 0) return polygons(inCell)
    return polygons(differenceD(inCell, edgeStrip(edge, requiredM), FillRule.NonZero, PRECISION))
  })
  return unionAreas(clipped)
}

export function legalAreaAt(
  ring: Ring,
  edges: readonly LocalEdge[],
  cls: Regime,
  p: GeometryPolicy,
  topM: number,
  index: number,
  cells: RoadCells,
  setbackArea: MultiPolygon = setbacks(ring, edges, cls, topM, index, p),
): MultiPolygon {
  return heightCut(setbackArea, cells, topM, p)
}
export function buildEnvelope(
  ring: Ring,
  edges: readonly LocalEdge[],
  cls: Regime,
  p: GeometryPolicy,
  floorLimit = Infinity,
  cells: RoadCells = roadCellsFor(ring, edges),
): readonly Floor[] {
  const roads = edges.filter((e) => e.widthM !== null)
  if (!roads.length) return []
  const boundM =
    p.heightFactor *
    Math.max(
      ...roads.map((e) => Math.max(...ring.map((v) => distanceToEdge(v, e))) + (e.widthM ?? 0)),
    )
  const maxFloors = Math.min(floorLimit, Math.floor(boundM / FLOOR_HEIGHT_M))
  const floors: Floor[] = []
  const setbackCache = new Map<string, MultiPolygon>()
  for (let index = 0; index < maxFloors; index++) {
    const topM = (index + 1) * FLOOR_HEIGHT_M
    const signature = edges.map((edge) => edgeSetback(edge, cls, topM, index, p)).join(',')
    let setbackArea = setbackCache.get(signature)
    if (!setbackArea) {
      setbackArea = setbacks(ring, edges, cls, topM, index, p)
      setbackCache.set(signature, setbackArea)
    }
    if (!setbackArea.length) break
    const area = legalAreaAt(ring, edges, cls, p, topM, index, cells, setbackArea),
      areaM2 = polygonArea(area)
    if (areaM2 <= 0) break
    floors.push({ index, baseM: index * FLOOR_HEIGHT_M, heightM: FLOOR_HEIGHT_M, area, areaM2 })
  }
  return floors
}
