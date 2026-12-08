import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { Map as MapLibreMap } from 'maplibre-gl'
import { useStore } from 'zustand'
import { appStore } from '../state/store'
import type { EdgeKey } from '../types/plot'
import type { DrawMode } from './drawingModes'
import { cameraMoves, flatOrTilted, focusPlot } from './camera'
import { MapControls } from './MapControls'
import { MapHints } from './MapHints'
import { MapToolbar } from './MapToolbar'
import { startMapSession, type MapViewState } from './mapSession'
import styles from './MapView.module.css'

type MapViewProps = {
  mode?: DrawMode
  drawError?: string | null
  onModeChange?(mode: DrawMode): void
  onValidation(reason: string | null): void
  onRoadSelect?(key: EdgeKey): void
  onMapReady?(map: MapLibreMap): void
  onFinish?(): void
}

export function MapView({
  mode = 'polygon',
  drawError = null,
  onValidation,
  onRoadSelect,
  onMapReady,
  onFinish,
  onModeChange,
}: MapViewProps) {
  const container = useRef<HTMLDivElement>(null)
  const session = useRef<ReturnType<typeof startMapSession> | null>(null)
  const [tilted, setTilted] = useState(true)
  const [buildingsShown, setBuildingsShown] = useState(true)
  const hasPlot = useStore(appStore, (state) => state.plot !== null)
  const reportValidation = useEffectEvent((reason: string | null) => onValidation(reason))
  const changeMode = useEffectEvent((next: DrawMode) => onModeChange?.(next))
  const selectRoad = useEffectEvent((key: EdgeKey) => onRoadSelect?.(key))
  const mapReady = useEffectEvent((map: MapLibreMap) => onMapReady?.(map))
  const finished = useEffectEvent(() => onFinish?.())
  const showView = useEffectEvent((view: MapViewState) => {
    setTilted(view.tilted)
    setBuildingsShown(view.buildingsShown)
  })

  useEffect(() => {
    if (!container.current) return
    const started = startMapSession(container.current, appStore, {
      onValidation: reportValidation,
      onFinish: finished,
      onModeChange: changeMode,
      onRoadPick: selectRoad,
      onReady: mapReady,
      onView: showView,
    })
    session.current = started
    return () => {
      session.current = null
      started.teardown()
    }
  }, [])

  useEffect(() => {
    session.current?.setMode(mode)
  }, [mode])

  const withMap = (action: (map: MapLibreMap) => void) => {
    if (session.current) action(session.current.map)
  }

  return (
    <div className={styles.frame}>
      <div className={styles.stage}>
        <MapToolbar
          mode={mode}
          onModeChange={(next) => onModeChange?.(next)}
          hasPlot={hasPlot}
          onFocus={() => withMap((map) => focusPlot(map, appStore.getState().plot?.ring ?? []))}
          tilted={tilted}
          onTilt={() => withMap(flatOrTilted)}
        />
        <div ref={container} className={styles.map} aria-label="Bangkok plot map" />
        <MapHints
          mode={mode}
          drawError={drawError}
          buildingsShown={buildingsShown}
          onDrawNew={() => onModeChange?.('polygon')}
        />
        <MapControls onMove={(move) => withMap(cameraMoves[move])} />
      </div>
    </div>
  )
}
