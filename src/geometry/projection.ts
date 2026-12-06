import type { LngLat, Vec2 } from '../types/geometry'

// The authalic sphere matches the geodesic area oracle; the tangent plane uses the origin latitude.
export const EARTH_RADIUS_M = 6371008.8
const RADIANS = Math.PI / 180

export function project(point: LngLat, origin: LngLat): Vec2 {
  return {
    x: (point[0] - origin[0]) * RADIANS * EARTH_RADIUS_M * Math.cos(origin[1] * RADIANS),
    y: (point[1] - origin[1]) * RADIANS * EARTH_RADIUS_M,
  }
}

export function unproject(point: Vec2, origin: LngLat): LngLat {
  return [
    origin[0] + point.x / (RADIANS * EARTH_RADIUS_M * Math.cos(origin[1] * RADIANS)),
    origin[1] + point.y / (RADIANS * EARTH_RADIUS_M),
  ]
}
