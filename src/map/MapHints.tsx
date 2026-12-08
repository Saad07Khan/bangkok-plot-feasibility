import { Alert } from '../ui/Alert'
import { Button } from '../ui/Button'
import { InfoTip } from '../ui/InfoTip'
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
    <>
      <div className={styles.status}>
        {drawError && <Alert tone="error" title={drawError} />}
        <div className={styles.hint}>
          <p className={styles.text}>{modeHints[mode]}</p>
          {mode === 'select' && (
            <Button variant="secondary" className={styles.action} onClick={onDrawNew}>
              Draw a new plot
            </Button>
          )}
          <InfoTip label="How to use the map">
            {modeHints[mode]} Drag to move. Scroll to zoom. Right-drag or Ctrl + drag to turn and
            tilt.
          </InfoTip>
        </div>
      </div>
      {!buildingsShown && <p className={styles.note}>Zoom in to see surrounding buildings</p>}
    </>
  )
}
