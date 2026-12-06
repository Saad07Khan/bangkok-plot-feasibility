import type { Map as MapLibreMap } from 'maplibre-gl'
import type { AppStore } from '../state/store'
import type { EdgeKey } from '../types/plot'
import { isTilted } from './camera'
import { attachContextBuildings } from './contextBuildings'
import { createDrawing } from './draw'
import type { DrawMode } from './drawingModes'
import { attachEdgePicking } from './edgePicking'
import { createMap } from './map'
import { attachPlotOverlays } from './plotOverlays'

// The click that closes a polygon reaches the map after the drawing has switched to select mode.
const CLOSING_CLICK_MS = 300
// OpenFreeMap's building-3d layer starts at this zoom.
export const BUILDINGS_MIN_ZOOM = 14

export type MapViewState = { readonly tilted: boolean; readonly buildingsShown: boolean }

export type MapSessionEvents = {
  onValidation(reason: string | null): void
  onFinish(): void
  onModeChange(mode: DrawMode): void
  onRoadPick(key: EdgeKey): void
  onReady(map: MapLibreMap): void
  onView(view: MapViewState): void
}

// Creates the map and drawing, and once loaded adds the plot overlays, edge picking and building hiding.
export function startMapSession(container: HTMLElement, store: AppStore, events: MapSessionEvents) {
  const { map, teardown: removeMap } = createMap(container)
  let ignoreClicksUntil = 0
  let clearHover = () => {}
  const isSelecting = () => drawing.draw?.getMode() === 'select'
  const drawing = createDrawing(map, {
    onValidation: events.onValidation,
    onFinish: () => {
      ignoreClicksUntil = performance.now() + CLOSING_CLICK_MS
      events.onFinish()
    },
    onModeChange: (mode) => {
      if (mode !== 'select') clearHover()
      events.onModeChange(mode)
    },
  })
  const reportView = () =>
    events.onView({ tilted: isTilted(map), buildingsShown: map.getZoom() >= BUILDINGS_MIN_ZOOM })
  const detachers: (() => void)[] = []
  const load = () => {
    const overlays = attachPlotOverlays(map, store)
    const picking = attachEdgePicking(map, store, {
      canPick: () => isSelecting() && performance.now() >= ignoreClicksUntil,
      onHover: overlays.setHover,
      onPick: events.onRoadPick,
    })
    clearHover = picking.clearHover
    detachers.push(picking.detach, overlays.detach, attachContextBuildings(map, store))
    reportView()
    events.onReady(map)
  }
  map.on('load', load)
  map.on('pitchend', reportView)
  map.on('zoomend', reportView)

  return {
    map,
    setMode(mode: DrawMode) {
      if (mode !== 'select') clearHover()
      drawing.setMode(mode)
    },
    teardown() {
      map.off('load', load)
      map.off('pitchend', reportView)
      map.off('zoomend', reportView)
      for (const detach of detachers.splice(0)) detach()
      drawing.teardown()
      removeMap()
    },
  }
}
