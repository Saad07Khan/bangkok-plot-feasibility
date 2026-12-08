import type { Map as MapLibreMap } from 'maplibre-gl'
import type { LngLat } from '../types/geometry'

export const START_PITCH = 50
const TURN_STEP_DEG = 45
const FOCUS_PADDING_PX = 80

type Camera = Pick<MapLibreMap, 'zoomIn' | 'zoomOut' | 'easeTo' | 'getBearing'>
type TiltCamera = Pick<MapLibreMap, 'easeTo' | 'getPitch'>
type FitCamera = Pick<MapLibreMap, 'getPitch' | 'getBearing'> & {
  fitBounds(
    bounds: [[number, number], [number, number]],
    options: { padding: number; pitch: number; bearing: number },
  ): unknown
}

export const cameraMoves = {
  zoomIn: (map: Camera) => map.zoomIn(),
  zoomOut: (map: Camera) => map.zoomOut(),
  turnLeft: (map: Camera) => map.easeTo({ bearing: map.getBearing() - TURN_STEP_DEG }),
  turnRight: (map: Camera) => map.easeTo({ bearing: map.getBearing() + TURN_STEP_DEG }),
  reset: (map: Camera) => map.easeTo({ bearing: 0, pitch: START_PITCH }),
}

export function isTilted(map: Pick<MapLibreMap, 'getPitch'>): boolean {
  return map.getPitch() > 0
}

// 2D is straight down; 3D returns to the start pitch. The bearing stays.
export function flatOrTilted(map: TiltCamera): void {
  map.easeTo({ pitch: isTilted(map) ? 0 : START_PITCH })
}

export function focusPlot(
  map: FitCamera,
  ring: readonly LngLat[],
  bearing = map.getBearing(),
): void {
  if (!ring.length) return
  const lngs = ring.map(([lng]) => lng)
  const lats = ring.map(([, lat]) => lat)
  map.fitBounds(
    [
      [Math.min(...lngs), Math.min(...lats)],
      [Math.max(...lngs), Math.max(...lats)],
    ],
    { padding: FOCUS_PADDING_PX, pitch: map.getPitch(), bearing },
  )
}
