import { useState } from 'react'
import type { Map as MapLibreMap } from 'maplibre-gl'
import styles from './App.module.css'
import { MapView } from './map/MapView'
import { InputsPanel } from './panels/InputsPanel'
import { RulesPanel } from './panels/RulesPanel'
import { DesignPanel } from './panels/DesignPanel'
import { StatusPanel } from './panels/StatusPanel'
import { attachRenderLayer } from './render/attach'
import { appStore } from './state/store'
import { Alert } from './ui/Alert'
import { Button } from './ui/Button'

type DrawMode = 'polygon' | 'select'

const hints: Record<DrawMode, string> = {
  polygon: 'Click to place each corner. Click the first corner to close the plot.',
  select: 'Click an edge to mark the road. Drag a corner to reshape the plot.',
}

const attachLayer = (map: MapLibreMap) => attachRenderLayer(map, appStore)

export function App() {
  const [mode, setMode] = useState<DrawMode>('polygon')
  const [drawError, setDrawError] = useState<string | null>(null)
  return (
    <main className={styles.app}>
      <h1 className={styles.title}>Bangkok Plot Feasibility</h1>
      <div className={styles.workspace}>
        <div className={styles.map} data-testid="map-area">
          <MapView
            mode={mode}
            onValidation={setDrawError}
            onFinish={() => setMode('select')}
            onMapReady={attachLayer}
          />
          <div className={styles.mapTools}>
            <p className={styles.hint}>{hints[mode]}</p>
            {mode === 'select' && (
              <Button variant="secondary" onClick={() => setMode('polygon')}>
                Draw a new plot
              </Button>
            )}
            {drawError && <Alert tone="error" title={drawError} />}
          </div>
        </div>
        <aside className={styles.panel} aria-label="Plot feasibility">
          <StatusPanel />
          <InputsPanel />
          <DesignPanel />
          <RulesPanel />
        </aside>
      </div>
    </main>
  )
}
