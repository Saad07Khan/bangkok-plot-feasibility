// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { TerraDrawExtend, TerraDrawMouseEvent } from 'terra-draw'
import { appStore } from '../state/store'
import { edgeKey } from '../geometry/plot'
import { nearestEdge } from './edges'
import { createDrawing } from './draw'
import { attachEdgePicking, type PickMap } from './edgePicking'
import { CIRCLE_SEGMENTS } from './drawingModes'

const fake = vi.hoisted(() => ({
  callbacks: undefined as TerraDrawExtend.TerraDrawCallbacks | undefined,
}))
const scale = (2 ** 16 * 512) / 360
vi.mock('terra-draw-maplibre-gl-adapter', () => ({
  TerraDrawMapLibreGLAdapter: class {
    project = (lng: number, lat: number) => ({
      x: (lng - 100.56) * scale,
      y: (13.73 - lat) * scale,
    })
    unproject = (x: number, y: number) => ({ lng: x / scale + 100.56, lat: 13.73 - y / scale })
    setCursor() {}
    setDoubleClickToZoom() {}
    getLngLatFromEvent() {
      return null
    }
    getMapEventElement() {
      return document.body
    }
    getCoordinatePrecision() {
      return 7
    }
    register(callbacks: TerraDrawExtend.TerraDrawCallbacks) {
      fake.callbacks = callbacks
    }
    unregister() {
      fake.callbacks = undefined
    }
    clear() {}
    render() {}
  },
}))

let drawing: ReturnType<typeof createDrawing>
const onValidation = vi.fn()
const event = (x: number, y: number): TerraDrawMouseEvent => ({
  lng: Number((100.56 + x / scale).toFixed(7)),
  lat: Number((13.73 - y / scale).toFixed(7)),
  containerX: x,
  containerY: y,
  button: 'left',
  heldKeys: [],
  isContextMenu: false,
})
const click = (x: number, y: number) => fake.callbacks?.onClick(event(x, y))
const move = (x: number, y: number) => fake.callbacks?.onMouseMove(event(x, y))

beforeEach(() => {
  appStore.setState({
    plot: null,
    pastPlots: [],
    futurePlots: [],
    selectedRoadKey: null,
    historyRoadKey: null,
  })
  onValidation.mockClear()
  drawing = createDrawing({ loaded: () => true, on() {}, off() {} }, { onValidation })
})
afterEach(() => drawing.teardown())

it.each(['rectangle', 'circle', 'freehand'] as const)(
  'draws a real %s, normalizes its mode, and exposes stable road edges',
  (mode) => {
    drawing.setMode(mode)
    click(0, 0)
    move(100, 0)
    if (mode === 'freehand') {
      move(100, 100)
      move(0, 100)
    } else if (mode === 'rectangle') move(100, 100)
    click(100, 100)
    const plot = appStore.getState().plot
    expect(plot).not.toBeNull()
    expect(drawing.draw?.getMode()).toBe('select')
    expect(
      drawing.draw?.getSnapshot().filter((feature) => feature.geometry.type === 'Polygon'),
    ).toHaveLength(1)
    expect(
      drawing.draw?.getSnapshot().find((feature) => feature.geometry.type === 'Polygon')?.properties
        .mode,
    ).toBe('polygon')
    if (!plot) throw new Error('Expected finished plot')
    expect(new Set(plot.ring.map((point) => point.join(','))).size).toBe(plot.ring.length)
    if (mode === 'circle') expect(plot.ring).toHaveLength(CIRCLE_SEGMENTS)
    const a = plot.ring[0],
      b = plot.ring[1]
    if (!a || !b) throw new Error('Expected edge')
    const project = ([lng, lat]: readonly [number, number]) => ({
      x: (lng - 100.56) * scale,
      y: (13.73 - lat) * scale,
    })
    const pa = project(a),
      pb = project(b)
    expect(
      nearestEdge({ project }, plot.ring, { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 }),
    ).toBe(edgeKey(a, b))
    if (mode === 'circle') expect(Math.hypot(pa.x - pb.x, pa.y - pb.y)).toBeGreaterThan(12)
    appStore.getState().setRoad(edgeKey(a, b), 12)
    const old = appStore.getState().plot
    const history = appStore.getState().pastPlots.length
    const target = event(pa.x - 20, pa.y - 20)
    fake.callbacks?.onDragStart(event(pa.x, pa.y), () => {})
    fake.callbacks?.onDrag(target, () => {})
    fake.callbacks?.onDragEnd(target, () => {})
    expect(appStore.getState().plot?.ring).not.toEqual(old?.ring)
    expect(appStore.getState().plot?.roads).toHaveLength(1)
    expect(appStore.getState().pastPlots).toHaveLength(history + 1)
    appStore.getState().undoPlot()
    expect(appStore.getState().plot).toEqual(old)
  },
)

it.each(['rectangle', 'circle'] as const)(
  'rejects a tiny real %s and keeps the previous plot and roads',
  (mode) => {
    const old = {
      ring: [
        [100.56, 13.73],
        [100.561, 13.73],
        [100.561, 13.731],
      ] as const,
      roads: [{ key: 'old', widthM: 12 }],
    }
    appStore.getState().commitPlot(old)
    const history = appStore.getState().pastPlots
    drawing.setMode(mode)
    click(0, 0)
    move(1, 1)
    click(1, 1)
    expect(appStore.getState().plot).toEqual(old)
    expect(appStore.getState().pastPlots).toBe(history)
    expect(onValidation).toHaveBeenCalledWith(expect.stringContaining('50'))
  },
)

it('rejects a real crossing freehand stroke and preserves the previous plot', () => {
  appStore.getState().commitPlot({
    ring: [
      [100.56, 13.73],
      [100.561, 13.73],
      [100.561, 13.731],
    ],
    roads: [],
  })
  const old = appStore.getState().plot
  drawing.setMode('freehand')
  click(0, 0)
  move(100, 100)
  move(0, 100)
  move(100, 0)
  click(100, 0)
  expect(appStore.getState().plot).toBe(old)
  expect(onValidation).toHaveBeenCalledWith(expect.stringMatching(/intersect/i))
})

it('draws a real polygon and keeps exactly one plot through replacement, cancellation and history', () => {
  click(0, 0)
  move(100, 0)
  click(100, 0)
  move(100, 100)
  click(100, 100)
  move(0, 0)
  click(0, 0)
  expect(drawing.draw?.getMode()).toBe('select')
  const old = appStore.getState().plot
  drawing.setMode('rectangle')
  click(20, 20)
  move(120, 120)
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  expect(appStore.getState().plot).toBe(old)
  expect(
    drawing.draw?.getSnapshot().filter((feature) => feature.geometry.type === 'Polygon'),
  ).toHaveLength(1)
  drawing.setMode('rectangle')
  click(20, 20)
  move(120, 120)
  click(120, 120)
  expect(appStore.getState().pastPlots).toHaveLength(2)
  document.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true }),
  )
  expect(appStore.getState().plot).toBeNull()
  expect(drawing.draw?.getMode()).toBe('polygon')
  document.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true }),
  )
  expect(drawing.draw?.getMode()).toBe('select')
  appStore.getState().undoPlot()
  expect(appStore.getState().plot).toEqual(old)
  appStore.getState().redoPlot()
  appStore.getState().redoPlot()
  expect(appStore.getState().plot).toBeNull()
})

it('records midpoint insertion and coordinate deletion as separate undoable edits', () => {
  drawing.setMode('rectangle')
  click(0, 0)
  move(100, 100)
  click(100, 100)
  const original = appStore.getState().plot
  const before = appStore.getState().pastPlots.length
  move(0, 50)
  fake.callbacks?.onDragStart(event(0, 50), () => {})
  fake.callbacks?.onDragEnd(event(0, 50), () => {})
  expect(appStore.getState().plot?.ring).toHaveLength(5)
  expect(appStore.getState().pastPlots).toHaveLength(before + 1)
  fake.callbacks?.onClick({ ...event(0, 50), button: 'right', isContextMenu: true })
  expect(appStore.getState().plot?.ring).toHaveLength(4)
  expect(appStore.getState().pastPlots).toHaveLength(before + 2)
  appStore.getState().undoPlot()
  expect(appStore.getState().plot?.ring).toHaveLength(5)
  appStore.getState().undoPlot()
  expect(appStore.getState().plot).toEqual(original)
})

it('keeps a finished polygon editable: clicking a corner does not start a new plot', async () => {
  drawing.setMode('polygon')
  for (const [x, y] of [
    [0, 0],
    [100, 0],
    [100, 100],
    [0, 100],
    [0, 0],
  ] as const) {
    move(x, y)
    click(x, y)
  }
  expect(drawing.draw?.getMode()).toBe('select')
  const old = appStore.getState().plot
  click(100, 0)
  await Promise.resolve()
  expect(drawing.draw?.getMode()).toBe('select')
  fake.callbacks?.onDragStart(event(100, 0), () => {})
  fake.callbacks?.onDrag(event(130, -20), () => {})
  fake.callbacks?.onDragEnd(event(130, -20), () => {})
  expect(drawing.draw?.getMode()).toBe('select')
  expect(appStore.getState().plot?.ring).not.toEqual(old?.ring)
})

it('leaves an edge intact when clicking beyond the midpoint dot reach', () => {
  drawing.setMode('rectangle')
  click(0, 0)
  move(100, 100)
  click(100, 100)
  click(0, 25)
  expect(appStore.getState().plot?.ring).toHaveLength(4)
})

it('picks an edge at its midpoint after real drawing handles run, without editing the ring', () => {
  drawing.setMode('rectangle')
  click(0, 0)
  move(100, 100)
  click(100, 100)
  const listeners = new Map<string, (event: { point: { x: number; y: number } }) => void>()
  const map: PickMap = {
    project: ([lng, lat]) => ({ x: (lng - 100.56) * scale, y: (13.73 - lat) * scale }),
    getCanvas: () => ({ style: { cursor: '' } }),
    on: (type, listener) => listeners.set(type, listener),
    off: (type) => listeners.delete(type),
  }
  const picked = vi.fn()
  const picking = attachEdgePicking(map, appStore, {
    canPick: () => true,
    onHover() {},
    onPick: picked,
  })
  const original = appStore.getState().plot
  const history = appStore.getState().pastPlots.length
  const at = { point: { x: 0, y: 50 } }
  listeners.get('mousedown')?.(at)
  click(0, 50)
  listeners.get('click')?.(at)
  expect(appStore.getState().plot?.ring).toBe(original?.ring)
  expect(appStore.getState().pastPlots).toHaveLength(history + 1)
  expect(picked).toHaveBeenCalledOnce()
  expect(appStore.getState().selectedRoadKey).toBe(appStore.getState().plot?.roads[0]?.key)
  picking.detach()
})

it('retains outside-click reselection, corner dragging and select-mode restoration', async () => {
  drawing.setMode('rectangle')
  click(0, 0)
  move(100, 100)
  click(100, 100)
  const deselected = vi.fn()
  drawing.draw?.on('deselect', deselected)
  click(200, 200)
  expect(deselected).toHaveBeenCalledOnce()
  await Promise.resolve()
  click(100, 0)
  await Promise.resolve()
  const old = appStore.getState().plot
  move(100, 0)
  fake.callbacks?.onDragStart(event(100, 0), () => {})
  fake.callbacks?.onDrag(event(120, -20), () => {})
  fake.callbacks?.onDragEnd(event(120, -20), () => {})
  expect(appStore.getState().plot?.ring).not.toEqual(old?.ring)
  drawing.setMode('polygon')
  drawing.setMode('select')
  const restored = appStore.getState().plot
  click(0, 50)
  expect(appStore.getState().plot?.ring).toBe(restored?.ring)
})
