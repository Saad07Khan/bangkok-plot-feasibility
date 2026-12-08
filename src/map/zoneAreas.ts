import type { FeatureCollection, MultiPolygon } from 'geojson'
import type { LayerSpecification } from 'maplibre-gl'
import type { ZoneArea } from '../geometry/zone-membership'
import areas from './zone-y10-areas.json'

// ย.10 outlines from BMA's land-use plan layer (GI_Platform/BMAGI_Planing MapServer/1), fetched 2026-12-07.
export const ZONE_AREAS: FeatureCollection<MultiPolygon, { subzone: string }> = {
  type: 'FeatureCollection',
  features: areas.features.map((feature) => ({
    type: 'Feature',
    properties: { subzone: feature.properties.subzone },
    geometry: { type: 'MultiPolygon', coordinates: feature.geometry.coordinates },
  })),
}

export const ZONE_LOOKUP: readonly ZoneArea[] = areas.features.map((feature) => ({
  subzone: feature.properties.subzone,
  polygons: feature.geometry.coordinates.map((polygon) =>
    polygon.map((ring) => ring.map(([lng = Number.NaN, lat = Number.NaN]) => [lng, lat] as const)),
  ),
}))

export const ZONE_SOURCE_ID = 'zone-y10'
const ZONE_COLOUR = '#b45309'
const ZONE_FILL_OPACITY = 0.06
const ZONE_LINE_PX = 1.5
const ZONE_DASH = [4, 2]
const ZONE_TEXT_PX = 12

export const ZONE_LAYERS: readonly LayerSpecification[] = [
  {
    id: 'zone-fill',
    type: 'fill',
    source: ZONE_SOURCE_ID,
    paint: { 'fill-color': ZONE_COLOUR, 'fill-opacity': ZONE_FILL_OPACITY },
  },
  {
    id: 'zone-line',
    type: 'line',
    source: ZONE_SOURCE_ID,
    paint: { 'line-color': ZONE_COLOUR, 'line-width': ZONE_LINE_PX, 'line-dasharray': ZONE_DASH },
  },
  {
    id: 'zone-label',
    type: 'symbol',
    source: ZONE_SOURCE_ID,
    layout: {
      'text-field': ['get', 'subzone'],
      'text-font': ['Noto Sans Regular'],
      'text-size': ZONE_TEXT_PX,
      'symbol-placement': 'line',
    },
    paint: { 'text-color': ZONE_COLOUR, 'text-halo-color': '#ffffff', 'text-halo-width': 1.5 },
  },
]
