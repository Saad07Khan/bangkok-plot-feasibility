// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { appStore } from '../state/store'
import { MapView } from './MapView'
import { edgeKey } from '../geometry/plot'

const fake = vi.hoisted(() => ({
  click: undefined as ((event: { point: { x: number; y: number } }) => void) | undefined,
  mapTeardown: vi.fn(),
  drawTeardown: vi.fn(),
  mode: 'select',
  setMode: vi.fn(),
  on: vi.fn(),
  off: vi.fn(),
  onValidation: undefined as ((reason: string | null) => void) | undefined,
  onFinish: undefined as (() => void) | undefined,
  zoomIn: vi.fn(),
  zoomOut: vi.fn(),
  easeTo: vi.fn(),
}))
vi.mock('./map', () => ({
  createMap: () => ({
    map: {
      on: (event: string, handler: (event: { point: { x: number; y: number } }) => void) => {
        fake.on(event, handler)
        if (event === 'click') fake.click = handler
      },
      off: fake.off,
      project: ([lng, lat]: readonly [number, number]) => ({ x: lng, y: lat }),
      zoomIn: fake.zoomIn,
      zoomOut: fake.zoomOut,
      easeTo: fake.easeTo,
      getBearing: () => 30,
    },
    teardown: fake.mapTeardown,
  }),
}))
vi.mock('./draw', () => ({
  createDrawing: (
    _map: unknown,
    options: { onValidation: (reason: string | null) => void; onFinish?: () => void },
  ) => {
    fake.onValidation = options.onValidation
    fake.onFinish = options.onFinish
    return {
      draw: { getMode: () => fake.mode },
      setMode: fake.setMode,
      teardown: fake.drawTeardown,
    }
  },
}))

const ring: readonly (readonly [number, number])[] = [
  [0, 0],
  [100, 0],
  [100, 100],
  [0, 100],
]
beforeEach(() => {
  vi.clearAllMocks()
  fake.mode = 'select'
  appStore.getState().setPlot({ ring, roads: [] })
})
afterEach(cleanup)

it('marks a clicked edge as a 12 m road and selects it without replacing an existing width', () => {
  const onRoadSelect = vi.fn()
  const view = render(<MapView onRoadSelect={onRoadSelect} onValidation={vi.fn()} />)
  act(() => fake.click?.({ point: { x: 50, y: 3 } }))
  const a = ring[0]
  const b = ring[1]
  if (!a || !b) throw new Error('Missing test edge')
  const key = edgeKey(a, b)
  expect(appStore.getState().plot?.roads).toEqual([{ key, widthM: 12 }])
  expect(onRoadSelect).toHaveBeenLastCalledWith(key)
  expect(appStore.getState().selectedRoadKey).toBe(key)
  appStore.getState().setRoad(key, 8)
  act(() => fake.click?.({ point: { x: 50, y: 3 } }))
  expect(appStore.getState().plot?.roads).toEqual([{ key, widthM: 8 }])
  view.unmount()
  expect(fake.off).toHaveBeenCalledWith('click', expect.any(Function))
  expect(fake.drawTeardown).toHaveBeenCalledOnce()
  expect(fake.mapTeardown).toHaveBeenCalledOnce()
})

it('ignores clicks in polygon mode or away from edges and forwards validation', () => {
  const onRoadSelect = vi.fn()
  const onValidation = vi.fn()
  render(<MapView onRoadSelect={onRoadSelect} onValidation={onValidation} />)
  fake.mode = 'polygon'
  act(() => fake.click?.({ point: { x: 50, y: 0 } }))
  fake.mode = 'select'
  act(() => fake.click?.({ point: { x: 50, y: 50 } }))
  expect(onRoadSelect).not.toHaveBeenCalled()
  act(() => fake.onValidation?.('Plot edges must not intersect.'))
  expect(onValidation).toHaveBeenCalledWith('Plot edges must not intersect.')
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

it('provides the map for renderer integration only after load', () => {
  const onMapReady = vi.fn()
  const view = render(<MapView onValidation={vi.fn()} onMapReady={onMapReady} />)
  expect(onMapReady).not.toHaveBeenCalled()
  const load = fake.on.mock.calls.find(([event]) => event === 'load')?.[1]
  if (typeof load !== 'function') throw new Error('Missing load listener')
  act(() => load())
  expect(onMapReady).toHaveBeenCalledOnce()
  view.unmount()
  expect(fake.off).toHaveBeenCalledWith('load', load)
})

it('does not mark a road with the click that closes the plot', () => {
  const onFinish = vi.fn()
  render(<MapView onValidation={vi.fn()} onFinish={onFinish} />)
  act(() => fake.onFinish?.())
  act(() => fake.click?.({ point: { x: 50, y: 3 } }))
  expect(onFinish).toHaveBeenCalledOnce()
  expect(appStore.getState().plot?.roads).toEqual([])
})

it('zooms, turns and resets the view from its buttons', () => {
  render(<MapView onValidation={vi.fn()} />)
  fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }))
  fireEvent.click(screen.getByRole('button', { name: 'Zoom out' }))
  fireEvent.click(screen.getByRole('button', { name: 'Turn left' }))
  fireEvent.click(screen.getByRole('button', { name: 'Turn right' }))
  fireEvent.click(screen.getByRole('button', { name: 'Reset view' }))
  expect(fake.zoomIn).toHaveBeenCalledOnce()
  expect(fake.zoomOut).toHaveBeenCalledOnce()
  expect(fake.easeTo.mock.calls.map(([options]) => options)).toEqual([
    { bearing: -15 },
    { bearing: 75 },
    { bearing: 0, pitch: 50 },
  ])
})

it('says how to move the map', () => {
  render(<MapView onValidation={vi.fn()} />)
  expect(screen.getByText(/Drag to move/)).toBeTruthy()
  expect(screen.getByText(/Right-drag or Ctrl \+ drag to turn and tilt/)).toBeTruthy()
})
