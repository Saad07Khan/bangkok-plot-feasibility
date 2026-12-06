import type { FeatureCollection, LineString } from 'geojson'
import type { FilterSpecification, LayerSpecification } from 'maplibre-gl'
import type { EdgeKey, PlotInput } from '../types/plot'
import { ringEdges } from './edges'

export const EDGE_SOURCE_ID = 'plot-edges'
export const HOVER_LAYER_ID = 'plot-edge-hover'
export const ROAD_EDGE_LAYER_ID = 'plot-road-edges'

const ROAD_EDGE_COLOUR = '#d97706'
const HOVER_COLOUR = '#2563eb'
const ROAD_EDGE_WIDTH_PX = 4
const SELECTED_ROAD_WIDTH_PX = 8
const HOVER_WIDTH_PX = 8
const HOVER_OPACITY = 0.6

export type EdgeProperties = {
  readonly key: EdgeKey
  readonly road: boolean
  readonly selected: boolean
}

export function edgeFeatures(
  plot: PlotInput | null,
  selectedKey: EdgeKey | null,
): FeatureCollection<LineString, EdgeProperties> {
  const roads = new Set(plot?.roads.map((road) => road.key))
  return {
    type: 'FeatureCollection',
    features: ringEdges(plot?.ring ?? []).map((edge) => ({
      type: 'Feature',
      properties: { key: edge.key, road: roads.has(edge.key), selected: edge.key === selectedKey },
      geometry: { type: 'LineString', coordinates: [[...edge.a], [...edge.b]] },
    })),
  }
}

export function hoverFilter(key: EdgeKey | null): FilterSpecification {
  return ['==', ['get', 'key'], key ?? '']
}

export const EDGE_LAYERS: readonly LayerSpecification[] = [
  {
    id: HOVER_LAYER_ID,
    type: 'line',
    source: EDGE_SOURCE_ID,
    filter: hoverFilter(null),
    layout: { 'line-cap': 'round' },
    paint: {
      'line-color': HOVER_COLOUR,
      'line-width': HOVER_WIDTH_PX,
      'line-opacity': HOVER_OPACITY,
    },
  },
  {
    id: ROAD_EDGE_LAYER_ID,
    type: 'line',
    source: EDGE_SOURCE_ID,
    filter: ['==', ['get', 'road'], true],
    layout: { 'line-cap': 'round' },
    paint: {
      'line-color': ROAD_EDGE_COLOUR,
      'line-width': ['case', ['get', 'selected'], SELECTED_ROAD_WIDTH_PX, ROAD_EDGE_WIDTH_PX],
    },
  },
]
