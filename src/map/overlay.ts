import type {
  FilterSpecification,
  GeoJSONSourceSpecification,
  LayerSpecification,
} from 'maplibre-gl'

export const BUILDINGS_LAYER_ID = 'building-3d'
const DRAWING_LAYER_PREFIX = 'td-'

export type OverlayMap = {
  addSource(id: string, source: GeoJSONSourceSpecification): unknown
  getSource(id: string): unknown
  removeSource(id: string): unknown
  addLayer(layer: LayerSpecification, beforeId?: string): unknown
  getLayer(id: string): unknown
  removeLayer(id: string): unknown
  setLayoutProperty(layerId: string, name: 'visibility', value: 'visible' | 'none'): unknown
  setFilter(layerId: string, filter: FilterSpecification | null): unknown
  getStyle(): { readonly layers?: readonly { readonly id: string }[] } | undefined
}

type GeoJsonData = GeoJSONSourceSpecification['data']

// Overlays sit under the 3D buildings (ground marks) or just under terra-draw's handles.
export type OverlayDepth = 'ground' | 'top'

function hasSetData(source: unknown): source is { setData(data: GeoJsonData): unknown } {
  return typeof source === 'object' && source !== null && 'setData' in source
}

function beforeLayer(map: OverlayMap, depth: OverlayDepth): string | undefined {
  if (depth === 'ground' && map.getLayer(BUILDINGS_LAYER_ID)) return BUILDINGS_LAYER_ID
  return map.getStyle()?.layers?.find((layer) => layer.id.startsWith(DRAWING_LAYER_PREFIX))?.id
}

export type GeoJsonOverlay = {
  install(): void
  setData(data: GeoJsonData): void
  setVisible(visible: boolean): void
  remove(): void
}

// One GeoJSON source and its layers; remembers data and visibility so a style reload can restore them.
export function geoJsonOverlay(
  map: OverlayMap,
  sourceId: string,
  layers: readonly LayerSpecification[],
  depth: OverlayDepth,
): GeoJsonOverlay {
  let data: GeoJsonData = { type: 'FeatureCollection', features: [] }
  let visible = true
  const applyVisibility = () => {
    for (const layer of layers)
      if (map.getLayer(layer.id))
        map.setLayoutProperty(layer.id, 'visibility', visible ? 'visible' : 'none')
  }
  return {
    install() {
      if (!map.getSource(sourceId)) map.addSource(sourceId, { type: 'geojson', data })
      for (const layer of layers)
        if (!map.getLayer(layer.id)) map.addLayer(layer, beforeLayer(map, depth))
      applyVisibility()
    },
    setData(next) {
      data = next
      const source = map.getSource(sourceId)
      if (hasSetData(source)) source.setData(next)
    },
    setVisible(next) {
      if (visible === next) return
      visible = next
      applyVisibility()
    },
    remove() {
      for (const layer of layers) if (map.getLayer(layer.id)) map.removeLayer(layer.id)
      if (map.getSource(sourceId)) map.removeSource(sourceId)
    },
  }
}
