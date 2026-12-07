import { expect, it } from 'vitest'
import { plotFixtures } from '../fixtures/plots'
import { preparePlot } from '../geometry/plot'
import { polygonArea } from '../geometry/polygons'
import { loadSample } from './samples'
import { createAppStore } from './store'

it.each(plotFixtures)(
  'loads sample $id at the map centre with roads and type as one history entry',
  (fixture) => {
    const store = createAppStore()
    loadSample(store, fixture, [100.6, 13.8])
    const plot = store.getState().plot
    if (!plot) throw new Error('Missing sample')
    const prepared = preparePlot(plot)
    expect(prepared.issues).toEqual([])
    expect(polygonArea([{ outer: prepared.ring, holes: [] }])).toBeCloseTo(fixture.areaM2, 2)
    expect(
      prepared.edges
        .filter((e) => e.widthM !== null)
        .map((e) => e.widthM)
        .sort(),
    ).toEqual(fixture.roads.map((r) => r.widthM).sort())
    expect(store.getState().buildingType).toBe(fixture.buildingType)
    expect(store.getState().pastPlots).toHaveLength(1)
    store.getState().undoPlot()
    expect(store.getState().plot).toBeNull()
    store.getState().redoPlot()
    expect(store.getState().plot).toEqual(plot)
  },
)
