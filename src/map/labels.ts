import { roadLetter } from '../types/roadLabel'
import type { Feature, FeatureCollection, Point } from 'geojson'
import type { LayerSpecification } from 'maplibre-gl'
import { unproject } from '../geometry/projection'
import type { LngLat, Vec2 } from '../types/geometry'
import type { PlotInput } from '../types/plot'
import { ringEdges } from './edges'
import { formatAreaM2, formatLengthM } from './format'
import { interiorPoint, localRing, ringAreaM2, signedAreaM2 } from './plotShape'

// Gap between an edge and its label, and a width estimate for the 12 px label font.
const LABEL_GAP_PX = 20
const LABEL_CHAR_PX = 7
const LABEL_PADDING_PX = 8

// Wide enough that road labels stay on one line.
const LABEL_MAX_WIDTH_EM = 30

export type LabelKind = 'edge' | 'road' | 'area'
export type LabelProperties = { readonly text: string; readonly kind: LabelKind }
export type LabelCollection = FeatureCollection<Point, LabelProperties>
export type ScreenProjector = { project(point: [number, number]): Vec2 }

export const EMPTY_LABELS: LabelCollection = { type: 'FeatureCollection', features: [] }

function label(at: LngLat, text: string, kind: LabelKind): Feature<Point, LabelProperties> {
  return {
    type: 'Feature',
    properties: { text, kind },
    geometry: { type: 'Point', coordinates: [...at] },
  }
}

function labelWidthPx(text: string): number {
  return text.length * LABEL_CHAR_PX + LABEL_PADDING_PX
}

export function plotLabels(plot: PlotInput | null, screen: ScreenProjector): LabelCollection {
  const origin = plot?.ring[0]
  if (!plot || !origin) return EMPTY_LABELS
  const outwardSign = signedAreaM2(localRing(plot.ring, origin)) >= 0 ? 1 : -1
  const widths = new Map(plot.roads.map((road) => [road.key, road.widthM]))
  const features = ringEdges(plot.ring).flatMap((edge) => {
    const [a, b] = localRing([edge.a, edge.b], origin)
    const pa = screen.project([edge.a[0], edge.a[1]])
    const pb = screen.project([edge.b[0], edge.b[1]])
    if (!a || !b) return []
    const lengthM = Math.hypot(b.x - a.x, b.y - a.y)
    const lengthPx = Math.hypot(pb.x - pa.x, pb.y - pa.y)
    const widthM = widths.get(edge.key)
    const length = formatLengthM(lengthM)
    const letter = roadLetter(plot.roads.findIndex((road) => road.key === edge.key))
    // Short road edges fall back to a shorter label rather than none.
    const options =
      widthM === undefined
        ? [length]
        : [
            `Road ${letter} | ${formatLengthM(widthM)} wide | ${length} frontage`,
            `Road ${letter} | ${formatLengthM(widthM)} wide`,
          ]
    const text = options.find((option) => lengthPx >= labelWidthPx(option))
    if (lengthM === 0 || !text) return []
    const gapM = (LABEL_GAP_PX * lengthM) / lengthPx
    const nx = (outwardSign * (b.y - a.y)) / lengthM
    const ny = (outwardSign * -(b.x - a.x)) / lengthM
    const along = widthM === undefined ? 0.5 : 0.75
    const at = {
      x: a.x + (b.x - a.x) * along + nx * gapM,
      y: a.y + (b.y - a.y) * along + ny * gapM,
    }
    return [label(unproject(at, origin), text, widthM === undefined ? 'edge' : 'road')]
  })
  const ring = localRing(plot.ring, origin)
  const area = label(unproject(interiorPoint(ring), origin), formatAreaM2(ringAreaM2(ring)), 'area')
  return { type: 'FeatureCollection', features: [...features, area] }
}

export const LABEL_SOURCE_ID = 'plot-labels'
export const LABEL_LAYER_ID = 'plot-labels'
// Below this zoom the plot is too small on screen for readable measurements.
export const LABEL_MIN_ZOOM = 15
const LABEL_FONT = ['Noto Sans Regular']
const LABEL_SIZE_PX = 12
const AREA_LABEL_SIZE_PX = 14
const LABEL_TEXT_COLOUR = '#111111'
const LABEL_HALO_COLOUR = '#ffffff'
const LABEL_HALO_PX = 1.5

export const LABEL_LAYERS: readonly LayerSpecification[] = [
  {
    id: LABEL_LAYER_ID,
    type: 'symbol',
    source: LABEL_SOURCE_ID,
    minzoom: LABEL_MIN_ZOOM,
    layout: {
      'text-field': ['get', 'text'],
      'text-max-width': LABEL_MAX_WIDTH_EM,
      'text-font': LABEL_FONT,
      'text-size': ['case', ['==', ['get', 'kind'], 'area'], AREA_LABEL_SIZE_PX, LABEL_SIZE_PX],
      'text-allow-overlap': false,
      'text-ignore-placement': false,
    },
    paint: {
      'text-color': LABEL_TEXT_COLOUR,
      'text-halo-color': LABEL_HALO_COLOUR,
      'text-halo-width': LABEL_HALO_PX,
    },
  },
]
