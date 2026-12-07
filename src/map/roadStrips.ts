import type { Feature, FeatureCollection, Geometry, Position } from 'geojson'
import type { FilterSpecification, LayerSpecification, SymbolLayerSpecification } from 'maplibre-gl'
import { unionAreas } from '../geometry/polygons'
import { unproject } from '../geometry/projection'
import type { RoadStrip } from '../types/engine'
import type { LngLat, Ring, Vec2 } from '../types/geometry'
import type { PlotInput } from '../types/plot'
import { formatLengthM } from './format'

export const ASSUMED_ROW_LABEL = 'Assumed right of way'
// The cross-section sits a quarter of the way along the strip, clear of the centre label.
const SECTION_AT = 0.25

export type StripKind = 'area' | 'centreline' | 'section' | 'width'
export type StripProperties = { readonly kind: StripKind; readonly text: string }
export type StripCollection = FeatureCollection<Geometry, StripProperties>

export const EMPTY_STRIPS: StripCollection = { type: 'FeatureCollection', features: [] }

function feature(
  geometry: Geometry,
  kind: StripKind,
  text = '',
): Feature<Geometry, StripProperties> {
  return { type: 'Feature', properties: { kind, text }, geometry }
}

function positions(points: readonly Vec2[], origin: LngLat): Position[] {
  return points.map((point) => [...unproject(point, origin)])
}

function closed(ring: Ring, origin: LngLat): Position[] {
  const first = ring[0]
  return positions(first ? [...ring, first] : [], origin)
}

// Arrowhead size as a share of the road width, capped so narrow roads stay readable.
const ARROW_SHARE = 0.15
const ARROW_MAX_M = 1.5

function arrowHeads(ends: readonly Vec2[], along: Vec2, outward: Vec2, sizeM: number): Vec2[][] {
  return ends.map((end, i) => {
    const sign = i === 0 ? -1 : 1
    const back = { x: end.x - outward.x * sign * sizeM, y: end.y - outward.y * sign * sizeM }
    return [
      { x: back.x + along.x * sizeM * 0.6, y: back.y + along.y * sizeM * 0.6 },
      end,
      { x: back.x - along.x * sizeM * 0.6, y: back.y - along.y * sizeM * 0.6 },
    ]
  })
}

const pieceLengthM = ([a, b]: readonly [Vec2, Vec2]) => Math.hypot(b.x - a.x, b.y - a.y)

// The cross-section and width label sit on the longest piece of the centreline.
function sectionAndWidth(strip: RoadStrip, origin: LngLat): Feature<Geometry, StripProperties>[] {
  const longest = [...strip.centreline].sort((p, q) => pieceLengthM(q) - pieceLengthM(p))[0]
  if (!longest) return []
  const [a, b] = longest
  const lengthM = pieceLengthM(longest)
  if (lengthM === 0) return []
  const half = strip.widthM / 2
  const nx = (-(b.y - a.y) / lengthM) * half
  const ny = ((b.x - a.x) / lengthM) * half
  const at = { x: a.x + (b.x - a.x) * SECTION_AT, y: a.y + (b.y - a.y) * SECTION_AT }
  const ends = [
    { x: at.x - nx, y: at.y - ny },
    { x: at.x + nx, y: at.y + ny },
  ]
  const along = { x: (b.x - a.x) / lengthM, y: (b.y - a.y) / lengthM }
  const outward = { x: nx / half, y: ny / half }
  const sizeM = Math.min(strip.widthM * ARROW_SHARE, ARROW_MAX_M)
  return [
    feature({ type: 'LineString', coordinates: positions(ends, origin) }, 'section'),
    ...arrowHeads(ends, along, outward, sizeM).map((head) =>
      feature({ type: 'LineString', coordinates: positions(head, origin) }, 'section'),
    ),
    feature(
      { type: 'Point', coordinates: [...unproject(at, origin)] },
      'width',
      `${formatLengthM(strip.widthM)} road width`,
    ),
  ]
}

export function roadStripFeatures(strips: readonly RoadStrip[], origin: LngLat): StripCollection {
  if (!strips.length) return EMPTY_STRIPS
  // One merged area, so corner overlaps are not drawn twice as dark.
  const areas = unionAreas(strips.map((s) => [{ outer: s.strip, holes: [] }])).map((polygon) =>
    feature(
      {
        type: 'Polygon',
        coordinates: [polygon.outer, ...polygon.holes].map((ring) => closed(ring, origin)),
      },
      'area',
    ),
  )
  const lines = strips.flatMap((strip) => [
    ...strip.centreline.map((piece) =>
      feature(
        { type: 'LineString', coordinates: positions(piece, origin) },
        'centreline',
        ASSUMED_ROW_LABEL,
      ),
    ),
    ...sectionAndWidth(strip, origin),
  ])
  return { type: 'FeatureCollection', features: [...areas, ...lines] }
}

// A removed road's strip goes at once; a reshaped plot keeps its strips until the new result lands.
export function visibleStrips(
  strips: readonly RoadStrip[],
  requested: PlotInput | null,
  current: PlotInput | null,
): readonly RoadStrip[] {
  if (!current) return []
  if (!requested || JSON.stringify(requested.ring) !== JSON.stringify(current.ring)) return strips
  const keys = new Set(current.roads.map((road) => road.key))
  return strips.filter((strip) => keys.has(strip.key))
}

export const STRIP_SOURCE_ID = 'road-strips'
const STRIP_FILL_COLOUR = '#94a3b8'
const STRIP_FILL_OPACITY = 0.35
const STRIP_LINE_COLOUR = '#475569'
const STRIP_OUTLINE_PX = 1
const CENTRELINE_PX = 1.5
const CENTRELINE_DASH = [4, 3]
const SECTION_PX = 1.5
const STRIP_FONT = ['Noto Sans Regular']
const STRIP_TEXT_PX = 12
const STRIP_TEXT_COLOUR = '#1e293b'
const STRIP_HALO_COLOUR = '#ffffff'
const STRIP_HALO_PX = 1.5

const kindIs = (kind: StripKind): FilterSpecification => ['==', ['get', 'kind'], kind]

const stripText: SymbolLayerSpecification['layout'] = {
  'text-field': ['get', 'text'],
  'text-font': STRIP_FONT,
  'text-size': STRIP_TEXT_PX,
  'text-allow-overlap': true,
  'text-ignore-placement': true,
}
const stripTextPaint: SymbolLayerSpecification['paint'] = {
  'text-color': STRIP_TEXT_COLOUR,
  'text-halo-color': STRIP_HALO_COLOUR,
  'text-halo-width': STRIP_HALO_PX,
}

export const STRIP_LAYERS: readonly LayerSpecification[] = [
  {
    id: 'road-strip-fill',
    type: 'fill',
    source: STRIP_SOURCE_ID,
    filter: kindIs('area'),
    paint: { 'fill-color': STRIP_FILL_COLOUR, 'fill-opacity': STRIP_FILL_OPACITY },
  },
  {
    id: 'road-strip-outline',
    type: 'line',
    source: STRIP_SOURCE_ID,
    filter: kindIs('area'),
    paint: { 'line-color': STRIP_LINE_COLOUR, 'line-width': STRIP_OUTLINE_PX },
  },
  {
    id: 'road-strip-centreline',
    type: 'line',
    source: STRIP_SOURCE_ID,
    filter: kindIs('centreline'),
    paint: {
      'line-color': STRIP_LINE_COLOUR,
      'line-width': CENTRELINE_PX,
      'line-dasharray': CENTRELINE_DASH,
    },
  },
  {
    id: 'road-strip-section',
    type: 'line',
    source: STRIP_SOURCE_ID,
    filter: kindIs('section'),
    paint: { 'line-color': STRIP_LINE_COLOUR, 'line-width': SECTION_PX },
  },
  {
    id: 'road-strip-width',
    type: 'symbol',
    source: STRIP_SOURCE_ID,
    filter: kindIs('width'),
    layout: stripText,
    paint: stripTextPaint,
  },
  {
    id: 'road-strip-title',
    type: 'symbol',
    source: STRIP_SOURCE_ID,
    filter: kindIs('centreline'),
    layout: { ...stripText, 'symbol-placement': 'line-center' },
    paint: stripTextPaint,
  },
]
