import type { AppStore } from '../state/store'
import { createRenderLayer, type RenderLayer } from './layer'

export type LayerMap = {
  addLayer(layer: RenderLayer): unknown
  getLayer(id: string): unknown
  removeLayer(id: string): unknown
  isStyleLoaded(): boolean | void
  on(type: 'webglcontextrestored', listener: () => void): unknown
  once(type: 'style.load' | 'idle', listener: () => void): unknown
  off(type: 'webglcontextrestored' | 'style.load' | 'idle', listener: () => void): unknown
}

// MapLibre drops custom layers when the WebGL context is lost and doesn't restore them, so re-add after a restore.
export function attachRenderLayer(map: LayerMap, store: AppStore): () => void {
  const layer = createRenderLayer(store)

  const add = () => {
    if (!map.getLayer(layer.id)) map.addLayer(layer)
  }
  const addWhenStyleLoaded = () => {
    if (map.isStyleLoaded()) return add()
    // After 'load', isStyleLoaded stays false while tiles load and 'style.load' won't fire again.
    map.once('style.load', add)
    map.once('idle', add)
  }

  addWhenStyleLoaded()
  map.on('webglcontextrestored', addWhenStyleLoaded)

  return () => {
    map.off('webglcontextrestored', addWhenStyleLoaded)
    map.off('style.load', add)
    map.off('idle', add)
    if (map.getLayer(layer.id)) map.removeLayer(layer.id)
  }
}
