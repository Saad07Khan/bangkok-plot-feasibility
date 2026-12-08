import { DrawingToolbar } from '../ui/DrawingToolbar'
import { Button } from '../ui/Button'
import { FocusIcon } from '../ui/icons'
import type { DrawMode } from './drawingModes'
import { LayersControl } from './LayersControl'
import styles from './MapToolbar.module.css'

type Props = {
  mode: DrawMode
  onModeChange(mode: DrawMode): void
  hasPlot: boolean
  onFocus(): void
  tilted: boolean
  onTilt(): void
}

export function MapToolbar({ mode, onModeChange, hasPlot, onFocus, tilted, onTilt }: Props) {
  const tiltLabel = tilted ? 'Switch to 2D' : 'Switch to 3D'
  return (
    <div className={styles.toolbar} role="toolbar" aria-label="Map tools">
      <DrawingToolbar mode={mode} onModeChange={onModeChange} />
      <span className={styles.divider} aria-hidden="true" />
      <div className={styles.group} role="group" aria-label="Map view">
        <LayersControl />
        <Button
          variant="secondary"
          className={styles.button}
          aria-label="Focus plot"
          title="Focus plot"
          disabled={!hasPlot}
          onClick={onFocus}
        >
          <FocusIcon />
          <span data-tool-label>Focus plot</span>
        </Button>
        <Button
          variant="secondary"
          className={styles.button}
          aria-label={tiltLabel}
          title={tiltLabel}
          onClick={onTilt}
        >
          {tilted ? '2D' : '3D'}
        </Button>
      </div>
    </div>
  )
}
