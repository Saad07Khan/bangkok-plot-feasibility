import { areaD } from 'clipper2-ts'
import area from '@turf/area'
import { multiPolygon } from '@turf/helpers'
import { describe, expect, it } from 'vitest'
import { project, unproject } from './projection'
import { polygonArea } from './polygons'
import type { LngLat } from '../types/geometry'
import bangkok from './bangkok-polygons.json'

function position(coordinates: readonly number[]): LngLat {
  const [lng, lat] = coordinates
  if (lng === undefined || lat === undefined) throw new Error('Missing geographic coordinates')
  return [lng, lat]
}
describe('local tangent plane', () => {
  it('verifies Clipper area is positive for CCW y-up coordinates', () => {
    expect(
      areaD([
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
        { x: 0, y: 10 },
      ]),
    ).toBe(100)
  })
  it.each(bangkok.features)(
    'matches Turf on real Bangkok polygon $id ($name) within 0.1%',
    (feature) => {
      const origin = position(feature.coordinates[0]?.[0]?.[0] ?? [])
      const local = feature.coordinates.map((rings) => {
        const [outer, ...holes] = rings.map((ring) =>
          ring.slice(0, -1).map((p) => project(position(p), origin)),
        )
        if (!outer) throw new Error('Missing polygon outer ring')
        return { outer, holes }
      })
      const geodesic = area(multiPolygon(feature.coordinates))
      expect(Math.abs(polygonArea(local) / geodesic - 1)).toBeLessThan(0.001)
      for (const coordinates of feature.coordinates.flat(2)) {
        const point = position(coordinates)
        const restored = unproject(project(point, origin), origin)
        expect(restored[0]).toBeCloseTo(point[0], 10)
        expect(restored[1]).toBeCloseTo(point[1], 10)
      }
    },
  )
})
