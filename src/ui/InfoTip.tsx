import { useId, type ReactNode } from 'react'
import { InfoIcon } from './icons'
import styles from './InfoTip.module.css'

// The tip is placed against the nearest positioned ancestor, so the caller decides where it opens.
export function InfoTip({ label, children }: { label: string; children: ReactNode }) {
  const id = useId()
  return (
    <span className={styles.root}>
      <button type="button" className={styles.button} aria-label={label} aria-describedby={id}>
        <InfoIcon />
      </button>
      <span role="tooltip" id={id} className={styles.tip}>
        {children}
      </span>
    </span>
  )
}
