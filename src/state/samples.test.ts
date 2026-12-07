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
    const lngs = plot.ring.map((p) => p[0]),
      lats = plot.ring.map((p) => p[1])
    expect((Math.min(...lngs) + Math.max(...lngs)) / 2).toBeCloseTo(100.6, 8)
    expect((Math.min(...lats) + Math.max(...lats)) / 2).toBeCloseTo(13.8, 8)
    const prepared = preparePlot(plot)
    expect(prepared.issues).toEqual([])
    expect(polygonArea([{ outer: prepared.ring, holes: [] }])).toBeCloseTo(fixture.areaM2, 2)
    expect(
      prepared.edges
        .filter((e) => e.widthM !== null)
        .map((e) => e.widthM)
        .sort(),
    ).toEqual(fixture.roads.map((r) => r.widthM).sort())
    expect(store.getState().sampleId).toBe(fixture.id)
    expect(store.getState().buildingType).toBe(fixture.buildingType)
    expect(store.getState().pastPlots).toHaveLength(1)
    store.getState().undoPlot()
    expect(store.getState().plot).toBeNull()
    store.getState().redoPlot()
    expect(store.getState().plot).toEqual(plot)
  },
)

it('replacing a plot with a sample restores the old ring and roads on Undo', () => {
  const store = createAppStore()
  const first = plotFixtures[0],
    last = plotFixtures.at(-1)
  if (!first || !last) throw new Error('Missing samples')
  loadSample(store, first, [100.6, 13.8])
  const original = store.getState().plot
  loadSample(store, last, [100.7, 13.9])
  expect(store.getState().pastPlots).toHaveLength(2)
  store.getState().undoPlot()
  expect(store.getState().plot).toEqual(original)
  expect(store.getState().buildingType).toBe(last.buildingType)
})

it('publishes sample provenance with the plot and clears it only for genuine plot edits', () => {
  const store = createAppStore()
  const fixture = plotFixtures[0]
  if (!fixture) throw new Error('Missing sample')
  const snapshots: { plot: unknown; sampleId: unknown }[] = []
  store.subscribe((state) => snapshots.push({ plot: state.plot, sampleId: state.sampleId }))
  loadSample(store, fixture, [100.6, 13.8])
  expect(
    snapshots
      .filter((state) => state.plot !== null)
      .every((state) => state.sampleId === fixture.id),
  ).toBe(true)
  const plot = store.getState().plot
  if (!plot) throw new Error('Missing plot')
  store.getState().selectRoad(plot.roads[0]?.key ?? null)
  store.getState().selectDesign('tower')
  store.getState().setDesignOverride('tower', 'floorCount', 8)
  store.getState().setBuildingType('house')
  store.getState().beginRequest()
  store.getState().setPlot({ ...plot })
  store.getState().commitPlot({ ...plot })
  expect(store.getState().sampleId).toBe(fixture.id)
  const road = plot.roads[0]
  if (!road) throw new Error('Missing road')
  store.getState().setRoad(road.key, road.widthM)
  expect(store.getState().sampleId).toBe(fixture.id)
  store.getState().setRoad(road.key, road.widthM + 1)
  expect(store.getState().sampleId).toBeNull()
  store.getState().undoPlot()
  expect(store.getState().sampleId).toBeNull()
  store.getState().redoPlot()
  expect(store.getState().sampleId).toBeNull()
})

it.each(['ring', 'remove-road', 'delete', 'redraw'] as const)(
  'clears sample provenance on %s',
  (edit) => {
    const store = createAppStore()
    const fixture = plotFixtures[0]
    if (!fixture) throw new Error('Missing sample')
    loadSample(store, fixture, [100.6, 13.8])
    const plot = store.getState().plot
    if (!plot) throw new Error('Missing plot')
    if (edit === 'ring')
      store.getState().setRing(plot.ring.map(([lng, lat]) => [lng + 0.0001, lat]))
    else if (edit === 'remove-road') store.getState().removeRoad(plot.roads[0]?.key ?? '')
    else if (edit === 'delete') store.getState().deletePlot()
    else store.getState().commitPlot({ ring: plot.ring, roads: [] })
    expect(store.getState().sampleId).toBeNull()
    store.getState().undoPlot()
    expect(store.getState().sampleId).toBeNull()
  },
)
