import { unproject } from '../geometry/projection'
import { inputFor } from '../geometry/test-plots'
import { plotFixtures } from '../fixtures/plots'
import { loadSample } from '../state/samples'
import { createAppStore } from '../state/store'
import type { LngLat } from '../types/geometry'
import { attachContextBuildings, buildingsInside, HIDE_DELAY_MS } from './contextBuildings'
import { BUILDING_LAYER, fakeMap } from './testing/fakeMap'
import { TEST_ORIGIN } from './testing/projector'

const square = (x: number, y: number, size: number): LngLat[] =>
  [
    { x, y },
    { x: x + size, y },
    { x: x + size, y: y + size },
    { x, y: y + size },
  ].map((p) => unproject(p, TEST_ORIGIN))

const plotRing = [
  { x: 0, y: 0 },
  { x: 40, y: 0 },
  { x: 40, y: 50 },
  { x: 0, y: 50 },
]

function setup() {
  vi.useFakeTimers()
  const store = createAppStore()
  const fake = fakeMap()
  fake.reloadStyle([BUILDING_LAYER])
  fake.buildings.push({ id: 1, ring: square(10, 10, 8) }, { id: 2, ring: square(60, 10, 8) })
  const detach = attachContextBuildings(fake.map, store)
  return { store, fake, detach }
}
const hidden = (filter: unknown) => JSON.stringify(filter)

afterEach(() => vi.useRealTimers())

describe('surrounding buildings', () => {
  it('hides the buildings inside the plot and keeps the others', () => {
    const { store, fake } = setup()
    store.getState().commitPlot(inputFor(plotRing))
    vi.advanceTimersByTime(HIDE_DELAY_MS)
    const filter = hidden(fake.filter('building-3d'))
    expect(filter).toContain('["literal",[1]]')
    expect(filter).toContain('hide_3d')
  })

  it('brings them back when the plot moves away or is deleted', () => {
    const { store, fake } = setup()
    store.getState().commitPlot(inputFor(plotRing))
    vi.advanceTimersByTime(HIDE_DELAY_MS)
    store.getState().setPlot(inputFor(plotRing.map((p) => ({ x: p.x + 55, y: p.y }))))
    vi.advanceTimersByTime(HIDE_DELAY_MS)
    expect(hidden(fake.filter('building-3d'))).toContain('["literal",[2]]')
    store.getState().deletePlot()
    vi.advanceTimersByTime(HIDE_DELAY_MS)
    expect(fake.filter('building-3d')).toEqual(['!', ['has', 'hide_3d']])
  })

  it('waits for a drag to settle before querying tiles', () => {
    const { store, fake } = setup()
    for (let i = 0; i < 20; i++)
      store.getState().setPlot(inputFor(plotRing.map((p) => ({ x: p.x + i, y: p.y }))))
    vi.advanceTimersByTime(HIDE_DELAY_MS)
    expect(fake.map.querySourceFeatures).toHaveBeenCalledTimes(1)
  })

  it('rechecks when building tiles load', () => {
    const { store, fake } = setup()
    store.getState().commitPlot(inputFor(plotRing))
    vi.advanceTimersByTime(HIDE_DELAY_MS)
    fake.buildings.push({ id: 3, ring: square(20, 30, 5) })
    fake.fire('sourcedata', { sourceId: 'openmaptiles', isSourceLoaded: true })
    vi.advanceTimersByTime(HIDE_DELAY_MS)
    expect(hidden(fake.filter('building-3d'))).toContain('["literal",[1,3]]')
  })

  it('shows and hides the building layer from the layer switch without touching results', () => {
    const { store, fake } = setup()
    store.getState().setLayerVisible('context', false)
    expect(fake.visibility('building-3d')).toBe('none')
    store.getState().setLayerVisible('context', true)
    expect(fake.visibility('building-3d')).toBe('visible')
  })

  it('reapplies the switch and the hiding after a style reload', () => {
    const { store, fake } = setup()
    store.getState().commitPlot(inputFor(plotRing))
    store.getState().setLayerVisible('context', false)
    fake.reloadStyle([BUILDING_LAYER])
    vi.advanceTimersByTime(HIDE_DELAY_MS)
    expect(fake.visibility('building-3d')).toBe('none')
    expect(hidden(fake.filter('building-3d'))).toContain('["literal",[1]]')
  })

  it('restores the style filter and removes its listeners and timer on teardown', () => {
    const { store, fake, detach } = setup()
    store.getState().commitPlot(inputFor(plotRing))
    vi.advanceTimersByTime(HIDE_DELAY_MS)
    store.getState().setPlot(inputFor(plotRing.map((p) => ({ x: p.x + 1, y: p.y }))))
    detach()
    vi.advanceTimersByTime(HIDE_DELAY_MS)
    expect(fake.listenerCount()).toBe(0)
    expect(fake.filter('building-3d')).toEqual(['!', ['has', 'hide_3d']])
  })
})

it('hides intersecting buildings even when their centre is outside, and all multipolygon pieces', () => {
  const plot = inputFor(plotRing)
  const feature = (id: string | number, rings: LngLat[][]) => ({
    id,
    geometry: { type: 'MultiPolygon', coordinates: rings.map((ring) => [[...ring, ring[0]]]) },
  })
  const features = [
    feature(1, [square(-30, 10, 35)]),
    feature('tile-building', [square(80, 80, 2), square(10, 10, 4)]),
    feature(3, [square(80, 80, 2)]),
  ]
  expect(buildingsInside(features, plot)).toEqual([1, 'tile-building'])
})

it('does not hide a building when the plot falls entirely in its courtyard', () => {
  const outer = square(-20, -20, 100)
  const hole = square(-1, -1, 55)
  expect(
    buildingsInside(
      [
        {
          id: 7,
          geometry: {
            type: 'Polygon',
            coordinates: [
              [...outer, outer[0]],
              [...hole, hole[0]],
            ],
          },
        },
      ],
      inputFor(plotRing),
    ),
  ).toEqual([])
})

it('hides buildings when a sample is loaded and restores them after moving or deletion', () => {
  const { store, fake } = setup()
  const sample = plotFixtures.find((fixture) => fixture.id === 'C')
  if (!sample) throw new Error('Missing sample')
  loadSample(store, sample, TEST_ORIGIN)
  vi.advanceTimersByTime(HIDE_DELAY_MS)
  expect(hidden(fake.filter('building-3d'))).toContain('["literal",[1]]')
  loadSample(store, sample, [TEST_ORIGIN[0] + 0.01, TEST_ORIGIN[1]])
  vi.advanceTimersByTime(HIDE_DELAY_MS)
  expect(fake.filter('building-3d')).toEqual(['!', ['has', 'hide_3d']])
  loadSample(store, sample, TEST_ORIGIN)
  vi.advanceTimersByTime(HIDE_DELAY_MS)
  store.getState().deletePlot()
  vi.advanceTimersByTime(HIDE_DELAY_MS)
  expect(fake.filter('building-3d')).toEqual(['!', ['has', 'hide_3d']])
})
