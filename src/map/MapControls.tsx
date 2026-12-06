import type { ReactNode } from 'react'
import { CompassIcon, TurnLeftIcon, TurnRightIcon, ZoomInIcon, ZoomOutIcon } from '../ui/icons'
import styles from './MapControls.module.css'

type Move = 'zoomIn' | 'zoomOut' | 'turnLeft' | 'turnRight' | 'reset'

const buttons: readonly { move: Move; label: string; icon: ReactNode }[] = [
  { move: 'zoomIn', label: 'Zoom in', icon: <ZoomInIcon /> },
  { move: 'zoomOut', label: 'Zoom out', icon: <ZoomOutIcon /> },
  { move: 'turnLeft', label: 'Turn left', icon: <TurnLeftIcon /> },
  { move: 'turnRight', label: 'Turn right', icon: <TurnRightIcon /> },
  { move: 'reset', label: 'Reset view', icon: <CompassIcon /> },
]

type Props = { tilted: boolean; onMove(move: Move): void; onTilt(): void }

export function MapControls({ tilted, onMove, onTilt }: Props) {
  const tiltLabel = tilted ? 'Switch to 2D' : 'Switch to 3D'
  return (
    <>
      <div className={styles.controls} role="group" aria-label="Map view">
        {buttons.map(({ move, label, icon }) => (
          <button
            key={move}
            type="button"
            className={styles.button}
            aria-label={label}
            title={label}
            onClick={() => onMove(move)}
          >
            {icon}
          </button>
        ))}
        <button
          type="button"
          className={`${styles.button} ${styles.text}`}
          aria-label={tiltLabel}
          title={tiltLabel}
          onClick={onTilt}
        >
          {tilted ? '2D' : '3D'}
        </button>
      </div>
      <p className={styles.help}>
        Drag to move. Scroll to zoom. Right-drag or Ctrl + drag to turn and tilt.
      </p>
    </>
  )
}
