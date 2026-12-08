import { useStore } from 'zustand'
import { appStore } from '../state/store'
import type { DrawMode } from '../map/drawingModes'
import { Button } from './Button'
import type { ReactNode } from 'react'
import {
  UndoIcon,
  RedoIcon,
  DeleteIcon,
  SelectIcon,
  PolygonIcon,
  RectangleIcon,
  CircleIcon,
  FreehandIcon,
} from './icons'
import styles from './DrawingToolbar.module.css'

const modes: { mode: DrawMode; label: string; icon: ReactNode }[] = [
  { mode: 'select', label: 'Select', icon: <SelectIcon /> },
  { mode: 'polygon', label: 'Polygon', icon: <PolygonIcon /> },
  { mode: 'rectangle', label: 'Rectangle', icon: <RectangleIcon /> },
  { mode: 'circle', label: 'Circle', icon: <CircleIcon /> },
  { mode: 'freehand', label: 'Freehand', icon: <FreehandIcon /> },
]

type Props = { mode: DrawMode; onModeChange(mode: DrawMode): void }

export function DrawingToolbar({ mode, onModeChange }: Props) {
  const hasPlot = useStore(appStore, (state) => state.plot !== null)
  const canUndo = useStore(appStore, (state) => state.pastPlots.length > 0)
  const canRedo = useStore(appStore, (state) => state.futurePlots.length > 0)
  return (
    <>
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
            className={styles.tool}
            variant={mode === tool.mode ? 'primary' : 'secondary'}
            aria-label={tool.label}
            title={tool.label}
            aria-pressed={mode === tool.mode}
            disabled={tool.mode === 'select' && !hasPlot}
            onClick={() => onModeChange(tool.mode)}
          >
            {tool.icon}
            <span data-tool-label>{tool.label}</span>
          </Button>
        ))}
      </div>
    </>
  )
}
