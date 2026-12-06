import type { AppStore } from '../state/store'
import { createRenderLayer, type RenderLayer } from './layer'

export type LayerMap = {
  addLayer(layer: RenderLayer): unknown
  getLayer(id: string): unknown
  removeLayer(id: string): unknown
  isStyleLoaded(): boolean | void
  on(type: 'webglcontextrestored', listener: () => void): unknown
  once(type: 'style.load', listener: () => void): unknown
  off(type: 'webglcontextrestored' | 'style.load', listener: () => void): unknown
}

// MapLibre drops custom layers when the WebGL context is lost and doesn't restore them, so re-add after a restore.
export function attachRenderLayer(map: LayerMap, store: AppStore): () => void {
  const layer = createRenderLayer(store)

  const add = () => {
    if (!map.getLayer(layer.id)) map.addLayer(layer)
  }
  const addWhenStyleLoaded = () => {
    if (map.isStyleLoaded()) add()
    else map.once('style.load', add)
  }

  addWhenStyleLoaded()
  map.on('webglcontextrestored', addWhenStyleLoaded)

  return () => {
    map.off('webglcontextrestored', addWhenStyleLoaded)
    map.off('style.load', add)
    if (map.getLayer(layer.id)) map.removeLayer(layer.id)
  }
}
