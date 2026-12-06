import styles from './App.module.css'
import { InputsPanel } from './panels/InputsPanel'
import { RulesPanel } from './panels/RulesPanel'
import { DesignPanel } from './panels/DesignPanel'
import { StatusPanel } from './panels/StatusPanel'

export function App() {
  return (
    <main className={styles.app}>
      <h1 className={styles.title}>Bangkok Plot Feasibility</h1>
      <div className={styles.workspace}>
        <div className={styles.map} data-testid="map-area" />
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
