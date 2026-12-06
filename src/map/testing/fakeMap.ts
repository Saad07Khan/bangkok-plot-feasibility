import { vi } from 'vitest'
import type { FilterSpecification, LayerSpecification } from 'maplibre-gl'
import type { LngLat, Vec2 } from '../../types/geometry'
import { fakeScreen } from './projector'

type Listener = (event?: unknown) => void

// An in-memory stand-in for the MapLibre map: sources, layers, filters, events and a fixed screen scale.
export function fakeMap(options: { pxPerM?: number; zoom?: number; pitch?: number } = {}) {
  const sources = new Map<string, { data: unknown }>()
  const layers: { spec: LayerSpecification; visibility: string; filter: unknown }[] = []
  const listeners = new Map<string, Set<Listener>>()
  const canvas = { style: { cursor: '' } }
  const screen = fakeScreen(options.pxPerM ?? 10)
  const state = {
    zoom: options.zoom ?? 17,
    pitch: options.pitch ?? 50,
    bearing: 20,
    styleLoaded: true,
  }
  const buildings: { id: number; ring: LngLat[] }[] = []
  const layerAt = (id: string) => layers.find((layer) => layer.spec.id === id)

  const map = {
    project: (point: [number, number] | LngLat): Vec2 => screen.project([point[0], point[1]]),
    isStyleLoaded: () => state.styleLoaded,
    getZoom: () => state.zoom,
    getPitch: () => state.pitch,
    getBearing: () => state.bearing,
    getCanvas: () => canvas,
    addSource: vi.fn((id: string, source: { data?: unknown }) => {
      if (sources.has(id)) throw new Error(`Source ${id} exists`)
      sources.set(id, { data: source.data })
    }),
    getSource: (id: string) => {
      const source = sources.get(id)
      return source && { setData: (data: unknown) => void (source.data = data) }
    },
    removeSource: vi.fn((id: string) => {
      if (layers.some((layer) => 'source' in layer.spec && layer.spec.source === id))
        throw new Error(`Source ${id} still in use`)
      sources.delete(id)
    }),
    addLayer: vi.fn((spec: LayerSpecification, beforeId?: string) => {
      if (layerAt(spec.id)) throw new Error(`Layer ${spec.id} exists`)
      const filter = 'filter' in spec ? spec.filter : undefined
      const entry = { spec, visibility: 'visible', filter }
      const index = beforeId ? layers.findIndex((layer) => layer.spec.id === beforeId) : -1
      if (index < 0) layers.push(entry)
      else layers.splice(index, 0, entry)
    }),
    getLayer: (id: string) => layerAt(id)?.spec,
    removeLayer: vi.fn((id: string) => {
      const index = layers.findIndex((layer) => layer.spec.id === id)
      if (index >= 0) layers.splice(index, 1)
    }),
    setLayoutProperty: vi.fn((id: string, _name: string, value: string) => {
      const layer = layerAt(id)
      if (layer) layer.visibility = value
    }),
    getFilter: (id: string) => layerAt(id)?.filter,
    setFilter: vi.fn((id: string, filter?: FilterSpecification | null) => {
      const layer = layerAt(id)
      if (layer) layer.filter = filter ?? undefined
    }),
    getStyle: () => ({ layers: layers.map((layer) => layer.spec) }),
    querySourceFeatures: vi.fn(() =>
      buildings.map(({ id, ring }) => ({
        id,
        geometry: { type: 'Polygon', coordinates: [[...ring, ring[0]]] },
      })),
    ),
    on: vi.fn((type: string, listener: Listener) => {
      listeners.set(type, (listeners.get(type) ?? new Set()).add(listener))
    }),
    once: vi.fn((type: string, listener: Listener) => {
      const wrapped: Listener = (event) => {
        listeners.get(type)?.delete(wrapped)
        listener(event)
      }
      listeners.set(type, (listeners.get(type) ?? new Set()).add(wrapped))
    }),
    off: vi.fn((type: string, listener: Listener) => {
      listeners.get(type)?.delete(listener)
    }),
    easeTo: vi.fn(),
    fitBounds: vi.fn(),
    zoomIn: vi.fn(),
    zoomOut: vi.fn(),
  }

  return {
    map,
    canvas,
    state,
    buildings,
    layerIds: () => layers.map((layer) => layer.spec.id),
    sourceIds: () => [...sources.keys()],
    data: (id: string) => sources.get(id)?.data,
    visibility: (id: string) => layerAt(id)?.visibility,
    filter: (id: string) => layerAt(id)?.filter,
    listenerCount: () => [...listeners.values()].reduce((sum, set) => sum + set.size, 0),
    fire: (type: string, event?: unknown) => {
      for (const listener of [...(listeners.get(type) ?? [])]) listener(event)
    },
    // A style reload drops every source and layer, then fires style.load.
    reloadStyle(keep: readonly LayerSpecification[] = []) {
      sources.clear()
      layers.length = 0
      for (const spec of keep)
        layers.push({
          spec,
          visibility: 'visible',
          filter: 'filter' in spec ? spec.filter : undefined,
        })
      this.fire('style.load')
    },
  }
}

export const BUILDING_LAYER: LayerSpecification = {
  id: 'building-3d',
  type: 'fill-extrusion',
  source: 'openmaptiles',
  'source-layer': 'building',
  filter: ['!', ['has', 'hide_3d']],
}
