import { useEffect, useEffectEvent, useRef } from 'react'
import type { Map as MapLibreMap } from 'maplibre-gl'
import { appStore } from '../state/store'
import type { EdgeKey } from '../types/plot'
import { createDrawing } from './draw'
import type { DrawMode } from './drawingModes'
import { nearestEdge } from './edges'
import { cameraMoves } from './camera'
import { createMap } from './map'
import { MapControls } from './MapControls'
import styles from './MapView.module.css'

const DEFAULT_ROAD_WIDTH_M = 12
// The click that closes a polygon reaches the map after the drawing has switched to select mode.
const CLOSING_CLICK_MS = 300

type MapViewProps = {
  mode?: DrawMode
  onModeChange?(mode: DrawMode): void
  onValidation(reason: string | null): void
  onRoadSelect?(key: EdgeKey): void
  onMapReady?(map: MapLibreMap): void
  onFinish?(): void
}

export function MapView({
  mode = 'polygon',
  onValidation,
  onRoadSelect,
  onMapReady,
  onFinish,
  onModeChange,
}: MapViewProps) {
  const container = useRef<HTMLDivElement>(null)
  const drawing = useRef<ReturnType<typeof createDrawing> | null>(null)
  const reportValidation = useEffectEvent((reason: string | null) => onValidation(reason))
  const changeMode = useEffectEvent((mode: DrawMode) => onModeChange?.(mode))
  const selectRoad = useEffectEvent((key: EdgeKey) => onRoadSelect?.(key))
  const mapReady = useEffectEvent((map: MapLibreMap) => onMapReady?.(map))
  const ignoreClicksUntil = useRef(0)
  const mapRef = useRef<MapLibreMap | null>(null)
  const finished = useEffectEvent(() => {
    ignoreClicksUntil.current = performance.now() + CLOSING_CLICK_MS
    onFinish?.()
  })

  useEffect(() => {
    if (!container.current) return
    const { map, teardown } = createMap(container.current)
    mapRef.current = map
    const controller = createDrawing(map, {
      onValidation: reportValidation,
      onFinish: finished,
      onModeChange: changeMode,
    })
    drawing.current = controller
    const click = (event: { point: { x: number; y: number } }) => {
      if (performance.now() < ignoreClicksUntil.current) return
      const plot = appStore.getState().plot
      if (controller.draw?.getMode() !== 'select' || !plot) return
      const key = nearestEdge(
        { project: (point) => map.project([point[0], point[1]]) },
        plot.ring,
        event.point,
      )
      if (!key) return
      if (!plot.roads.some((road) => road.key === key))
        appStore.getState().setRoad(key, DEFAULT_ROAD_WIDTH_M)
      appStore.getState().selectRoad(key)
      selectRoad(key)
    }
    const load = () => mapReady(map)
    map.on('click', click)
    map.on('load', load)
    return () => {
      map.off('click', click)
      map.off('load', load)
      controller.teardown()
      drawing.current = null
      mapRef.current = null
      teardown()
    }
  }, [])

  useEffect(() => {
    drawing.current?.setMode(mode)
  }, [mode])

  return (
    <>
      <div ref={container} className={styles.map} aria-label="Bangkok plot map" />
      <MapControls
        onMove={(move) => {
          if (mapRef.current) cameraMoves[move](mapRef.current)
        }}
      />
    </>
  )
}
