import { useRef, useState } from 'react'
import type { Map as MapLibreMap } from 'maplibre-gl'
import styles from './App.module.css'
import { MapView } from './map/MapView'
import type { DrawMode } from './map/drawingModes'
import { HowToSteps, SampleSelect } from './panels/HowToPanel'
import { InputsPanel } from './panels/InputsPanel'
import { RulesPanel } from './panels/RulesPanel'
import { DesignPanel } from './panels/DesignPanel'
import { AdjustPanel } from './panels/AdjustPanel'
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
import { Logo } from './ui/Logo'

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
          <HowToSteps />
          <SampleSelect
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
          <AdjustPanel />
        </aside>
        <div className={styles.map} data-testid="map-area">
          <MapView
            mode={mode}
            drawError={drawError}
            onValidation={setDrawError}
            onFinish={() => setMode('select')}
            onModeChange={setMode}
            onMapReady={(map) => {
              mapRef.current = map
              attachLayer(map)
            }}
          />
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
