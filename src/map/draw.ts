import {
  TerraDraw,
  TerraDrawPolygonMode,
  TerraDrawSelectMode,
  ValidateNotSelfIntersecting,
  ValidateMinAreaSquareMeters,
} from 'terra-draw'
import type { GeoJSONStoreFeatures, TerraDrawEventListeners } from 'terra-draw'
import { TerraDrawMapLibreGLAdapter } from 'terra-draw-maplibre-gl-adapter'
import { appStore } from '../state/store'
import type { LngLat } from '../types/geometry'
import { rematchRoads } from './edges'

const MIN_PLOT_AREA_M2 = 50
const COORDINATE_PRECISION = 7

type ValidationCallback = (reason: string | null) => void
export function validatePlot(
  feature: GeoJSONStoreFeatures,
  updateType: string,
  onValidation: ValidationCallback,
) {
  const intersection = ValidateNotSelfIntersecting(feature)
  if (!intersection.valid) {
    const reason = 'Plot edges must not intersect.'
    onValidation(reason)
    return { valid: false, reason }
  }
  if (updateType === 'finish' && !ValidateMinAreaSquareMeters(feature, MIN_PLOT_AREA_M2).valid) {
    const reason = `Draw a plot of at least ${MIN_PLOT_AREA_M2} m².`
    onValidation(reason)
    return { valid: false, reason }
  }
  onValidation(null)
  return { valid: true }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function ringFromGeoJSON(feature: unknown): LngLat[] | null {
  if (!isObject(feature) || !isObject(feature.geometry)) return null
  const { type, coordinates } = feature.geometry
  if (type !== 'Polygon' || !Array.isArray(coordinates) || coordinates.length !== 1) return null
  const outer: unknown = coordinates[0]
  if (!Array.isArray(outer)) return null
  const ring: LngLat[] = []
  for (const point of outer) {
    if (!Array.isArray(point) || point.length < 2) return null
    const [lng, lat] = point
    if (
      typeof lng !== 'number' ||
      typeof lat !== 'number' ||
      !Number.isFinite(lng) ||
      !Number.isFinite(lat) ||
      Math.abs(lng) > 180 ||
      Math.abs(lat) > 90
    )
      return null
    ring.push([lng, lat])
  }
  const first = ring[0]
  const last = ring.at(-1)
  if (first && last && first[0] === last[0] && first[1] === last[1]) ring.pop()
  return ring.length >= 3 ? ring : null
}

type MapLifecycle = {
  loaded(): boolean
  on(event: 'load', callback: () => void): unknown
  off(event: 'load', callback: () => void): unknown
}
export type DrawingOptions = { onValidation: ValidationCallback; onFinish?(): void }

function startDrawing(map: MapLifecycle, options: DrawingOptions) {
  const validation: NonNullable<
    ConstructorParameters<typeof TerraDrawPolygonMode>[0]
  >['validation'] = (feature, context) =>
    validatePlot(feature, context.updateType, options.onValidation)
  const draw = new TerraDraw({
    adapter: new TerraDrawMapLibreGLAdapter({ map, coordinatePrecision: COORDINATE_PRECISION }),
    modes: [
      new TerraDrawPolygonMode({ validation }),
      new TerraDrawSelectMode({
        flags: {
          polygon: {
            feature: {
              validation: (feature) => validatePlot(feature, 'finish', options.onValidation),
              coordinates: { draggable: true, midpoints: true, deletable: true },
            },
          },
        },
      }),
    ],
  })
  let plotId: string | number | undefined
  const writeFeature = (id: string | number, replace = false) => {
    const feature = draw.getSnapshotFeature(id)
    const ring = ringFromGeoJSON(feature)
    if (!ring) return
    const previous = appStore.getState().plot
    const roads = !replace && previous ? rematchRoads(previous.ring, ring, previous.roads) : []
    // Publish the matching pair before setRing, whose contract preserves existing roads.
    appStore.getState().setPlot({ ring, roads })
    appStore.getState().setRing(ring)
    plotId = id
  }
  const change: TerraDrawEventListeners['change'] = (ids) => {
    if (plotId === undefined) {
      const id = ids.find((id) => draw.getSnapshotFeature(id)?.properties.mode === 'polygon')
      if (id !== undefined) writeFeature(id, true)
    } else if (ids.includes(plotId)) {
      if (draw.getSnapshotFeature(plotId)) writeFeature(plotId)
      else {
        plotId = undefined
        appStore.getState().setPlot(null)
      }
    }
  }
  const finish: TerraDrawEventListeners['finish'] = (id, context) => {
    if (context.mode !== 'polygon' || context.action !== 'draw') return
    const replaced = plotId !== id
    const oldIds = draw
      .getSnapshot()
      .filter((feature) => feature.properties.mode === 'polygon' && feature.id !== id)
      .flatMap((feature) => (feature.id === undefined ? [] : [feature.id]))
    writeFeature(id, replaced)
    if (oldIds.length) draw.removeFeatures(oldIds)
    draw.setMode('select')
    draw.selectFeature(id)
    options.onFinish?.()
  }
  draw.on('change', change)
  draw.on('finish', finish)
  draw.start()
  draw.setMode('polygon')
  return {
    draw,
    teardown: () => {
      draw.off('change', change)
      draw.off('finish', finish)
      draw.stop()
    },
  }
}

export function createDrawing(map: MapLifecycle, options: DrawingOptions) {
  let active: ReturnType<typeof startDrawing> | undefined
  let disposed = false
  let requestedMode: 'polygon' | 'select' = 'polygon'
  const load = () => {
    if (disposed || active) return
    active = startDrawing(map, options)
    active.draw.setMode(requestedMode)
  }
  map.on('load', load)
  if (map.loaded()) load()
  return {
    get draw() {
      return active?.draw
    },
    setMode(mode: 'polygon' | 'select') {
      requestedMode = mode
      active?.draw.setMode(mode)
    },
    teardown() {
      if (disposed) return
      disposed = true
      map.off('load', load)
      active?.teardown()
    },
  }
}
