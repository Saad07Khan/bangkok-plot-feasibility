import type { FeatureCollection, Feature, Geometry } from 'geojson'
import type { LayerSpecification } from 'maplibre-gl'
import type { EngineOk } from '../types/engine'
import type { LngLat, Ring } from '../types/geometry'
import { unproject } from '../geometry/projection'
import { formatLengthM } from './format'

export const SETBACK_SOURCE_ID = 'plot-setbacks'
export const EMPTY_SETBACKS: FeatureCollection = { type: 'FeatureCollection', features: [] }
const closed = (ring: Ring, origin: LngLat) => {
  const first = ring[0]
  return (first ? [...ring, first] : []).map((point) => [...unproject(point, origin)])
}

export function setbackFeatures(result: EngineOk): FeatureCollection {
  const { origin, setbacks, envelope } = result
  const features: Feature<Geometry>[] = setbacks.band.map((polygon) => ({
    type: 'Feature',
    properties: { kind: 'band' },
    geometry: {
      type: 'Polygon',
      coordinates: [polygon.outer, ...polygon.holes].map((ring) => closed(ring, origin)),
    },
  }))
  for (const polygon of envelope[0]?.area ?? [])
    for (const ring of [polygon.outer, ...polygon.holes])
      features.push({
        type: 'Feature',
        properties: { kind: 'line' },
        geometry: { type: 'LineString', coordinates: closed(ring, origin) },
      })
  for (const label of setbacks.labels)
    features.push({
      type: 'Feature',
      properties: { kind: 'label', text: `${formatLengthM(label.distanceM)} setback` },
      geometry: { type: 'Point', coordinates: [...unproject(label.at, origin)] },
    })
  return { type: 'FeatureCollection', features }
}

const SETBACK_COLOUR = '#64748b'
const SETBACK_OPACITY = 0.12
const SETBACK_LINE_PX = 1
const SETBACK_DASH = [3, 3]
const SETBACK_TEXT_PX = 12
const SETBACK_HALO_COLOUR = '#ffffff'
const SETBACK_HALO_PX = 1.5
export const SETBACK_LAYERS: readonly LayerSpecification[] = [
  {
    id: 'setback-band',
    type: 'fill',
    source: SETBACK_SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'band'],
    paint: { 'fill-color': SETBACK_COLOUR, 'fill-opacity': SETBACK_OPACITY },
  },
  {
    id: 'setback-line',
    type: 'line',
    source: SETBACK_SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'line'],
    paint: {
      'line-color': SETBACK_COLOUR,
      'line-width': SETBACK_LINE_PX,
      'line-dasharray': SETBACK_DASH,
    },
  },
  {
    id: 'setback-label',
    type: 'symbol',
    source: SETBACK_SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'label'],
    layout: {
      'text-field': ['get', 'text'],
      'text-font': ['Noto Sans Regular'],
      'text-size': SETBACK_TEXT_PX,
    },
    paint: {
      'text-color': SETBACK_COLOUR,
      'text-halo-color': SETBACK_HALO_COLOUR,
      'text-halo-width': SETBACK_HALO_PX,
    },
  },
]
