import type { Map as MapLibreMap } from 'maplibre-gl'

const DRAG_THRESHOLD_PX = 3
const BEARING_DEG_PER_PX = 0.5
const PITCH_DEG_PER_PX = 0.25

type OrbitMap = Pick<MapLibreMap, 'getCanvas' | 'getBearing' | 'getPitch' | 'jumpTo' | 'panBy'> & {
  dragRotate: Pick<MapLibreMap['dragRotate'], 'isEnabled'>
}

// Left drag turns and tilts the view around its centre; Shift + drag moves the map.
export function attachOrbit(map: OrbitMap): () => void {
  let last: { x: number; y: number } | null = null
  let moving = false
  const down = (event: MouseEvent) => {
    if (event.button !== 0) return
    last = { x: event.clientX, y: event.clientY }
    moving = false
  }
  const move = (event: MouseEvent) => {
    if (!last) return
    // terra-draw switches dragRotate off while it drags a corner, so the drag is its.
    if (!map.dragRotate.isEnabled()) {
      last = null
      return
    }
    const dx = event.clientX - last.x
    const dy = event.clientY - last.y
    if (!moving && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return
    moving = true
    last = { x: event.clientX, y: event.clientY }
    if (event.shiftKey) map.panBy([-dx, -dy], { duration: 0 })
    else
      map.jumpTo({
        bearing: map.getBearing() + dx * BEARING_DEG_PER_PX,
        pitch: map.getPitch() - dy * PITCH_DEG_PER_PX,
      })
  }
  const up = () => {
    last = null
  }
  const canvas = map.getCanvas()
  canvas.addEventListener('mousedown', down)
  window.addEventListener('mousemove', move)
  window.addEventListener('mouseup', up)
  return () => {
    canvas.removeEventListener('mousedown', down)
    window.removeEventListener('mousemove', move)
    window.removeEventListener('mouseup', up)
  }
}
