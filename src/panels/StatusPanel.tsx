import { useStore } from 'zustand'
import { appStore, selectSelectedDesign, type AppStore } from '../state/store'
import { StatusChip } from '../ui/StatusChip'
import { statusLine, type StatusLine } from './statusLine'
import styles from './Panels.module.css'

function Line({ line }: { line: StatusLine }) {
  if (line.tone === 'error')
    return (
      <p role="alert" className={styles.error}>
        {line.text}
      </p>
    )
  if (line.tone === 'empty') return <p className={styles.note}>{line.text}</p>
  return <StatusChip status={line.tone} label={line.text} />
}

export function StatusPanel({ store = appStore }: { store?: AppStore }) {
  const plot = useStore(store, (state) => state.plot)
  const result = useStore(store, (state) => state.result)
  const engineError = useStore(store, (state) => state.engineError)
  const design = useStore(store, selectSelectedDesign)
  const line = statusLine({ plot, result, engineError, design })
  return (
    <div className={styles.statusRow} data-testid="status-row">
      {line && <Line line={line} />}
    </div>
  )
}
