// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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
  select: undefined as TerraDrawEventListeners['select'] | undefined,
  deselect: undefined as TerraDrawEventListeners['deselect'] | undefined,
  modes: [] as string[],
  rejectAdd: false,
}))
vi.mock('terra-draw', async (original) => ({
  ...(await original<typeof import('terra-draw')>()),
  TerraDraw: class {
    constructor(options: { modes: { mode: string }[] }) {
      fake.modes = options.modes.map((mode) => mode.mode)
    }
    addFeatures = (features: GeoJSONStoreFeatures[]) => {
      if (fake.rejectAdd) return features.map((feature) => ({ id: feature.id, valid: false }))
      fake.features.push(...features)
      return features.map((feature) => ({ id: feature.id, valid: true }))
    }
    deselectFeature = (id: string | number) => fake.deselect?.(id)
    start = fake.start
    stop = fake.stop
    setMode = (mode: string) => {
      fake.mode = mode
      fake.setMode(mode)
    }
    getMode = () => fake.mode
    selectFeature = (id: string | number) => {
      fake.selectFeature(id)
      fake.select?.(id)
    }
    getSnapshot = () => fake.features
    getSnapshotFeature = (id: string | number) => fake.features.find((feature) => feature.id === id)
    removeFeatures = (ids: (string | number)[]) => {
      fake.removeFeatures(ids)
      fake.features = fake.features.filter((feature) => !ids.includes(feature.id ?? ''))
    }
    on(
      event: string,
      callback: TerraDrawEventListeners['change'] &
        TerraDrawEventListeners['finish'] &
        TerraDrawEventListeners['select'],
    ) {
      if (event === 'change') fake.change = callback
      if (event === 'finish') fake.finish = callback
      if (event === 'select') fake.select = callback
      if (event === 'deselect') fake.deselect = callback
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
const controllers: ReturnType<typeof createDrawing>[] = []
afterEach(() => {
  controllers.splice(0).forEach((controller) => controller.teardown())
})
function mountDrawing(map: ReturnType<typeof fakeMap>['map']) {
  // A real MapLibre map requires WebGL, so this test supplies only the consumed interface.
  const controller = createDrawing(map, { onValidation: vi.fn() })
  controllers.push(controller)
  return controller
}

beforeEach(() => {
  appStore.setState({
    plot: null,
    overridesByConcept: {},
    pastPlots: [],
    futurePlots: [],
    historyRoadKey: null,
    selectedRoadKey: null,
  })
  fake.features = []
  fake.rejectAdd = false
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
    expect(appStore.getState().plot).toBeNull()
    fake.finish?.('plot', { mode: 'polygon', action: 'draw' })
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
    fake.finish?.('plot', { mode: 'polygon', action: 'draw' })
    const ring = appStore.getState().plot?.ring ?? []
    const a = ring[0]
    const b = ring[1]
    if (!a || !b) throw new Error('Missing test edge')
    appStore.getState().setRoad(edgeKey(a, b), 12)
    appStore.getState().setDesignOverride('low-rise', 'floorCount', 30)
    fake.features.push(polygon('replacement'))
    fake.finish?.('replacement', { mode: 'polygon', action: 'draw' })
    expect(appStore.getState().overridesByConcept).toEqual({})
    expect(fake.removeFeatures).toHaveBeenCalledWith(['plot'])
    expect(appStore.getState().plot?.roads).toEqual([])
    expect(fake.setMode).toHaveBeenLastCalledWith('select')
    expect(fake.selectFeature).toHaveBeenCalledWith('replacement')
  })
  it('reports a finished plot so the app can switch to editing', () => {
    const map = fakeMap()
    const onFinish = vi.fn()
    controllers.push(createDrawing(map.map, { onValidation: vi.fn(), onFinish }))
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
    fake.finish?.('plot', { mode: 'polygon', action: 'draw' })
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
  fake.finish?.('plot', { mode: 'polygon', action: 'draw' })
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

it.each(['rectangle', 'circle', 'freehand'])(
  'normalizes a finished %s into an editable polygon and restores it without feedback',
  (mode) => {
    const map = fakeMap()
    const drawing = mountDrawing(map.map)
    map.load()
    expect(fake.modes).toEqual(
      expect.arrayContaining(['polygon', 'rectangle', 'circle', 'freehand', 'select']),
    )
    const feature = polygon('shape')
    feature.properties.mode = mode
    fake.features = [feature]
    fake.finish?.('shape', { mode, action: 'draw' })
    expect(appStore.getState().plot?.ring).toEqual(coordinates.slice(0, -1))
    expect(fake.features.some((feature) => feature.properties.mode === 'polygon')).toBe(true)
    const historyLength = appStore.getState().pastPlots.length
    appStore.getState().undoPlot()
    expect(fake.features.filter((feature) => feature.geometry.type === 'Polygon')).toEqual([])
    appStore.getState().redoPlot()
    expect(fake.features.some((feature) => feature.properties.mode === 'polygon')).toBe(true)
    expect(appStore.getState().pastPlots).toHaveLength(historyLength)
    drawing.teardown()
  },
)

it('cancels an unfinished replacement on Escape or tool switch without history', () => {
  const map = fakeMap()
  const drawing = mountDrawing(map.map)
  map.load()
  fake.features = [polygon()]
  fake.finish?.('plot', { mode: 'polygon', action: 'draw' })
  const before = appStore.getState().plot
  const history = appStore.getState().pastPlots
  drawing.setMode('rectangle')
  const draft = polygon('draft')
  draft.properties.mode = 'rectangle'
  fake.features.push(draft)
  fake.change?.(['draft'], 'create')
  expect(appStore.getState().plot).toBe(before)
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  expect(fake.features.some((feature) => feature.id === 'draft')).toBe(false)
  expect(appStore.getState().plot).toBe(before)
  expect(appStore.getState().pastPlots).toBe(history)
  fake.features.push(draft)
  drawing.setMode('circle')
  expect(fake.features.some((feature) => feature.id === 'draft')).toBe(false)
  expect(appStore.getState().pastPlots).toBe(history)
})

it('commits a corner drag once and restores its road on undo', () => {
  const map = fakeMap()
  mountDrawing(map.map)
  map.load()
  fake.features = [polygon()]
  fake.finish?.('plot', { mode: 'polygon', action: 'draw' })
  const a = coordinates[0],
    b = coordinates[1]
  if (
    !a ||
    !b ||
    a[0] === undefined ||
    a[1] === undefined ||
    b[0] === undefined ||
    b[1] === undefined
  )
    throw new Error('Missing edge')
  const key = edgeKey([a[0], a[1]], [b[0], b[1]])
  appStore.getState().setRoad(key, 12)
  const old = appStore.getState().plot
  const count = appStore.getState().pastPlots.length
  const moved = polygon()
  moved.geometry = {
    type: 'Polygon',
    coordinates: [[[100.5599, 13.73], ...coordinates.slice(1, -1), [100.5599, 13.73]]],
  }
  fake.features = [moved]
  fake.change?.(['plot'], 'update')
  fake.change?.(['plot'], 'update')
  expect(appStore.getState().pastPlots).toHaveLength(count)
  fake.finish?.('plot', { mode: 'select', action: 'dragCoordinate' })
  expect(appStore.getState().pastPlots).toHaveLength(count + 1)
  expect(appStore.getState().plot?.roads).toHaveLength(1)
  appStore.getState().undoPlot()
  expect(appStore.getState().plot).toEqual(old)
})

it('rejects an invalid shape finish while keeping the previous plot', () => {
  const map = fakeMap()
  mountDrawing(map.map)
  map.load()
  fake.features = [polygon()]
  fake.finish?.('plot', { mode: 'polygon', action: 'draw' })
  const before = appStore.getState().plot
  const bad = polygon('bad')
  bad.geometry = {
    type: 'Polygon',
    coordinates: [
      [
        [100, 13],
        [100.000001, 13],
        [100, 13.000001],
        [100, 13],
      ],
    ],
  }
  bad.properties.mode = 'circle'
  fake.features.push(bad)
  fake.finish?.('bad', { mode: 'circle', action: 'draw' })
  expect(appStore.getState().plot).toBe(before)
})

it('surfaces polygon conversion failures without replacing the saved plot or hiding the error', () => {
  const map = fakeMap()
  const onValidation = vi.fn(),
    onFinish = vi.fn()
  const drawing = createDrawing(map.map, { onValidation, onFinish })
  controllers.push(drawing)
  map.load()
  fake.features = [polygon()]
  fake.finish?.('plot', { mode: 'polygon', action: 'draw' })
  const before = appStore.getState().plot
  drawing.setMode('rectangle')
  const draft = polygon('draft')
  draft.properties.mode = 'rectangle'
  fake.features.push(draft)
  fake.rejectAdd = true
  onFinish.mockClear()
  fake.finish?.('draft', { mode: 'rectangle', action: 'draw' })
  expect(appStore.getState().plot).toBe(before)
  expect(onValidation).toHaveBeenLastCalledWith(expect.stringContaining('could not'))
  expect(fake.mode).toBe('rectangle')
  expect(onFinish).not.toHaveBeenCalled()
})

it('simplifies freehand sides before saving and normalizing the plot', () => {
  const map = fakeMap()
  mountDrawing(map.map)
  map.load()
  const feature = polygon('stroke')
  feature.properties.mode = 'freehand'
  feature.geometry = {
    type: 'Polygon',
    coordinates: [
      [coordinates[0] ?? [], [100.5602, 13.730001], [100.5604, 13.729999], ...coordinates.slice(1)],
    ],
  }
  fake.features = [feature]
  fake.finish?.('stroke', { mode: 'freehand', action: 'draw' })
  expect(appStore.getState().plot?.ring).toHaveLength(4)
})
