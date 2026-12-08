import { useRef, useState } from 'react'
import type { Map as MapLibreMap } from 'maplibre-gl'
import styles from './App.module.css'
import { MapView } from './map/MapView'
import type { DrawMode } from './map/drawingModes'
import { SampleSelect } from './panels/HowToPanel'
import { InputsPanel } from './panels/InputsPanel'
import { DesignPanel } from './panels/DesignPanel'
import { AdjustPanel } from './panels/AdjustPanel'
import { ConceptsPanel } from './panels/ConceptsPanel'
import { AssessmentPanel } from './panels/AssessmentPanel'
import { ResultPlaceholder } from './panels/ResultPlaceholder'
import { attachRenderLayer } from './render/attach'
import { loadSample } from './state/samples'
import { placeSample } from './state/sampleSites'
import { focusPlot } from './map/camera'
import { appStore } from './state/store'
import { Dock } from './shell/Dock'
import { Navbar } from './shell/Navbar'
import { SidePanel } from './shell/SidePanel'
import { useWorkspaceLayout } from './shell/useWorkspaceLayout'

const attachLayer = (map: MapLibreMap) => attachRenderLayer(map, appStore)
const DOCK_ID = 'plot-dock'
const PANEL_ID = 'assessment-panel'

export function App() {
  const mapRef = useRef<MapLibreMap | null>(null)
  const layout = useWorkspaceLayout()
  const [mode, setMode] = useState<DrawMode>('polygon')
  const [drawError, setDrawError] = useState<string | null>(null)
  return (
    <div className={styles.app}>
      <Navbar
        dockOpen={layout.dockOpen}
        panelOpen={layout.panelOpen}
        dockId={DOCK_ID}
        panelId={PANEL_ID}
        onToggleDock={layout.toggleDock}
        onTogglePanel={layout.togglePanel}
        onHelp={layout.showHelp}
      />
      <main className={styles.workspace} data-panel-open={layout.panelOpen}>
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
        <div className={styles.dock}>
          <Dock id={DOCK_ID} open={layout.dockOpen} onToggle={layout.toggleDock}>
            <InputsPanel
              sample={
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
              }
            />
            <ConceptsPanel />
            <AdjustPanel />
            <DesignPanel />
            <ResultPlaceholder />
          </Dock>
        </div>
        <div className={styles.panel}>
          <SidePanel id={PANEL_ID} open={layout.panelOpen} onToggle={layout.togglePanel}>
            <AssessmentPanel
              tab={layout.tab}
              onTabChange={layout.setTab}
              reveal={layout.reveal}
              onReveal={layout.revealCheck}
            />
          </SidePanel>
        </div>
      </main>
    </div>
  )
}
