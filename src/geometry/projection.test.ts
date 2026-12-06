import { areaD } from 'clipper2-ts'
import area from '@turf/area'
import { multiPolygon } from '@turf/helpers'
import { describe, expect, it } from 'vitest'
import { project, unproject } from './projection'
import { polygonArea } from './polygons'
import type { LngLat } from '../types/geometry'

type Coordinates = number[][][][]

const box = (lng: number, lat: number, dLng: number, dLat: number) => [
  [lng, lat],
  [lng + dLng, lat],
  [lng + dLng, lat + dLat],
  [lng, lat + dLat],
  [lng, lat],
]

// Hand-made shapes around central Bangkok, from a 40 m lot to a 2 km district.
const plots: { name: string; coordinates: Coordinates }[] = [
  { name: 'small rectangle', coordinates: [[box(100.56, 13.73, 0.0004, 0.00045)]] },
  {
    name: 'concave L',
    coordinates: [
      [
        [
          [100.53, 13.745],
          [100.5305, 13.745],
          [100.5305, 13.7452],
          [100.5302, 13.7452],
          [100.5302, 13.7455],
          [100.53, 13.7455],
          [100.53, 13.745],
        ],
      ],
    ],
  },
  { name: 'thin strip', coordinates: [[box(100.58, 13.72, 0.002, 0.00005)]] },
  { name: 'district', coordinates: [[box(100.5, 13.7, 0.02, 0.018)]] },
  {
    name: 'courtyard with a hole',
    coordinates: [
      [box(100.54, 13.75, 0.001, 0.001), box(100.5403, 13.7503, 0.0004, 0.0004).reverse()],
    ],
  },
  {
    name: 'two separate lots',
    coordinates: [[box(100.55, 13.76, 0.0003, 0.0003)], [box(100.5506, 13.76, 0.0003, 0.0003)]],
  },
]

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
  it.each(plots)('matches Turf on $name within 0.1%', (feature) => {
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
  })
})
