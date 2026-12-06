import type { Map as MapLibreMap } from 'maplibre-gl'
import { createAppStore } from '../state/store'
import { attachRenderLayer, type LayerMap } from './attach'
import { RENDER_LAYER_ID, type RenderLayer } from './layer'

type Listeners = Map<string, Set<() => void>>

function fakeMap(styleLoaded: boolean) {
  const state = { styleLoaded }
  const layers = new Map<string, RenderLayer>()
  const always: Listeners = new Map()
  const oneTime: Listeners = new Map()
  const setOf = (sets: Listeners, type: string) => {
    const set = sets.get(type) ?? new Set<() => void>()
    sets.set(type, set)
    return set
  }
  const addLayer = vi.fn((layer: RenderLayer) => layers.set(layer.id, layer))
  const removeLayer = vi.fn((id: string) => layers.delete(id))
  const map: LayerMap = {
    isStyleLoaded: () => state.styleLoaded,
    addLayer,
    getLayer: (id) => layers.get(id),
    removeLayer,
    on: (type, fn) => setOf(always, type).add(fn),
    once: (type, fn) => setOf(oneTime, type).add(fn),
    off: (type, fn) => {
      setOf(always, type).delete(fn)
      setOf(oneTime, type).delete(fn)
    },
  }
  const fire = (type: string) => {
    const once = [...setOf(oneTime, type)]
    setOf(oneTime, type).clear()
    for (const fn of [...setOf(always, type), ...once]) fn()
  }
  const listenerCount = () =>
    [...always.values(), ...oneTime.values()].reduce((n, set) => n + set.size, 0)
  return { map, state, layers, addLayer, removeLayer, fire, listenerCount }
}

describe('attachRenderLayer', () => {
  it('accepts a MapLibre map', () => {
    const accepts = (map: MapLibreMap): LayerMap => map
    expect(accepts).toBeTypeOf('function')
  })

  it('adds the layer at once when the style has loaded', () => {
    const fake = fakeMap(true)
    attachRenderLayer(fake.map, createAppStore())
    expect(fake.layers.has(RENDER_LAYER_ID)).toBe(true)
  })

  it('waits for the style before adding the layer', () => {
    const fake = fakeMap(false)
    attachRenderLayer(fake.map, createAppStore())
    expect(fake.addLayer).not.toHaveBeenCalled()
    fake.state.styleLoaded = true
    fake.fire('style.load')
    expect(fake.layers.has(RENDER_LAYER_ID)).toBe(true)
  })

  it('adds the layer when the map goes idle, if it was attached after load while tiles still load', () => {
    const fake = fakeMap(false)
    attachRenderLayer(fake.map, createAppStore())
    fake.fire('idle')
    expect(fake.addLayer).toHaveBeenCalledOnce()
    expect(fake.layers.has(RENDER_LAYER_ID)).toBe(true)
  })

  it('adds the layer again after the WebGL context is restored', () => {
    const fake = fakeMap(true)
    attachRenderLayer(fake.map, createAppStore())
    // MapLibre drops custom layers with the lost style and rebuilds the style on restore.
    fake.layers.clear()
    fake.state.styleLoaded = false
    fake.fire('webglcontextrestored')
    fake.state.styleLoaded = true
    fake.fire('style.load')
    expect(fake.addLayer).toHaveBeenCalledTimes(2)
    expect(fake.layers.has(RENDER_LAYER_ID)).toBe(true)
  })

  it('adds the layer again after a style reload', () => {
    const fake = fakeMap(true)
    attachRenderLayer(fake.map, createAppStore())
    fake.layers.clear()
    fake.fire('style.load')
    expect(fake.layers.has(RENDER_LAYER_ID)).toBe(true)
    fake.fire('style.load')
    expect(fake.addLayer).toHaveBeenCalledTimes(2)
  })

  it('removes the layer and its listeners on detach', () => {
    const waiting = fakeMap(false)
    attachRenderLayer(waiting.map, createAppStore())()
    expect(waiting.listenerCount()).toBe(0)
    waiting.fire('style.load')
    expect(waiting.addLayer).not.toHaveBeenCalled()

    const loaded = fakeMap(true)
    attachRenderLayer(loaded.map, createAppStore())()
    expect(loaded.removeLayer).toHaveBeenCalledWith(RENDER_LAYER_ID)
    expect(loaded.listenerCount()).toBe(0)
  })
})
