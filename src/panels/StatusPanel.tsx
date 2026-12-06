import { useStore } from 'zustand'
import { appStore, type AppStore } from '../state/store'
import type { PlotIssue } from '../types/plot'
import { Alert } from '../ui/Alert'
import styles from './Panels.module.css'

const issueCopy: Record<PlotIssue, string> = {
  'too-few-points': 'Add at least three plot corners.',
  'self-intersecting': 'Plot edges cross. Move a corner to fix them.',
  'too-small': 'This plot is too small. Draw a larger plot.',
  'no-road-edge': 'Choose a road edge on the map.',
  'bad-road-width': 'Enter a road width greater than zero.',
}

export function StatusPanel({ store = appStore }: { store?: AppStore }) {
  const plot = useStore(store, (state) => state.plot)
  const result = useStore(store, (state) => state.result)
  const pending = useStore(store, (state) => state.pending)
  const engineError = useStore(store, (state) => state.engineError)
  return (
    <div className={styles.stack}>
      {!plot && <p className={styles.note}>Draw your plot on the map</p>}
      {pending && (
        <p className={styles.note} role="status">
          Updating…
        </p>
      )}
      {result?.kind === 'invalid' &&
        result.issues.map((issue) => <Alert key={issue} tone="error" title={issueCopy[issue]} />)}
      {engineError && (
        <Alert tone="error" title="Could not update the design">
          {engineError}
        </Alert>
      )}
    </div>
  )
}
