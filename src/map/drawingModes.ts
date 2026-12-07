import {
  TerraDrawPolygonMode,
  TerraDrawRectangleMode,
  TerraDrawCircleMode,
  TerraDrawFreehandMode,
  TerraDrawSelectMode,
  ValidateNotSelfIntersecting,
  ValidateMinAreaSquareMeters,
} from 'terra-draw'
import type { GeoJSONStoreFeatures, TerraDrawMouseEvent } from 'terra-draw'
import { project } from '../geometry/projection'
import { simplifyRing } from '../geometry/simplify'
import type { LngLat } from '../types/geometry'
import { EDGE_PICK_RADIUS_PX } from './edges'
import { MIN_PLOT_AREA_M2 } from '../geometry/plot'

export type DrawMode = 'polygon' | 'rectangle' | 'circle' | 'freehand' | 'select'
// Twenty-four segments keep lot-sized circles smooth without crowding their road-pick targets.
export const CIRCLE_SEGMENTS = 24
export const FREEHAND_MIN_DISTANCE_PX = 12

export type ValidationCallback = (reason: string | null) => void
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
    const previous = ring.at(-1)
    if (!previous || previous[0] !== lng || previous[1] !== lat) ring.push([lng, lat])
  }
  const first = ring[0]
  const last = ring.at(-1)
  if (first && last && first[0] === last[0] && first[1] === last[1]) ring.pop()
  return ring.length >= 3 ? ring : null
}

export function drawingModes(
  onValidation: ValidationCallback,
  allowSelectClick: (event: TerraDrawMouseEvent) => boolean = () => true,
) {
  const validation: NonNullable<
    ConstructorParameters<typeof TerraDrawPolygonMode>[0]
  >['validation'] = (feature, context) => validatePlot(feature, context.updateType, onValidation)
  return [
    new TerraDrawPolygonMode({ validation, keyEvents: { cancel: null, finish: 'Enter' } }),
    new TerraDrawRectangleMode({
      validation,
      drawInteraction: 'click-move',
      keyEvents: { cancel: null, finish: 'Enter' },
    }),
    new TerraDrawCircleMode({
      validation,
      segments: CIRCLE_SEGMENTS,
      drawInteraction: 'click-move',
      keyEvents: { cancel: null, finish: 'Enter' },
    }),
    new TerraDrawFreehandMode({
      validation,
      minDistance: FREEHAND_MIN_DISTANCE_PX,
      drawInteraction: 'click-move',
      keyEvents: { cancel: null, finish: 'Enter' },
    }),
    new TerraDrawSelectMode({
      pointerDistance: EDGE_PICK_RADIUS_PX,
      pointerEvents: {
        leftClick: allowSelectClick,
        rightClick: true,
        contextMenu: false,
        onDragStart: true,
        onDrag: true,
        onDragEnd: true,
      },
      keyEvents: { delete: null, deselect: 'Escape', rotate: null, scale: null },
      flags: {
        polygon: {
          feature: {
            validation: (feature) => validatePlot(feature, 'finish', onValidation),
            coordinates: { draggable: true, midpoints: { draggable: true }, deletable: true },
          },
        },
      },
    }),
  ]
}

export const FREEHAND_SIMPLIFY_TOLERANCE_M = 0.5

export function simplifyFreehand(ring: readonly LngLat[]): LngLat[] {
  const origin = ring[0]
  if (!origin) return []
  const local = ring.map((point) => ({ ...project(point, origin), point }))
  return simplifyRing(local, FREEHAND_SIMPLIFY_TOLERANCE_M).map(({ point }) => point)
}
