import { useStore } from 'zustand'
import { appStore } from '../state/store'
import type { LayerId } from '../types/view'
import styles from './LayersControl.module.css'

const LAYERS: readonly { id: LayerId; label: string }[] = [
  { id: 'envelope', label: 'Envelope' },
  { id: 'design', label: 'Design' },
  { id: 'heightPlane', label: 'Height plane' },
  { id: 'setbacks', label: 'Setbacks' },
  { id: 'roads', label: 'Road right of way' },
  { id: 'labels', label: 'Measurements' },
  { id: 'context', label: 'Surrounding buildings' },
  { id: 'zone', label: 'Zone ย.10 (BMA)' },
]

// Visibility only: hiding a layer never switches a rule or a check off.
export function LayersControl() {
  const layers = useStore(appStore, (state) => state.layers)
  const setLayerVisible = useStore(appStore, (state) => state.setLayerVisible)
  return (
    <details className={styles.layers}>
      <summary className={styles.summary}>Layers</summary>
      <ul className={styles.list}>
        {LAYERS.map(({ id, label }) => (
          <li key={id}>
            <label className={styles.option}>
              <input
                type="checkbox"
                className={styles.checkbox}
                checked={layers[id]}
                onChange={(event) => setLayerVisible(id, event.target.checked)}
              />
              {label}
            </label>
          </li>
        ))}
      </ul>
    </details>
  )
}
