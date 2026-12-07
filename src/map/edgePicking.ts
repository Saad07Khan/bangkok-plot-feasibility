import type { AppStore } from '../state/store'
import type { LngLat, Vec2 } from '../types/geometry'
import type { EdgeKey } from '../types/plot'
import { straightEdgeKeys } from '../geometry/plot'
import { nearestEdge } from './edges'
import type { ScreenProjector } from './labels'

export const DEFAULT_ROAD_WIDTH_M = 12
const POINTER_CURSOR = 'pointer'

type PointerEvent = { readonly point: Vec2; readonly originalEvent?: { readonly buttons?: number } }
type PointerType = 'click' | 'mousedown' | 'touchstart' | 'mousemove' | 'mouseout'
export type PickMap = ScreenProjector & {
  getCanvas(): { style: { cursor: string } }
  on(type: PointerType, listener: (event: PointerEvent) => void): unknown
  off(type: PointerType, listener: (event: PointerEvent) => void): unknown
}

export type PickOptions = {
  canPick(): boolean
  onHover(key: EdgeKey | null): void
  onPick(key: EdgeKey): void
}

// Hover highlights a whole plot edge; a click marks it as a road (12 m by default) and selects it.
export function attachEdgePicking(map: PickMap, store: AppStore, options: PickOptions) {
  let hovered: EdgeKey | null = null
  let pressedRing: unknown = null
  const screen = { project: (p: LngLat) => map.project([p[0], p[1]]) }
  const edgeAt = (point: Vec2) => {
    const { plot } = store.getState()
    return plot && options.canPick() ? nearestEdge(screen, plot.ring, point) : null
  }
  const setHover = (key: EdgeKey | null) => {
    if (key === hovered) return
    // terra-draw owns the cursor while nothing is hovered.
    if (!key && hovered) map.getCanvas().style.cursor = ''
    hovered = key
    options.onHover(key)
  }
  const move = (event: PointerEvent) => {
    const key = event.originalEvent?.buttons ? null : edgeAt(event.point)
    setHover(key)
    // terra-draw sets its own cursor on every pointer move, just before this handler runs.
    if (key) map.getCanvas().style.cursor = POINTER_CURSOR
  }
  const leave = () => setHover(null)
  const press = () => {
    pressedRing = store.getState().plot?.ring
  }
  const click = (event: PointerEvent) => {
    const { plot } = store.getState()
    // terra-draw handles the press first; if it inserted or moved a corner, the click was the handle's.
    if (!plot || plot.ring !== pressedRing) return
    const clicked = edgeAt(event.point)
    if (!clicked) return
    const sameEdge = straightEdgeKeys(plot.ring, clicked)
    const key = plot.roads.find((road) => sameEdge.includes(road.key))?.key ?? clicked
    if (!plot.roads.some((road) => road.key === key))
      store.getState().setRoad(key, DEFAULT_ROAD_WIDTH_M)
    store.getState().selectRoad(key)
    options.onPick(key)
  }
  const unsubscribe = store.subscribe((state, prev) => {
    if (state.plot !== prev.plot && !state.plot) setHover(null)
  })
  map.on('mousedown', press)
  map.on('touchstart', press)
  map.on('mousemove', move)
  map.on('mouseout', leave)
  map.on('click', click)
  return {
    clearHover: leave,
    detach() {
      unsubscribe()
      map.off('mousedown', press)
      map.off('touchstart', press)
      map.off('mousemove', move)
      map.off('mouseout', leave)
      map.off('click', click)
      setHover(null)
    },
  }
}
