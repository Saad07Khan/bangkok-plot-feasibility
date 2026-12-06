import { useStore } from 'zustand'
import { appStore } from '../state/store'
import type { DrawMode } from '../map/drawingModes'
import { Button } from './Button'
import { UndoIcon, RedoIcon, DeleteIcon } from './icons'
import styles from './DrawingToolbar.module.css'

const modes: { mode: DrawMode; label: string }[] = [
  { mode: 'select', label: 'Select' },
  { mode: 'polygon', label: 'Polygon' },
  { mode: 'rectangle', label: 'Rectangle' },
  { mode: 'circle', label: 'Circle' },
  { mode: 'freehand', label: 'Freehand' },
]

type Props = { mode: DrawMode; onModeChange(mode: DrawMode): void }

export function DrawingToolbar({ mode, onModeChange }: Props) {
  const hasPlot = useStore(appStore, (state) => state.plot !== null)
  const canUndo = useStore(appStore, (state) => state.pastPlots.length > 0)
  const canRedo = useStore(appStore, (state) => state.futurePlots.length > 0)
  return (
    <div className={styles.toolbar} role="toolbar" aria-label="Plot drawing tools">
      <div className={styles.group} role="group" aria-label="Plot actions">
        <Button
          className={styles.icon}
          variant="secondary"
          aria-label="Undo"
          title="Undo"
          disabled={!canUndo}
          onClick={() => {
            onModeChange(hasPlot ? 'select' : 'polygon')
            appStore.getState().undoPlot()
          }}
        >
          <UndoIcon />
        </Button>
        <Button
          className={styles.icon}
          variant="secondary"
          aria-label="Redo"
          title="Redo"
          disabled={!canRedo}
          onClick={() => {
            onModeChange(hasPlot ? 'select' : 'polygon')
            appStore.getState().redoPlot()
          }}
        >
          <RedoIcon />
        </Button>
        <Button
          className={styles.icon}
          variant="secondary"
          aria-label="Delete plot"
          title="Delete plot"
          disabled={!hasPlot}
          onClick={() => {
            appStore.getState().deletePlot()
            onModeChange('polygon')
          }}
        >
          <DeleteIcon />
        </Button>
      </div>
      <div className={styles.group} role="group" aria-label="Plot tools">
        {modes.map((tool) => (
          <Button
            key={tool.mode}
            variant={mode === tool.mode ? 'primary' : 'secondary'}
            aria-pressed={mode === tool.mode}
            disabled={tool.mode === 'select' && !hasPlot}
            onClick={() => onModeChange(tool.mode)}
          >
            {tool.label}
          </Button>
        ))}
      </div>
    </div>
  )
}
