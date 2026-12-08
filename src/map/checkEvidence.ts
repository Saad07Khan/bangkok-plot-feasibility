import type { FeatureCollection, Geometry } from 'geojson'
import type { LayerSpecification } from 'maplibre-gl'
import { selectedHighlightId, type AppState } from '../state/store'
import type { EngineOk } from '../types/engine'
import type { PlotInput } from '../types/plot'
import { ringEdges } from './edges'
import { formatLengthM } from './format'
import { unproject } from '../geometry/projection'

export const CHECK_EVIDENCE_SOURCE = 'check-road-evidence'
type EvidenceProperties = { kind: 'edge' | 'area' | 'label'; text: string }
type EvidenceCollection = FeatureCollection<Geometry, EvidenceProperties>
export const EMPTY_EVIDENCE: EvidenceCollection = { type: 'FeatureCollection', features: [] }

export function roadEvidence(
  state: AppState,
  requested: PlotInput | null,
  result: EngineOk | null,
): EvidenceCollection {
  if (
    !result ||
    state.pending ||
    state.result !== result ||
    result.id !== state.latestRequestId ||
    !state.plot ||
    JSON.stringify(state.plot) !== JSON.stringify(requested)
  )
    return EMPTY_EVIDENCE
  const design = result.designs.find((design) => design.id === state.selectedDesignId)
  const selected = selectedHighlightId(result, design, state.selectedCheckId)
  const checks =
    design?.checks.filter(
      (check) => check.status === 'fail' && (!selected || check.id === selected),
    ) ?? []
  const targets = checks.flatMap((check) =>
    check.visual?.kind === 'roads' ? check.visual.roads : [],
  )
  const features: EvidenceCollection['features'] = []
  for (const edge of ringEdges(state.plot.ring)) {
    const target = targets.find((target) => target.key === edge.key)
    if (!target || !state.plot.roads.some((road) => road.key === edge.key)) continue
    features.push({
      type: 'Feature',
      properties: { kind: 'edge', text: '' },
      geometry: { type: 'LineString', coordinates: [[...edge.a], [...edge.b]] },
    })
    const strip = result.roads.find((strip) => strip.key === edge.key)
    if (target.reason === 'width' && strip && strip.strip[0])
      features.push({
        type: 'Feature',
        properties: { kind: 'area', text: '' },
        geometry: {
          type: 'Polygon',
          coordinates: [
            [...strip.strip, strip.strip[0]].map((point) => [...unproject(point, result.origin)]),
          ],
        },
      })
    const at = strip?.centreline[0]
    const position = at
      ? unproject({ x: (at[0].x + at[1].x) / 2, y: (at[0].y + at[1].y) / 2 }, result.origin)
      : [(edge.a[0] + edge.b[0]) / 2, (edge.a[1] + edge.b[1]) / 2]
    const actual = target.reason === 'width' ? 'Entered' : 'Frontage'
    features.push({
      type: 'Feature',
      properties: {
        kind: 'label',
        text: `${actual} ${formatLengthM(target.actual)} | Required ${formatLengthM(target.required)}`,
      },
      geometry: { type: 'Point', coordinates: [...position] },
    })
  }
  return { type: 'FeatureCollection', features }
}

const RED = '#dc2626'
export const CHECK_EVIDENCE_LAYERS: readonly LayerSpecification[] = [
  {
    id: 'check-road-area',
    type: 'fill',
    source: CHECK_EVIDENCE_SOURCE,
    filter: ['==', ['get', 'kind'], 'area'],
    paint: { 'fill-color': RED, 'fill-opacity': 0.3 },
  },
  {
    id: 'check-road-edge',
    type: 'line',
    source: CHECK_EVIDENCE_SOURCE,
    filter: ['==', ['get', 'kind'], 'edge'],
    layout: { 'line-cap': 'round' },
    paint: { 'line-color': RED, 'line-width': 8 },
  },
  {
    id: 'check-road-label',
    type: 'symbol',
    source: CHECK_EVIDENCE_SOURCE,
    filter: ['==', ['get', 'kind'], 'label'],
    layout: {
      'text-field': ['get', 'text'],
      'text-font': ['Noto Sans Regular'],
      'text-size': 12,
      'text-offset': [0, 1.5],
      'text-allow-overlap': false,
      'text-ignore-placement': false,
    },
    paint: { 'text-color': RED, 'text-halo-color': '#ffffff', 'text-halo-width': 1.5 },
  },
]
