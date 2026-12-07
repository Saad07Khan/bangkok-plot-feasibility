import { simplifyFreehand } from './drawingModes'
import { TerraDraw } from 'terra-draw'
import type { GeoJSONStoreFeatures, TerraDrawEventListeners } from 'terra-draw'
import { TerraDrawMapLibreGLAdapter } from 'terra-draw-maplibre-gl-adapter'
import { appStore } from '../state/store'
import type { PlotInput } from '../types/plot'
import { onMidpoint, rematchRoads } from './edges'
import { drawingModes, ringFromGeoJSON, validatePlot } from './drawingModes'
import type { DrawMode, ValidationCallback } from './drawingModes'
import { attachDrawingShortcuts } from './shortcuts'

export { ringFromGeoJSON, validatePlot } from './drawingModes'
export type { DrawMode } from './drawingModes'

const COORDINATE_PRECISION = 7

type MapLifecycle = {
  loaded(): boolean
  on(event: 'load', callback: () => void): unknown
  off(event: 'load', callback: () => void): unknown
}
export type DrawingOptions = {
  onValidation: ValidationCallback
  onFinish?(): void
  onModeChange?(mode: DrawMode): void
}

function startDrawing(map: MapLifecycle, options: DrawingOptions) {
  let activeMode: DrawMode = 'polygon'
  let rejectedStroke: string | null = null
  const reportValidation: ValidationCallback = (reason) => {
    if (activeMode === 'freehand' && reason?.includes('intersect')) rejectedStroke = reason
    options.onValidation(reason)
  }
  let plotId: string | number | undefined
  let selected = false
  const adapter = new TerraDrawMapLibreGLAdapter({ map, coordinatePrecision: COORDINATE_PRECISION })
  const draw = new TerraDraw({
    adapter,
    modes: drawingModes(reportValidation, (event) => {
      const ring = plotId === undefined ? null : ringFromGeoJSON(draw.getSnapshotFeature(plotId))
      return (
        !selected ||
        !ring ||
        !onMidpoint({ project: ([lng, lat]) => adapter.project(lng, lat) }, ring, {
          x: event.containerX,
          y: event.containerY,
        })
      )
    }),
  })
  let writing = false
  let editing = false
  let beforeEdit: PlotInput | null = null
  const mutate = (action: () => void) => {
    writing = true
    try {
      action()
    } finally {
      writing = false
    }
  }
  const removeOtherFeatures = (keep?: string | number) => {
    const ids = draw
      .getSnapshot()
      .flatMap((feature) => (feature.id !== undefined && feature.id !== keep ? [feature.id] : []))
    if (ids.length) draw.removeFeatures(ids)
  }
  const setMode = (mode: DrawMode) => {
    activeMode = mode
    rejectedStroke = null
    mutate(() => {
      draw.setMode(mode)
      removeOtherFeatures(plotId)
      if (mode === 'select' && plotId !== undefined) {
        draw.selectFeature(plotId)
        selected = true
      } else selected = false
    })
    options.onValidation(null)
    options.onModeChange?.(mode)
  }
  const cancel = () => {
    if (draw.getMode() !== 'select') setMode(appStore.getState().plot ? 'select' : 'polygon')
  }
  const restore = (plot: PlotInput | null) => {
    editing = false
    activeMode = plot ? 'select' : 'polygon'
    rejectedStroke = null
    mutate(() => {
      draw.setMode('polygon')
      removeOtherFeatures()
      plotId = undefined
      selected = false
      if (plot) {
        const first = plot.ring[0]
        if (!first) return
        const feature: GeoJSONStoreFeatures = {
          type: 'Feature',
          id: crypto.randomUUID(),
          properties: { mode: 'polygon' },
          geometry: {
            type: 'Polygon',
            coordinates: [[...plot.ring.map((point) => [...point]), [...first]]],
          },
        }
        const added = draw.addFeatures([feature])[0]
        if (!added?.valid) {
          options.onValidation('The plot could not be restored on the map.')
          return
        }
        plotId = feature.id
        draw.setMode('select')
        if (plotId !== undefined) draw.selectFeature(plotId)
        selected = true
      }
    })
    options.onModeChange?.(plot ? 'select' : 'polygon')
  }
  const publishEdit = () => {
    if (plotId === undefined) return
    const ring = ringFromGeoJSON(draw.getSnapshotFeature(plotId))
    const previous = appStore.getState().plot
    if (!ring || !previous || JSON.stringify(ring) === JSON.stringify(previous.ring)) return
    if (!editing) {
      beforeEdit = previous
      editing = true
    }
    const roads = rematchRoads(previous.ring, ring, previous.roads)
    mutate(() => appStore.getState().setPlot({ ring, roads }))
  }
  const change: TerraDrawEventListeners['change'] = (ids, type, context) => {
    if (
      writing ||
      (context && 'origin' in context && context.origin === 'api') ||
      plotId === undefined ||
      !ids.includes(plotId)
    )
      return
    if (type === 'delete' && !draw.getSnapshotFeature(plotId)) {
      plotId = undefined
      mutate(() => appStore.getState().deletePlot())
      setMode('polygon')
    } else if (draw.getMode() === 'select') publishEdit()
  }
  const finish: TerraDrawEventListeners['finish'] = (id, context) => {
    if (writing) return
    if (context.mode === 'select') {
      publishEdit()
      if (editing) {
        mutate(() => appStore.getState().commitPlot(appStore.getState().plot, beforeEdit))
        editing = false
      }
      return
    }
    if (context.action !== 'draw') return
    if (rejectedStroke) {
      const reason = rejectedStroke
      setMode(appStore.getState().plot ? 'select' : 'freehand')
      options.onValidation(reason)
      return
    }
    const feature = draw.getSnapshotFeature(id)
    if (!feature || !validatePlot(feature, 'finish', options.onValidation).valid) return
    let ring = ringFromGeoJSON(feature)
    if (!ring) return
    if (context.mode === 'freehand') {
      ring = simplifyFreehand(ring)
      const first = ring[0]
      if (ring.length < 3 || !first) {
        options.onValidation('Draw a plot with at least 3 corners.')
        return
      }
      const simplified: GeoJSONStoreFeatures = {
        ...feature,
        geometry: {
          type: 'Polygon',
          coordinates: [[...ring.map((point) => [...point]), [...first]]],
        },
      }
      if (!validatePlot(simplified, 'finish', options.onValidation).valid) return
    }
    let accepted = false
    mutate(() => {
      if (context.mode !== 'polygon') {
        const first = ring[0]
        if (!first) return
        const normalized: GeoJSONStoreFeatures = {
          type: 'Feature',
          id: crypto.randomUUID(),
          properties: { mode: 'polygon' },
          geometry: {
            type: 'Polygon',
            coordinates: [[...ring.map((point) => [...point]), [...first]]],
          },
        }
        const added = draw.addFeatures([normalized])[0]
        if (!added?.valid) {
          options.onValidation('The shape could not be made editable. Try drawing it again.')
          return
        }
        plotId = normalized.id
      } else plotId = id
      removeOtherFeatures(plotId)
      appStore.getState().commitPlot({ ring, roads: [] })
      accepted = true
    })
    if (!accepted) return
    setMode('select')
    options.onFinish?.()
  }
  const onSelect: TerraDrawEventListeners['select'] = (id) => {
    if (id === plotId) selected = true
  }
  // The plot is the only feature, so a stray click must not drop its corner handles.
  const onDeselect: TerraDrawEventListeners['deselect'] = (id) => {
    if (id !== plotId) return
    selected = false
    if (writing || draw.getMode() !== 'select') return
    // terra-draw finishes its own deselect after this event, so reselect once it has.
    queueMicrotask(() => {
      if (id === plotId && draw.getMode() === 'select' && draw.getSnapshotFeature(id))
        draw.selectFeature(id)
    })
  }
  draw.on('change', change)
  draw.on('finish', finish)
  draw.on('select', onSelect)
  draw.on('deselect', onDeselect)
  draw.start()
  draw.setMode('polygon')
  if (appStore.getState().plot) restore(appStore.getState().plot)
  const unsubscribe = appStore.subscribe((state, previous) => {
    if (writing || state.plot === previous.plot) return
    if (
      !state.plot ||
      !previous.plot ||
      JSON.stringify(state.plot.ring) !== JSON.stringify(previous.plot.ring)
    )
      restore(state.plot)
  })
  const detachShortcuts = attachDrawingShortcuts({
    cancel,
    canDelete: () => draw.getMode() === 'select' && selected,
    delete: () => appStore.getState().deletePlot(),
  })
  return {
    draw,
    setMode,
    teardown: () => {
      unsubscribe()
      detachShortcuts()
      draw.off('change', change)
      draw.off('finish', finish)
      draw.off('select', onSelect)
      draw.off('deselect', onDeselect)
      draw.stop()
    },
  }
}

export function createDrawing(map: MapLifecycle, options: DrawingOptions) {
  let active: ReturnType<typeof startDrawing> | undefined
  let disposed = false
  let requestedMode: DrawMode | undefined
  const load = () => {
    if (disposed || active) return
    active = startDrawing(map, options)
    if (requestedMode) active.setMode(requestedMode)
  }
  map.on('load', load)
  if (map.loaded()) load()
  return {
    get draw() {
      return active?.draw
    },
    setMode(mode: DrawMode) {
      requestedMode = mode
      if (active?.draw.getMode() !== mode) active?.setMode(mode)
    },
    teardown() {
      if (disposed) return
      disposed = true
      map.off('load', load)
      active?.teardown()
    },
  }
}
