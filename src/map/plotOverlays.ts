import {
  crossingEdges,
  EMPTY_INVALID_PLOT,
  INVALID_PLOT_LAYERS,
  INVALID_PLOT_SOURCE,
} from './invalidPlot'
import {
  roadEvidence,
  CHECK_EVIDENCE_LAYERS,
  CHECK_EVIDENCE_SOURCE,
  EMPTY_EVIDENCE,
} from './checkEvidence'
import { EMPTY_SETBACKS, SETBACK_LAYERS, SETBACK_SOURCE_ID, setbackFeatures } from './setbacks'
import {
  selectDesignOverrides,
  selectSelectedDesign,
  type AppState,
  type AppStore,
} from '../state/store'
import type { EngineOk } from '../types/engine'
import type { EdgeKey, PlotInput } from '../types/plot'
import {
  EMPTY_LABELS,
  LABEL_LAYERS,
  LABEL_SOURCE_ID,
  plotLabels,
  type ScreenProjector,
} from './labels'
import { geoJsonOverlay, type OverlayMap } from './overlay'
import { ZONE_AREAS, ZONE_LAYERS, ZONE_SOURCE_ID } from './zoneAreas'
import { EDGE_LAYERS, EDGE_SOURCE_ID, edgeFeatures, HOVER_LAYER_ID, hoverFilter } from './plotEdges'
import {
  EMPTY_STRIPS,
  roadStripFeatures,
  STRIP_LAYERS,
  STRIP_SOURCE_ID,
  visibleStrips,
} from './roadStrips'

export { LABEL_LAYER_ID } from './labels'

export const PLOT_OVERLAY_LAYER_IDS = [
  ...EDGE_LAYERS,
  ...LABEL_LAYERS,
  ...STRIP_LAYERS,
  ...SETBACK_LAYERS,
  ...CHECK_EVIDENCE_LAYERS,
  ...INVALID_PLOT_LAYERS,
  ...ZONE_LAYERS,
].map((layer) => layer.id)

type ViewEvent = 'moveend' | 'resize' | 'style.load'
export type PlotOverlayMap = OverlayMap &
  ScreenProjector & {
    on(type: ViewEvent, listener: () => void): unknown
    off(type: ViewEvent, listener: () => void): unknown
  }

export type PlotOverlays = {
  setHover(key: EdgeKey | null): void
  detach(): void
}

// The result that strips come from, with the plot its request was sent for.
type StripSource = { readonly result: EngineOk; readonly requested: PlotInput | null }

// Plot labels, road edge marks and road strips as MapLibre layers, fed straight from the store.
export function attachPlotOverlays(map: PlotOverlayMap, store: AppStore): PlotOverlays {
  const labels = geoJsonOverlay(map, LABEL_SOURCE_ID, LABEL_LAYERS, 'top')
  const edges = geoJsonOverlay(map, EDGE_SOURCE_ID, EDGE_LAYERS, 'top')
  const strips = geoJsonOverlay(map, STRIP_SOURCE_ID, STRIP_LAYERS, 'ground')
  const setbacks = geoJsonOverlay(map, SETBACK_SOURCE_ID, SETBACK_LAYERS, 'ground')
  const evidence = geoJsonOverlay(map, CHECK_EVIDENCE_SOURCE, CHECK_EVIDENCE_LAYERS, 'top')
  const invalid = geoJsonOverlay(map, INVALID_PLOT_SOURCE, INVALID_PLOT_LAYERS, 'top')
  const zone = geoJsonOverlay(map, ZONE_SOURCE_ID, ZONE_LAYERS, 'ground')
  zone.setData(ZONE_AREAS)
  const overlays = [zone, strips, setbacks, edges, labels, evidence, invalid]
  let hover: EdgeKey | null = null
  let requested: PlotInput | null = store.getState().plot
  let stripSource: StripSource | null = null
  const signature = (state: AppState) =>
    JSON.stringify([
      state.plot,
      state.buildingType,
      state.selectedDesignId,
      selectDesignOverrides(state, state.selectedDesignId),
    ])
  let requestedSignature = signature(store.getState())
  let evidenceSignature = requestedSignature
  const refreshEvidence = (state: AppState) => {
    const fresh = evidenceSignature === signature(state)
    evidence.setData(
      fresh
        ? roadEvidence(state, stripSource?.requested ?? null, stripSource?.result ?? null)
        : EMPTY_EVIDENCE,
    )
    invalid.setData(
      fresh &&
        !state.pending &&
        state.result?.kind === 'invalid' &&
        state.result.id === state.latestRequestId &&
        state.result.issues.includes('self-intersecting')
        ? crossingEdges(state.plot)
        : EMPTY_INVALID_PLOT,
    )
  }

  const refreshLabels = () => {
    const { plot } = store.getState()
    labels.setData(plot ? plotLabels(plot, map) : EMPTY_LABELS)
  }
  const refreshEdges = ({ plot, selectedRoadKey }: AppState) =>
    edges.setData(edgeFeatures(plot, selectedRoadKey))
  const refreshStrips = ({ plot }: AppState) => {
    if (!stripSource || !plot) return strips.setData(EMPTY_STRIPS)
    const shown = visibleStrips(stripSource.result.roads, stripSource.requested, plot)
    strips.setData(roadStripFeatures(shown, stripSource.result.origin))
  }
  const refreshSetbacks = (state: AppState) => {
    const ground = selectSelectedDesign(state)?.floors[0]
    setbacks.setData(
      state.plot && stripSource ? setbackFeatures(stripSource.result, map, ground) : EMPTY_SETBACKS,
    )
  }
  const applyLayers = ({ layers }: AppState) => {
    setbacks.setVisible(layers.setbacks)
    zone.setVisible(layers.zone)
    labels.setVisible(layers.labels)
    strips.setVisible(layers.roads)
    evidence.setVisible(layers.roads)
  }
  const install = () => {
    for (const overlay of overlays) overlay.install()
    map.setFilter(HOVER_LAYER_ID, hoverFilter(hover))
  }

  const onChange = (state: AppState, prev: AppState) => {
    if (state.latestRequestId !== prev.latestRequestId) {
      requested = state.plot
      requestedSignature = signature(state)
    }
    if (state.result !== prev.result) {
      evidenceSignature = requestedSignature
      if (state.result?.kind === 'ok') stripSource = { result: state.result, requested }
      else if (!state.result) stripSource = null
    }
    if (state.plot !== prev.plot) refreshLabels()
    if (state.plot !== prev.plot || state.selectedRoadKey !== prev.selectedRoadKey)
      refreshEdges(state)
    if (state.plot !== prev.plot || state.result !== prev.result) refreshStrips(state)
    if (
      state.plot !== prev.plot ||
      state.result !== prev.result ||
      state.selectedDesignId !== prev.selectedDesignId
    )
      refreshSetbacks(state)
    refreshEvidence(state)
    if (state.layers !== prev.layers) applyLayers(state)
  }

  install()
  const initial = store.getState()
  refreshLabels()
  refreshEdges(initial)
  if (initial.result?.kind === 'ok') stripSource = { result: initial.result, requested }
  refreshStrips(initial)
  refreshSetbacks(initial)
  refreshEvidence(initial)
  applyLayers(initial)
  const unsubscribe = store.subscribe(onChange)
  const refreshView = () => {
    refreshLabels()
    refreshSetbacks(store.getState())
  }
  map.on('moveend', refreshView)
  map.on('resize', refreshView)
  map.on('style.load', install)

  return {
    setHover(key) {
      if (key === hover) return
      hover = key
      if (map.getLayer(HOVER_LAYER_ID)) map.setFilter(HOVER_LAYER_ID, hoverFilter(key))
    },
    detach() {
      unsubscribe()
      map.off('moveend', refreshView)
      map.off('resize', refreshView)
      map.off('style.load', install)
      for (const overlay of overlays) overlay.remove()
    },
  }
}
