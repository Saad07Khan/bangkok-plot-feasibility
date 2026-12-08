import { useRef, useState } from 'react'
import type { Map as MapLibreMap } from 'maplibre-gl'
import styles from './App.module.css'
import { MapView } from './map/MapView'
import type { DrawMode } from './map/drawingModes'
import { DrawingToolbar } from './ui/DrawingToolbar'
import { HowToPanel } from './panels/HowToPanel'
import { InputsPanel } from './panels/InputsPanel'
import { RulesPanel } from './panels/RulesPanel'
import { DesignPanel } from './panels/DesignPanel'
import { StatusPanel } from './panels/StatusPanel'
import { ConceptsPanel } from './panels/ConceptsPanel'
import { ChecksPanel, type InspectorReveal } from './panels/ChecksPanel'
import { UnassessedPanel } from './panels/UnassessedPanel'
import { NotEvaluatedPanel } from './panels/NotEvaluatedPanel'
import { attachRenderLayer } from './render/attach'
import { loadSample } from './state/samples'
import { placeSample } from './state/sampleSites'
import { focusPlot } from './map/camera'
import { appStore } from './state/store'
import { Alert } from './ui/Alert'
import { Button } from './ui/Button'
import { Logo } from './ui/Logo'

const hints: Record<DrawMode, string> = {
  rectangle: 'Click one corner, then the opposite corner.',
  circle: 'Click the centre, then click to set the radius.',
  freehand: 'Click, then move to draw. Click again to close the plot.',
  polygon: 'Click to place each corner. Click the first corner to close the plot.',
  select: 'Click an edge to mark the road. Drag a corner to reshape the plot.',
}

const attachLayer = (map: MapLibreMap) => attachRenderLayer(map, appStore)

export function App() {
  const mapRef = useRef<MapLibreMap | null>(null)
  const [reveal, setReveal] = useState<InspectorReveal>()
  const [mode, setMode] = useState<DrawMode>('polygon')
  const [drawError, setDrawError] = useState<string | null>(null)
  return (
    <div className={styles.app}>
      <header className={styles.navbar}>
        <Logo />
        <h1 className={styles.title}>Bangkok Plot Feasibility</h1>
      </header>
      <main className={styles.workspace}>
        <aside className={`${styles.panel} ${styles.inputs}`} aria-label="Plot inputs">
          <HowToPanel
            onSample={(fixture) => {
              const map = mapRef.current
              if (!map) return
              const placed = placeSample(fixture)
              loadSample(appStore, placed.fixture, placed.centre)
              setMode('select')
              setDrawError(null)
              focusPlot(map, appStore.getState().plot?.ring ?? [], placed.bearingDeg)
            }}
          />
          <InputsPanel />
          <ConceptsPanel />
          <DesignPanel />
        </aside>
        <div className={styles.map} data-testid="map-area">
          <MapView
            mode={mode}
            onValidation={setDrawError}
            onFinish={() => setMode('select')}
            onModeChange={setMode}
            onMapReady={(map) => {
              mapRef.current = map
              attachLayer(map)
            }}
          />
          <div className={styles.mapTools}>
            <DrawingToolbar mode={mode} onModeChange={setMode} />
            <p className={styles.hint}>{hints[mode]}</p>
            {mode === 'select' && (
              <Button variant="secondary" onClick={() => setMode('polygon')}>
                Draw a new plot
              </Button>
            )}
            {drawError && <Alert tone="error" title={drawError} />}
          </div>
        </div>
        <aside className={`${styles.panel} ${styles.checks}`} aria-label="Plot checks">
          <StatusPanel
            onReveal={(designId, checkId) =>
              setReveal((previous) => ({
                designId,
                checkId,
                request: (previous?.request ?? 0) + 1,
              }))
            }
          />
          <ChecksPanel reveal={reveal} />
          <UnassessedPanel />
          <NotEvaluatedPanel />
          <RulesPanel />
        </aside>
      </main>
    </div>
  )
}
