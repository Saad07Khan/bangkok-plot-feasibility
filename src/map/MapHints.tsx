import { Alert } from '../ui/Alert'
import { Button } from '../ui/Button'
import type { DrawMode } from './drawingModes'
import { modeHints } from './hints'
import styles from './MapHints.module.css'

type Props = {
  mode: DrawMode
  drawError: string | null
  buildingsShown: boolean
  onDrawNew(): void
}

export function MapHints({ mode, drawError, buildingsShown, onDrawNew }: Props) {
  return (
    <div className={styles.hints}>
      {drawError && <Alert tone="error" title={drawError} />}
      {!buildingsShown && <p className={styles.note}>Zoom in to see surrounding buildings</p>}
      <p className={styles.note}>{modeHints[mode]}</p>
      {mode === 'select' && (
        <Button variant="secondary" onClick={onDrawNew}>
          Draw a new plot
        </Button>
      )}
      <p className={styles.help}>
        Drag to move. Scroll to zoom. Right-drag or Ctrl + drag to turn and tilt.
      </p>
    </div>
  )
}
