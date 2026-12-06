// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { createMap } from './map'

const mocks = vi.hoisted(() => ({
  remove: vi.fn(),
  options: vi.fn(),
  on: vi.fn(),
  off: vi.fn(),
  setProjection: vi.fn(),
  setWorkerUrl: vi.fn(),
}))
const orbit = vi.hoisted(() => ({ detach: vi.fn() }))
vi.mock('./orbit', () => ({ attachOrbit: () => orbit.detach }))
vi.mock('maplibre-gl', () => ({
  setWorkerUrl: mocks.setWorkerUrl,
  Map: class {
    constructor(options: unknown) {
      mocks.options(options)
    }
    remove = mocks.remove
    on = mocks.on
    off = mocks.off
    setProjection = mocks.setProjection
  },
}))

it('creates an attributed Mercator Bangkok view with antialiasing and tears down once', () => {
  const container = document.createElement('div')
  const { map, teardown } = createMap(container)
  expect(map).toBeDefined()
  expect(mocks.setWorkerUrl).toHaveBeenCalledWith(expect.stringContaining('maplibre-gl-worker'))
  expect(mocks.options).toHaveBeenCalledWith(
    expect.objectContaining({
      container,
      style: 'https://tiles.openfreemap.org/styles/liberty',
      center: [100.56, 13.73],
      zoom: 16,
      pitch: 50,
      canvasContextAttributes: { antialias: true },
      dragPan: false,
      boxZoom: false,
    }),
  )
  expect(mocks.options.mock.calls[0]?.[0]).not.toHaveProperty('attributionControl', false)
  const styleLoad = mocks.on.mock.calls.find(([event]) => event === 'style.load')?.[1]
  if (typeof styleLoad !== 'function') throw new Error('Missing projection listener')
  styleLoad()
  expect(mocks.setProjection).toHaveBeenCalledWith({ type: 'mercator' })
  teardown()
  teardown()
  expect(mocks.remove).toHaveBeenCalledTimes(1)
  expect(orbit.detach).toHaveBeenCalledTimes(1)
})
