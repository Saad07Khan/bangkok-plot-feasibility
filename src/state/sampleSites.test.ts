import { expect, it } from 'vitest'
import { plotFixtures } from '../fixtures/plots'
import { preparePlot } from '../geometry/plot'
import { polygonArea } from '../geometry/polygons'
import { project } from '../geometry/projection'
import { plotZone } from '../geometry/zone-membership'
import { ZONE_LOOKUP } from '../map/zoneAreas'
import { placeSample, SAMPLE_SITES } from './sampleSites'
import { loadSample } from './samples'
import { createAppStore } from './store'

it.each(plotFixtures)('places sample $id wholly inside ย.10 facing its street', (fixture) => {
  const store = createAppStore()
  const placed = placeSample(fixture)
  loadSample(store, placed.fixture, placed.centre)
  const plot = store.getState().plot
  if (!plot) throw new Error('Missing sample')
  expect(plotZone(plot.ring, ZONE_LOOKUP).kind).toBe('inside')
  const prepared = preparePlot(plot)
  expect(prepared.issues).toEqual([])
  expect(polygonArea([{ outer: prepared.ring, holes: [] }])).toBeCloseTo(fixture.areaM2, 2)
  const [a, b] = [plot.ring[0], plot.ring[1]]
  if (!a || !b) throw new Error('Missing road edge')
  const edge = project(b, a)
  const angleDeg = (Math.atan2(edge.y, edge.x) * 180) / Math.PI
  expect(angleDeg).toBeCloseTo(SAMPLE_SITES[fixture.id].roadAngleDeg, 1)
})
