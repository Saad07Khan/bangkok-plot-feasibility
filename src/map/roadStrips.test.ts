import { project } from '../geometry/projection'
import { inputFor } from '../geometry/test-plots'
import type { RoadStrip } from '../types/engine'
import type { LngLat, Ring } from '../types/geometry'
import { ringAreaM2 } from './plotShape'
import { roadStripFeatures, visibleStrips } from './roadStrips'
import { TEST_ORIGIN } from './testing/projector'

// A plot at the test origin: 40.00 m along x, 50.00 m along y.
function strip(key: string, widthM: number, side: 'south' | 'west'): RoadStrip {
  const ring: Ring =
    side === 'south'
      ? [
          { x: -widthM, y: -widthM },
          { x: 40, y: -widthM },
          { x: 40, y: 0 },
          { x: -widthM, y: 0 },
        ]
      : [
          { x: -widthM, y: -widthM },
          { x: 0, y: -widthM },
          { x: 0, y: 50 },
          { x: -widthM, y: 50 },
        ]
  const centreline: readonly [{ x: number; y: number }, { x: number; y: number }] =
    side === 'south'
      ? [
          { x: 0, y: -widthM / 2 },
          { x: 40, y: -widthM / 2 },
        ]
      : [
          { x: -widthM / 2, y: 0 },
          { x: -widthM / 2, y: 50 },
        ]
  return { key, widthM, strip: ring, centreline: [centreline] }
}

const local = (coordinates: readonly (readonly number[])[]) =>
  coordinates.map(([lng = 0, lat = 0]) => project([lng, lat], TEST_ORIGIN))

describe('road strip features', () => {
  it('draws each centreline piece, and no section or width when the plot covers the whole line', () => {
    const base = strip('a', 12, 'south')
    const split = {
      ...base,
      centreline: [
        [
          { x: 0, y: -6 },
          { x: 10, y: -6 },
        ],
        [
          { x: 20, y: -6 },
          { x: 40, y: -6 },
        ],
      ] as const,
    }
    const kindsOf = (s: typeof base) =>
      roadStripFeatures([s], TEST_ORIGIN).features.map((f) => f.properties.kind)
    expect(kindsOf(split).filter((k) => k === 'centreline')).toHaveLength(2)
    expect(kindsOf(split).filter((k) => k === 'width')).toHaveLength(1)
    expect(kindsOf({ ...base, centreline: [] })).toEqual(['area'])
  })
  it('draws the strip, a centreline, a cross-section with its width and the assumed right of way label', () => {
    const features = roadStripFeatures([strip('s', 12, 'south')], TEST_ORIGIN).features
    const kinds = features.map((f) => f.properties.kind)
    expect(kinds).toEqual(expect.arrayContaining(['area', 'centreline', 'section', 'width']))
    const section = features.find((f) => f.properties.kind === 'section')
    if (section?.geometry.type !== 'LineString') throw new Error('Missing section')
    const [a, b] = local(section.geometry.coordinates)
    expect(a && b && Math.hypot(b.x - a.x, b.y - a.y)).toBeCloseTo(12, 3)
    expect(features.find((f) => f.properties.kind === 'width')?.properties.text).toBe(
      '12.00 m road width',
    )
    const centreline = features.find((f) => f.properties.kind === 'centreline')
    expect(centreline?.properties.text).toBe('Assumed right of way')
    if (centreline?.geometry.type !== 'LineString') throw new Error('Missing centreline')
    expect(local(centreline.geometry.coordinates)[0]?.y).toBeCloseTo(-6, 3)
  })
  it('merges overlapping corner strips into one area so the corner is drawn once', () => {
    const features = roadStripFeatures(
      [strip('s', 12, 'south'), strip('w', 6, 'west')],
      TEST_ORIGIN,
    ).features
    const areas = features.filter((f) => f.properties.kind === 'area')
    expect(areas).toHaveLength(1)
    const area = areas[0]
    if (area?.geometry.type !== 'Polygon') throw new Error('Missing area')
    const outer = local(area.geometry.coordinates[0] ?? [])
    expect(ringAreaM2(outer.slice(0, -1))).toBeCloseTo(52 * 12 + 6 * 50, 1)
    expect(features.filter((f) => f.properties.kind === 'section')).toHaveLength(6)
  })
  it('is empty without strips', () => {
    expect(roadStripFeatures([], TEST_ORIGIN).features).toEqual([])
  })
})

describe('visible strips', () => {
  const plot = inputFor()
  const road = plot.roads[0]
  if (!road) throw new Error('Missing road')
  const strips = [strip(road.key, 12, 'south')]
  it('shows the strips for the current roads', () => {
    expect(visibleStrips(strips, plot, plot)).toEqual(strips)
  })
  it('drops a removed road at once, even when an older result still has it', () => {
    expect(visibleStrips(strips, plot, { ...plot, roads: [] })).toEqual([])
  })
  it('drops every strip when the plot is deleted', () => {
    expect(visibleStrips(strips, plot, null)).toEqual([])
  })
  it('keeps the last strips while a reshaped plot waits for its result', () => {
    const moved = { ...plot, ring: plot.ring.map(([lng, lat]): LngLat => [lng, lat + 0.00001]) }
    expect(visibleStrips(strips, plot, { ...moved, roads: [] })).toEqual(strips)
  })
  it('uses the width from the result, so the latest result wins', () => {
    const wider = [strip(road.key, 18, 'south')]
    expect(visibleStrips(wider, plot, plot)[0]?.widthM).toBe(18)
  })
})
