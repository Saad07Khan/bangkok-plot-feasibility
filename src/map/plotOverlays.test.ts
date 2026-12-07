import { run } from '../worker/engine'
import { inputFor } from '../geometry/test-plots'
import { createAppStore } from '../state/store'
import type { EngineOk, RoadStrip } from '../types/engine'
import { attachPlotOverlays, LABEL_LAYER_ID, PLOT_OVERLAY_LAYER_IDS } from './plotOverlays'
import { BUILDING_LAYER, fakeMap } from './testing/fakeMap'
import { TEST_ORIGIN } from './testing/projector'

const rect = [
  { x: 0, y: 0 },
  { x: 40, y: 0 },
  { x: 40, y: 50 },
  { x: 0, y: 50 },
]

function setup() {
  const store = createAppStore()
  const fake = fakeMap()
  fake.reloadStyle([BUILDING_LAYER])
  const overlays = attachPlotOverlays(fake.map, store)
  return { store, fake, overlays }
}

function features(data: unknown): Record<string, unknown>[] {
  if (typeof data !== 'object' || data === null || !('features' in data)) return []
  if (!Array.isArray(data.features)) return []
  return data.features.map((f: unknown) =>
    typeof f === 'object' && f !== null && 'properties' in f && typeof f.properties === 'object'
      ? { ...f.properties }
      : {},
  )
}
const texts = (data: unknown) => features(data).map((p) => p.text)

function strip(key: string, widthM: number): RoadStrip {
  return {
    key,
    widthM,
    strip: [
      { x: 0, y: -widthM },
      { x: 40, y: -widthM },
      { x: 40, y: 0 },
      { x: 0, y: 0 },
    ],
    centreline: [
      [
        { x: 0, y: -widthM / 2 },
        { x: 40, y: -widthM / 2 },
      ],
    ],
  }
}

function okWith(store: ReturnType<typeof createAppStore>, roads: readonly RoadStrip[]) {
  const id = store.getState().beginRequest()
  const result: EngineOk = {
    id,
    kind: 'ok',
    setbacks: { band: [], labels: [] },
    origin: TEST_ORIGIN,
    plotAreaM2: 2000,
    envelope: [],
    rules: [],
    designs: [],
    roads,
    notEvaluated: [],
    meshes: {
      outside: [],
      heightPlane: {
        positions: new Float32Array(),
        indices: new Uint32Array(),
        edges: new Float32Array(),
      },
      envelope: {
        positions: new Float32Array(),
        indices: new Uint32Array(),
        edges: new Float32Array(),
      },
      designs: [],
    },
  }
  store.getState().applyResult(result)
}

describe('plot overlays', () => {
  it('adds labels, edges and strips under the 3D buildings and drawing layers', () => {
    const { fake } = setup()
    expect(fake.sourceIds()).toEqual(
      expect.arrayContaining(['plot-labels', 'plot-edges', 'road-strips']),
    )
    expect(fake.layerIds().indexOf('road-strip-fill')).toBeLessThan(
      fake.layerIds().indexOf('building-3d'),
    )
    const labels = fake.map.getLayer(LABEL_LAYER_ID)
    expect(labels && 'minzoom' in labels && labels.minzoom).toBe(15)
  })

  it('labels the plot live as it changes, with no React involved', () => {
    const { store, fake } = setup()
    const plot = inputFor(rect, 12)
    store.getState().commitPlot(plot)
    expect(texts(fake.data('plot-labels'))).toEqual(
      expect.arrayContaining([
        'Road A | 12.00 m wide | 40.00 m frontage',
        '50.00 m',
        '2,000.00 m²',
      ]),
    )
    store.getState().setPlot(inputFor([...rect.slice(0, 2), { x: 40, y: 60 }, { x: 0, y: 60 }], 12))
    expect(texts(fake.data('plot-labels'))).toContain('60.00 m')
  })

  it('marks road edges and the selected road for the edge layers', () => {
    const { store, fake } = setup()
    const plot = inputFor(rect, 12)
    store.getState().commitPlot(plot)
    store.getState().selectRoad(plot.roads[0]?.key ?? null)
    const edges = features(fake.data('plot-edges'))
    expect(edges).toHaveLength(4)
    expect(edges.filter((e) => e.road)).toEqual([
      { key: plot.roads[0]?.key, road: true, selected: true },
    ])
  })

  it('follows undo, redo and delete, and clears everything with the plot', () => {
    const { store, fake } = setup()
    store.getState().commitPlot(inputFor(rect, 12))
    okWith(store, [strip(store.getState().plot?.roads[0]?.key ?? '', 12)])
    expect(features(fake.data('road-strips')).length).toBeGreaterThan(0)
    store.getState().deletePlot()
    expect(features(fake.data('plot-labels'))).toEqual([])
    expect(features(fake.data('plot-edges'))).toEqual([])
    expect(features(fake.data('road-strips'))).toEqual([])
    store.getState().undoPlot()
    expect(texts(fake.data('plot-labels'))).toContain('2,000.00 m²')
    store.getState().redoPlot()
    expect(features(fake.data('plot-labels'))).toEqual([])
  })

  it('draws the strips of the latest result and drops a removed road at once', () => {
    const { store, fake } = setup()
    const plot = inputFor(rect, 12)
    const key = plot.roads[0]?.key ?? ''
    store.getState().commitPlot(plot)
    okWith(store, [strip(key, 12)])
    expect(texts(fake.data('road-strips'))).toContain('12.00 m road width')
    store.getState().setRoad(key, 18)
    expect(texts(fake.data('road-strips'))).toContain('12.00 m road width')
    okWith(store, [strip(key, 18)])
    expect(texts(fake.data('road-strips'))).toContain('18.00 m road width')
    expect(texts(fake.data('road-strips'))).not.toContain('12.00 m road width')
    store.getState().removeRoad(key)
    expect(features(fake.data('road-strips'))).toEqual([])
  })

  it('keeps the last strips through an invalid result', () => {
    const { store, fake } = setup()
    const plot = inputFor(rect, 12)
    store.getState().commitPlot(plot)
    okWith(store, [strip(plot.roads[0]?.key ?? '', 12)])
    const id = store.getState().beginRequest()
    store.getState().applyResult({ id, kind: 'invalid', issues: ['self-intersecting'] })
    expect(texts(fake.data('road-strips'))).toContain('12.00 m road width')
  })

  it('shows and hides measurements and strips from the layer switches only', () => {
    const { store, fake } = setup()
    store.getState().commitPlot(inputFor(rect, 12))
    const result = store.getState().result
    store.getState().setLayerVisible('labels', false)
    store.getState().setLayerVisible('roads', false)
    expect(fake.visibility(LABEL_LAYER_ID)).toBe('none')
    expect(fake.visibility('road-strip-fill')).toBe('none')
    expect(fake.visibility('plot-road-edges')).toBe('visible')
    expect(store.getState().result).toBe(result)
    store.getState().setLayerVisible('labels', true)
    expect(fake.visibility(LABEL_LAYER_ID)).toBe('visible')
  })

  it('highlights the hovered edge through the hover filter', () => {
    const { fake, overlays } = setup()
    overlays.setHover('k')
    expect(JSON.stringify(fake.filter('plot-edge-hover'))).toContain('"k"')
    overlays.setHover(null)
    expect(JSON.stringify(fake.filter('plot-edge-hover'))).not.toContain('"k"')
  })

  it('re-measures labels after the view moves and hides those longer than their edge', () => {
    const { store, fake } = setup()
    store.getState().commitPlot(inputFor(rect, 12))
    fake.map.project = (point) => ({ x: point[0] * 1e4, y: point[1] * 1e4 })
    fake.fire('moveend')
    expect(texts(fake.data('plot-labels'))).toEqual(['2,000.00 m²'])
  })

  it('re-measures labels after a window resize', () => {
    const { store, fake } = setup()
    store.getState().commitPlot(inputFor(rect, 12))
    fake.map.project = (point) => ({ x: point[0] * 1e4, y: point[1] * 1e4 })
    fake.fire('resize')
    expect(texts(fake.data('plot-labels'))).toEqual(['2,000.00 m²'])
  })

  it('adds everything back with the current data after a style reload', () => {
    const { store, fake } = setup()
    store.getState().commitPlot(inputFor(rect, 12))
    store.getState().setLayerVisible('labels', false)
    fake.reloadStyle([BUILDING_LAYER])
    expect(fake.layerIds()).toEqual(expect.arrayContaining([...PLOT_OVERLAY_LAYER_IDS]))
    expect(texts(fake.data('plot-labels'))).toContain('2,000.00 m²')
    expect(fake.visibility(LABEL_LAYER_ID)).toBe('none')
  })

  it('removes every layer, source and listener on teardown', () => {
    const { store, fake, overlays } = setup()
    const listeners = fake.listenerCount()
    overlays.detach()
    expect(fake.layerIds()).toEqual(['building-3d'])
    expect(fake.sourceIds()).toEqual([])
    expect(fake.listenerCount()).toBeLessThan(listeners)
    expect(fake.listenerCount()).toBe(0)
    store.getState().commitPlot(inputFor(rect, 12))
    expect(fake.sourceIds()).toEqual([])
  })

  it('keeps layers, sources and listeners flat over 100 edits', () => {
    const { store, fake } = setup()
    store.getState().commitPlot(inputFor(rect, 12))
    const counts = [fake.layerIds().length, fake.sourceIds().length, fake.listenerCount()]
    for (let i = 0; i < 100; i++)
      store
        .getState()
        .setPlot(inputFor([...rect.slice(0, 2), { x: 40, y: 50 + i }, { x: 0, y: 50 + i }], 12))
    expect([fake.layerIds().length, fake.sourceIds().length, fake.listenerCount()]).toEqual(counts)
  })
})

it('draws setbacks from each result, toggles them, restores them and clears on delete', () => {
  const { store, fake } = setup()
  const plot = inputFor(rect, 12)
  store.getState().commitPlot(plot)
  const id = store.getState().beginRequest()
  store.getState().applyResult(run({ id, plot, buildingType: 'house' }))
  expect(features(fake.data('plot-setbacks')).some((feature) => feature.kind === 'band')).toBe(true)
  expect(
    texts(fake.data('plot-setbacks')).some(
      (text) => typeof text === 'string' && text.includes('setback min '),
    ),
  ).toBe(true)
  const before = JSON.stringify(fake.data('plot-setbacks'))
  const key = plot.roads[0]?.key
  if (!key) throw new Error('Missing road')
  store.getState().setRoad(key, 2)
  const changed = store.getState().plot
  if (!changed) throw new Error('Missing plot')
  const nextId = store.getState().beginRequest()
  store.getState().applyResult(run({ id: nextId, plot: changed, buildingType: 'house' }))
  expect(JSON.stringify(fake.data('plot-setbacks'))).not.toBe(before)
  store.getState().setLayerVisible('setbacks', false)
  expect(fake.visibility('setback-line')).toBe('none')
  fake.reloadStyle([BUILDING_LAYER])
  expect(fake.visibility('setback-line')).toBe('none')
  store.getState().deletePlot()
  expect(features(fake.data('plot-setbacks'))).toEqual([])
})
