import type { FeatureCollection, Feature, Geometry } from 'geojson'
import type { LayerSpecification } from 'maplibre-gl'
import type { EngineOk } from '../types/engine'
import type { Floor } from '../types/results'
import type { LngLat, Ring, Vec2 } from '../types/geometry'
import { unproject } from '../geometry/projection'
import type { ScreenProjector } from './labels'
import { formatLengthM } from './format'

export const SETBACK_SOURCE_ID = 'plot-setbacks'
export const EMPTY_SETBACKS: FeatureCollection = { type: 'FeatureCollection', features: [] }
const closed = (ring: Ring, origin: LngLat) => {
  const first = ring[0]
  return (first ? [...ring, first] : []).map((point) => [...unproject(point, origin)])
}

function distanceToSegmentM(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const lengthSq = dx * dx + dy * dy
  const t = lengthSq
    ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq))
    : 0
  return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t))
}

// Nearest distance from the plot edge to the design's ground floor, or null with no building.
function actualSetbackM(edgeStart: Vec2, edgeEnd: Vec2, ground: Floor | undefined): number | null {
  const points = ground?.area.flatMap((polygon) => polygon.outer) ?? []
  if (!points.length) return null
  return Math.min(...points.map((p) => distanceToSegmentM(p, edgeStart, edgeEnd)))
}

// Arrowhead size as a share of the setback, capped so wide bands stay neat.
const ARROW_SHARE = 0.3
const ARROW_MAX_M = 0.8

function dimensionArrow(from: Vec2, to: Vec2): Vec2[][] {
  const lengthM = Math.hypot(to.x - from.x, to.y - from.y)
  if (lengthM === 0) return []
  const ux = (to.x - from.x) / lengthM
  const uy = (to.y - from.y) / lengthM
  const size = Math.min(lengthM * ARROW_SHARE, ARROW_MAX_M)
  const head = (tip: Vec2, sign: number): Vec2[] => {
    const back = { x: tip.x - ux * size * sign, y: tip.y - uy * size * sign }
    return [
      { x: back.x - uy * size * 0.6, y: back.y + ux * size * 0.6 },
      tip,
      { x: back.x + uy * size * 0.6, y: back.y - ux * size * 0.6 },
    ]
  }
  return [[from, to], head(from, -1), head(to, 1)]
}

function setbackText(road: boolean, requiredM: number, actualM: number | null): string {
  const required = `${road ? 'Road' : 'Boundary'} setback min ${formatLengthM(requiredM)}`
  return actualM === null ? required : `${required} | actual ${formatLengthM(actualM)}`
}

export function setbackFeatures(
  result: EngineOk,
  screen: ScreenProjector,
  ground?: Floor,
): FeatureCollection {
  const { origin, setbacks, envelope } = result
  const roadKeys = new Set(result.roads.map((road) => road.key))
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
  for (const label of setbacks.labels) {
    for (const line of dimensionArrow(label.edgeAt, label.insetAt))
      features.push({
        type: 'Feature',
        properties: { kind: 'dimension' },
        geometry: { type: 'LineString', coordinates: line.map((p) => [...unproject(p, origin)]) },
      })
    const atEdge = screen.project([...unproject(label.edgeAt, origin)])
    const atInset = screen.project([...unproject(label.insetAt, origin)])
    const atEnd = screen.project([...unproject(label.edgeEnd, origin)])
    const thicknessPx = Math.hypot(atInset.x - atEdge.x, atInset.y - atEdge.y)
    const clearancePx = SETBACK_TEXT_PX / 2 + SETBACK_HALO_PX + SETBACK_LABEL_GAP_PX
    const fraction =
      thicknessPx < clearancePx * 2 && thicknessPx > 0 ? 1 + clearancePx / thicknessPx : 0.5
    const at = {
      x: label.edgeAt.x + (label.insetAt.x - label.edgeAt.x) * fraction,
      y: label.edgeAt.y + (label.insetAt.y - label.edgeAt.y) * fraction,
    }
    let rotation = (Math.atan2(atEnd.y - atEdge.y, atEnd.x - atEdge.x) * 180) / Math.PI
    if (rotation > 90) rotation -= 180
    if (rotation < -90) rotation += 180
    features.push({
      type: 'Feature',
      properties: {
        kind: 'label',
        text: setbackText(
          roadKeys.has(label.key),
          label.distanceM,
          actualSetbackM(label.edgeStart, label.edgeEnd, ground),
        ),
        rotation,
      },
      geometry: { type: 'Point', coordinates: [...unproject(at, origin)] },
    })
  }
  return { type: 'FeatureCollection', features }
}

const SETBACK_COLOUR = '#64748b'
const SETBACK_OPACITY = 0.12
const SETBACK_LINE_PX = 1
const SETBACK_ARROW_PX = 1.25
const SETBACK_ARROW_COLOUR = '#7c3aed'
const SETBACK_DASH = [3, 3]
const SETBACK_TEXT_PX = 12
const SETBACK_LABEL_GAP_PX = 2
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
    id: 'setback-dimension',
    type: 'line',
    source: SETBACK_SOURCE_ID,
    filter: ['==', ['get', 'kind'], 'dimension'],
    paint: { 'line-color': SETBACK_ARROW_COLOUR, 'line-width': SETBACK_ARROW_PX },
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
      'text-rotate': ['get', 'rotation'],
      'text-rotation-alignment': 'viewport',
      'text-allow-overlap': true,
      'text-ignore-placement': true,
    },
    paint: {
      'text-color': SETBACK_ARROW_COLOUR,
      'text-halo-color': SETBACK_HALO_COLOUR,
      'text-halo-width': SETBACK_HALO_PX,
    },
  },
]
