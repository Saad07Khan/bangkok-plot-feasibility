import { EndType, inflatePathsD, JoinType } from 'clipper2-ts'
import type { MultiPolygon } from '../types/geometry'
import type { GeometryPolicy } from './setbacks'
import { paths, polygonArea, polygons, PRECISION } from './polygons'

const MITER_LIMIT = 2
const INSET_TOLERANCE_M = 0.0005

// Open ground of at least landOpenRatio of the land, and at least floorOpenRatio of the largest floor, which is never larger than the footprint.
export function footprintCapM2(landM2: number, special: boolean, p: GeometryPolicy): number {
  const landRatio = special ? Math.max(p.landOpenRatio, p.specialLandOpenRatio) : p.landOpenRatio
  return Math.min(landM2 * (1 - landRatio), landM2 / (1 + p.floorOpenRatio))
}

// Zone OSR: uncovered land at least gfaOpenRatio of the total floor area.
export function openSpaceGfaCapM2(landM2: number, footprintM2: number, p: GeometryPolicy): number {
  return Math.max(0, landM2 - footprintM2) / p.gfaOpenRatio
}

export function inset(area: MultiPolygon, distanceM: number): MultiPolygon {
  return polygons(
    inflatePathsD(paths(area), -distanceM, JoinType.Miter, EndType.Polygon, MITER_LIMIT, PRECISION),
  )
}

// Smallest uniform inset that brings the plate within maxM2; the plate itself if it already fits.
export function insetToArea(area: MultiPolygon, maxM2: number): MultiPolygon {
  if (maxM2 <= 0) return []
  if (polygonArea(area) <= maxM2) return area
  const xs = paths(area).flatMap((ring) => ring.map((v) => v.x)),
    ys = paths(area).flatMap((ring) => ring.map((v) => v.y))
  let low = 0,
    high = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2
  let best = inset(area, high)
  while (high - low > INSET_TOLERANCE_M) {
    const middle = (low + high) / 2
    const candidate = inset(area, middle)
    if (polygonArea(candidate) <= maxM2) {
      best = candidate
      high = middle
    } else low = middle
  }
  return best
}
