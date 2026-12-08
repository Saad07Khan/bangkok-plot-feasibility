// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { inputFor } from '../geometry/test-plots'
import { appStore } from '../state/store'
import { MapView } from './MapView'
import type { fakeMap as FakeMap } from './testing/fakeMap'

const fake = vi.hoisted(() => ({
  current: undefined as ReturnType<typeof FakeMap> | undefined,
  mapTeardown: vi.fn(),
  drawTeardown: vi.fn(),
  mode: 'select',
  setMode: vi.fn(),
  onValidation: undefined as ((reason: string | null) => void) | undefined,
  onFinish: undefined as (() => void) | undefined,
  onModeChange: undefined as ((mode: string) => void) | undefined,
}))
vi.mock('./map', async () => {
  const { fakeMap, BUILDING_LAYER } = await import('./testing/fakeMap')
  return {
    createMap: () => {
      const current = fakeMap()
      current.reloadStyle([BUILDING_LAYER])
      fake.current = current
      return { map: current.map, teardown: fake.mapTeardown }
    },
  }
})
vi.mock('./draw', () => ({
  createDrawing: (
    _map: unknown,
    options: {
      onValidation: (reason: string | null) => void
      onFinish?: () => void
      onModeChange?: (mode: string) => void
    },
  ) => {
    fake.onValidation = options.onValidation
    fake.onFinish = options.onFinish
    fake.onModeChange = options.onModeChange
    return {
      draw: { getMode: () => fake.mode },
      setMode: fake.setMode,
      teardown: fake.drawTeardown,
    }
  },
}))

const rect = [
  { x: 0, y: 0 },
  { x: 40, y: 0 },
  { x: 40, y: 50 },
  { x: 0, y: 50 },
]
const plot = { ...inputFor(rect), roads: [] }
const roadKey = inputFor(rect).roads[0]?.key
const onFirstEdge = { point: { x: 200, y: 3 }, originalEvent: { buttons: 0 } }
const map = () => {
  if (!fake.current) throw new Error('Map not created')
  return fake.current
}
const load = () => act(() => map().fire('load'))

beforeEach(() => {
  vi.clearAllMocks()
  fake.mode = 'select'
  appStore.setState({ plot, selectedRoadKey: null, result: null })
  appStore.getState().setLayerVisible('labels', true)
})
afterEach(cleanup)

it('marks a clicked edge as a 12 m road once the map has loaded', () => {
  const onRoadSelect = vi.fn()
  render(<MapView onRoadSelect={onRoadSelect} onValidation={vi.fn()} />)
  load()
  act(() => map().fire('mousedown', onFirstEdge))
  act(() => map().fire('click', onFirstEdge))
  expect(appStore.getState().plot?.roads).toEqual([{ key: roadKey, widthM: 12 }])
  expect(appStore.getState().selectedRoadKey).toBe(roadKey)
  expect(onRoadSelect).toHaveBeenLastCalledWith(roadKey)
})

it('ignores clicks in drawing modes and forwards validation', () => {
  const onRoadSelect = vi.fn()
  const onValidation = vi.fn()
  render(<MapView onRoadSelect={onRoadSelect} onValidation={onValidation} />)
  load()
  fake.mode = 'polygon'
  act(() => map().fire('mousedown', onFirstEdge))
  act(() => map().fire('click', onFirstEdge))
  expect(onRoadSelect).not.toHaveBeenCalled()
  act(() => fake.onValidation?.('Plot edges must not intersect.'))
  expect(onValidation).toHaveBeenCalledWith('Plot edges must not intersect.')
})

it('clears the edge highlight when the drawing mode changes mid-hover', () => {
  render(<MapView onValidation={vi.fn()} />)
  load()
  act(() => map().fire('mousemove', onFirstEdge))
  expect(JSON.stringify(map().filter('plot-edge-hover'))).toContain(roadKey)
  fake.mode = 'polygon'
  act(() => fake.onModeChange?.('polygon'))
  expect(JSON.stringify(map().filter('plot-edge-hover'))).not.toContain(roadKey)
})

it('does not mark a road with the click that closes the plot', () => {
  const onFinish = vi.fn()
  render(<MapView onValidation={vi.fn()} onFinish={onFinish} />)
  load()
  act(() => fake.onFinish?.())
  act(() => map().fire('mousedown', onFirstEdge))
  act(() => map().fire('click', onFirstEdge))
  expect(onFinish).toHaveBeenCalledOnce()
  expect(appStore.getState().plot?.roads).toEqual([])
})

it('changes drawing mode without recreating the map and uses current callbacks', () => {
  const first = vi.fn()
  const second = vi.fn()
  const view = render(<MapView mode="polygon" onValidation={first} />)
  view.rerender(<MapView mode="select" onValidation={second} />)
  expect(fake.setMode).toHaveBeenLastCalledWith('select')
  expect(fake.mapTeardown).not.toHaveBeenCalled()
  act(() => fake.onValidation?.('Too small'))
  expect(second).toHaveBeenCalledWith('Too small')
  expect(first).not.toHaveBeenCalled()
})

it('provides the map for renderer integration only after load and adds the plot overlays', () => {
  const onMapReady = vi.fn()
  render(<MapView onValidation={vi.fn()} onMapReady={onMapReady} />)
  expect(onMapReady).not.toHaveBeenCalled()
  expect(map().sourceIds()).toEqual([])
  load()
  expect(onMapReady).toHaveBeenCalledOnce()
  expect(map().sourceIds()).toEqual(expect.arrayContaining(['plot-labels', 'road-strips']))
})

it('removes its overlays, listeners, drawing and map on unmount', () => {
  const view = render(<MapView onValidation={vi.fn()} />)
  load()
  view.unmount()
  expect(map().sourceIds()).toEqual([])
  expect(map().layerIds()).toEqual(['building-3d'])
  expect(map().listenerCount()).toBe(0)
  expect(fake.drawTeardown).toHaveBeenCalledOnce()
  expect(fake.mapTeardown).toHaveBeenCalledOnce()
})

it('zooms, turns and resets the view from its buttons', () => {
  render(<MapView onValidation={vi.fn()} />)
  fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }))
  fireEvent.click(screen.getByRole('button', { name: 'Zoom out' }))
  fireEvent.click(screen.getByRole('button', { name: 'Turn left' }))
  fireEvent.click(screen.getByRole('button', { name: 'Turn right' }))
  fireEvent.click(screen.getByRole('button', { name: 'Reset view' }))
  expect(map().map.zoomIn).toHaveBeenCalledOnce()
  expect(map().map.zoomOut).toHaveBeenCalledOnce()
  expect(map().map.easeTo.mock.calls.map(([options]) => options)).toEqual([
    { bearing: -25 },
    { bearing: 65 },
    { bearing: 0, pitch: 50 },
  ])
})

it('switches between 3D and 2D, naming the view it will switch to', () => {
  render(<MapView onValidation={vi.fn()} />)
  load()
  fireEvent.click(screen.getByRole('button', { name: 'Switch to 2D' }))
  expect(map().map.easeTo).toHaveBeenLastCalledWith({ pitch: 0 })
  map().state.pitch = 0
  act(() => map().fire('pitchend'))
  expect(screen.getByRole('button', { name: 'Switch to 3D' })).toBeTruthy()
})

it('focuses the plot, and the button is off without a plot', () => {
  render(<MapView onValidation={vi.fn()} />)
  fireEvent.click(screen.getByRole('button', { name: 'Focus plot' }))
  expect(map().map.fitBounds).toHaveBeenCalledOnce()
  act(() => appStore.getState().deletePlot())
  expect(screen.getByRole('button', { name: 'Focus plot' }).hasAttribute('disabled')).toBe(true)
})

it('has a layer switch for each map layer, changing visibility only', () => {
  render(<MapView onValidation={vi.fn()} />)
  for (const name of [
    'Envelope',
    'Design',
    'Height plane',
    'Road right of way',
    'Measurements',
    'Setbacks',
    'Surrounding buildings',
  ])
    expect(screen.getByRole('checkbox', { name })).toBeTruthy()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Measurements' }))
  expect(appStore.getState().layers.labels).toBe(false)
  expect(appStore.getState().plot).toBe(plot)
})

it('says to zoom in when 3D buildings are not shown', () => {
  render(<MapView onValidation={vi.fn()} />)
  load()
  expect(screen.queryByText('Zoom in to see surrounding buildings')).toBeNull()
  map().state.zoom = 13
  act(() => map().fire('zoomend'))
  expect(screen.getByText('Zoom in to see surrounding buildings')).toBeTruthy()
})

it('says how to move the map', () => {
  render(<MapView onValidation={vi.fn()} />)
  expect(screen.getByText(/Drag to move/)).toBeTruthy()
  expect(screen.getByText(/Right-drag or Ctrl \+ drag to turn and tilt/)).toBeTruthy()
})

it('puts drawing, layers, focus and the 2D or 3D switch in one toolbar, in that order', () => {
  render(<MapView onValidation={vi.fn()} />)
  const toolbar = screen.getByRole('toolbar', { name: 'Map tools' })
  const names = Array.from(toolbar.querySelectorAll('button, summary')).map(
    (element) => element.getAttribute('aria-label') ?? element.textContent,
  )
  expect(names).toEqual([
    'Undo',
    'Redo',
    'Delete plot',
    'Select',
    'Polygon',
    'Rectangle',
    'Circle',
    'Freehand',
    'Layers',
    'Focus plot',
    'Switch to 2D',
  ])
})

it('shows the hint for the current mode and offers a new plot while selecting', () => {
  const onModeChange = vi.fn()
  const view = render(<MapView mode="polygon" onValidation={vi.fn()} onModeChange={onModeChange} />)
  expect(screen.getAllByText(/Click to place each corner/).length).toBeGreaterThan(0)
  expect(screen.queryByRole('button', { name: 'Draw a new plot' })).toBeNull()
  view.rerender(<MapView mode="select" onValidation={vi.fn()} onModeChange={onModeChange} />)
  expect(screen.getAllByText(/Click an edge to mark the road/).length).toBeGreaterThan(0)
  fireEvent.click(screen.getByRole('button', { name: 'Draw a new plot' }))
  expect(onModeChange).toHaveBeenCalledWith('polygon')
})

it('shows why a drawn plot was rejected', () => {
  const view = render(<MapView onValidation={vi.fn()} drawError="The plot edges cross." />)
  expect(screen.getByRole('alert').textContent).toContain('cross')
  view.rerender(<MapView onValidation={vi.fn()} drawError={null} />)
  expect(screen.queryByRole('alert')).toBeNull()
})
