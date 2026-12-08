import { useStore } from 'zustand'
import { appStore, selectShownResult, type AppStore } from '../state/store'
import styles from './Panels.module.css'

export function ResultPlaceholder({ store = appStore }: { store?: AppStore }) {
  const hasResult = useStore(store, (state) => selectShownResult(state) !== null)
  if (hasResult) return null
  return <p className={styles.placeholder}>Draw a plot to see concepts and metrics.</p>
}
