// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { GeoJSONStoreFeatures, TerraDrawEventListeners } from 'terra-draw'
import { appStore } from '../state/store'
import { createDrawing, ringFromGeoJSON, validatePlot } from './draw'
import { edgeKey } from '../geometry/plot'

const fake = vi.hoisted(() => ({
  start: vi.fn(),
  stop: vi.fn(),
  setMode: vi.fn(),
  selectFeature: vi.fn(),
  removeFeatures: vi.fn(),
  features: [] as GeoJSONStoreFeatures[],
  change: undefined as TerraDrawEventListeners['change'] | undefined,
  finish: undefined as TerraDrawEventListeners['finish'] | undefined,
  mode: 'polygon',
}))
vi.mock('terra-draw', async (original) => ({
  ...(await original<typeof import('terra-draw')>()),
  TerraDraw: class {
    start = fake.start
    stop = fake.stop
    setMode = (mode: string) => {
      fake.mode = mode
      fake.setMode(mode)
    }
    getMode = () => fake.mode
    selectFeature = fake.selectFeature
    getSnapshot = () => fake.features
    getSnapshotFeature = (id: string | number) => fake.features.find((feature) => feature.id === id)
    removeFeatures = (ids: (string | number)[]) => {
      fake.removeFeatures(ids)
      fake.features = fake.features.filter((feature) => !ids.includes(feature.id ?? ''))
    }
    on(
      event: string,
      callback: TerraDrawEventListeners['change'] & TerraDrawEventListeners['finish'],
    ) {
      if (event === 'change') fake.change = callback
      if (event === 'finish') fake.finish = callback
    }
    off() {}
  },
}))
vi.mock('terra-draw-maplibre-gl-adapter', () => ({ TerraDrawMapLibreGLAdapter: class {} }))

const coordinates = [
  [100.56, 13.73],
  [100.561, 13.73],
  [100.561, 13.731],
  [100.56, 13.731],
  [100.56, 13.73],
]
function polygon(id = 'plot'): GeoJSONStoreFeatures {
  return {
    type: 'Feature',
    id,
    properties: { mode: 'polygon' },
    geometry: { type: 'Polygon', coordinates: [coordinates] },
  }
}
// The adapter is mocked; map lifecycle is the only map surface drawing uses here.
function fakeMap() {
  const listeners = new Set<() => void>()
  const map = {
    loaded: () => false,
    on: (_event: string, callback: () => void) => listeners.add(callback),
    off: (_event: string, callback: () => void) => listeners.delete(callback),
  }
  return { map, load: () => listeners.forEach((callback) => callback()), listeners }
}
function mountDrawing(map: ReturnType<typeof fakeMap>['map']) {
  // A real MapLibre map requires WebGL, so this test supplies only the consumed interface.
  return createDrawing(map, { onValidation: vi.fn() })
}

beforeEach(() => {
  appStore.getState().setPlot(null)
  fake.features = []
  vi.clearAllMocks()
})

describe('drawing boundary', () => {
  it('drops the closing coordinate and parses malformed GeoJSON without casts', () => {
    expect(ringFromGeoJSON(polygon())).toEqual(coordinates.slice(0, -1))
    expect(ringFromGeoJSON({ geometry: { type: 'Polygon', coordinates: [[[NaN, 1]]] } })).toBeNull()
    expect(ringFromGeoJSON({ geometry: { type: 'LineString', coordinates } })).toBeNull()
  })
  it('starts after load, writes every plot change to the store, and stops', () => {
    const map = fakeMap()
    const drawing = mountDrawing(map.map)
    expect(fake.start).not.toHaveBeenCalled()
    map.load()
    expect(fake.start).toHaveBeenCalledOnce()
    fake.features = [polygon()]
    fake.change?.(['plot'], 'update')
    expect(appStore.getState().plot?.ring).toEqual(coordinates.slice(0, -1))
    drawing.teardown()
    expect(fake.stop).toHaveBeenCalledOnce()
    expect(map.listeners.size).toBe(0)
  })
  it('cancels a pending load on teardown', () => {
    const map = fakeMap()
    const drawing = mountDrawing(map.map)
    drawing.teardown()
    map.load()
    expect(fake.start).not.toHaveBeenCalled()
  })
  it('replaces the previous plot on finish and clears its roads', () => {
    const map = fakeMap()
    mountDrawing(map.map)
    map.load()
    fake.features = [polygon()]
    fake.change?.(['plot'], 'create')
    const ring = appStore.getState().plot?.ring ?? []
    const a = ring[0]
    const b = ring[1]
    if (!a || !b) throw new Error('Missing test edge')
    appStore.getState().setRoad(edgeKey(a, b), 12)
    fake.features.push(polygon('replacement'))
    fake.finish?.('replacement', { mode: 'polygon', action: 'draw' })
    expect(fake.removeFeatures).toHaveBeenCalledWith(['plot'])
    expect(appStore.getState().plot?.roads).toEqual([])
    expect(fake.setMode).toHaveBeenLastCalledWith('select')
    expect(fake.selectFeature).toHaveBeenCalledWith('replacement')
  })
  it('reports a finished plot so the app can switch to editing', () => {
    const map = fakeMap()
    const onFinish = vi.fn()
    createDrawing(map.map, { onValidation: vi.fn(), onFinish })
    map.load()
    fake.features = [polygon()]
    fake.finish?.('plot', { mode: 'polygon', action: 'draw' })
    expect(onFinish).toHaveBeenCalledOnce()
  })
  it('clears the plot when the tracked polygon is deleted', () => {
    const map = fakeMap()
    mountDrawing(map.map)
    map.load()
    fake.features = [polygon()]
    fake.change?.(['plot'], 'create')
    fake.features = []
    fake.change?.(['plot'], 'delete')
    expect(appStore.getState().plot).toBeNull()
  })
  it('rejects self intersections and tiny finished polygons with a plain callback reason', () => {
    const onValidation = vi.fn()
    const invalid = polygon()
    invalid.geometry = {
      type: 'Polygon',
      coordinates: [
        [
          [0, 0],
          [0.001, 0.001],
          [0, 0.001],
          [0.001, 0],
          [0, 0],
        ],
      ],
    }
    expect(validatePlot(invalid, 'finish', onValidation).valid).toBe(false)
    expect(onValidation).toHaveBeenLastCalledWith(expect.stringMatching(/intersect/i))
    const tiny = polygon()
    tiny.geometry = {
      type: 'Polygon',
      coordinates: [
        [
          [100, 13],
          [100.00001, 13],
          [100.00001, 13.00001],
          [100, 13],
        ],
      ],
    }
    expect(validatePlot(tiny, 'finish', onValidation).valid).toBe(false)
    expect(onValidation).toHaveBeenLastCalledWith(expect.stringContaining('50'))
    expect(validatePlot(polygon(), 'finish', onValidation).valid).toBe(true)
    expect(onValidation).toHaveBeenLastCalledWith(null)
  })
})

it('publishes only coherent rings and road keys while splitting an edge', () => {
  const map = fakeMap()
  mountDrawing(map.map)
  map.load()
  fake.features = [polygon()]
  fake.change?.(['plot'], 'create')
  const ring = appStore.getState().plot?.ring ?? []
  const a = ring[0]
  const b = ring[1]
  if (!a || !b) throw new Error('Missing test edge')
  appStore.getState().setRoad(edgeKey(a, b), 12)
  const snapshots: boolean[] = []
  const unsubscribe = appStore.subscribe(({ plot }) => {
    snapshots.push(
      plot?.roads.every((road) =>
        plot.ring.some((point, index) => {
          const next = plot.ring[(index + 1) % plot.ring.length]
          return next && edgeKey(point, next) === road.key
        }),
      ) ?? false,
    )
  })
  const feature = polygon()
  feature.geometry = {
    type: 'Polygon',
    coordinates: [[coordinates[0] ?? [], [100.5605, 13.73], ...coordinates.slice(1)]],
  }
  fake.features = [feature]
  fake.change?.(['plot'], 'update')
  unsubscribe()
  expect(appStore.getState().plot?.roads).toHaveLength(2)
  expect(snapshots.length).toBeGreaterThan(0)
  expect(snapshots.every(Boolean)).toBe(true)
})
