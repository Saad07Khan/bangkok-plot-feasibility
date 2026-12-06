import type { Map as MapLibreMap } from 'maplibre-gl'

export const START_PITCH = 50
const TURN_STEP_DEG = 45

type Camera = Pick<MapLibreMap, 'zoomIn' | 'zoomOut' | 'easeTo' | 'getBearing'>

export const cameraMoves = {
  zoomIn: (map: Camera) => map.zoomIn(),
  zoomOut: (map: Camera) => map.zoomOut(),
  turnLeft: (map: Camera) => map.easeTo({ bearing: map.getBearing() - TURN_STEP_DEG }),
  turnRight: (map: Camera) => map.easeTo({ bearing: map.getBearing() + TURN_STEP_DEG }),
  reset: (map: Camera) => map.easeTo({ bearing: 0, pitch: START_PITCH }),
}
