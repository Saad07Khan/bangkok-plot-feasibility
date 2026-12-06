import type { ReactNode } from 'react'
import styles from './Stat.module.css'

type Props = {
  label: string
  value: string
  unit?: string
  note?: string
  icon?: ReactNode
}

export function Stat({ label, value, unit, note, icon }: Props) {
  return (
    <div className={styles.stat}>
      {icon && (
        <span className={styles.badge} data-icon-badge>
          {icon}
        </span>
      )}
      <div className={styles.text}>
        <dt className={styles.label}>{label}</dt>
        <dd className={styles.value}>{unit ? `${value} ${unit}` : value}</dd>
        {note && <dd className={styles.note}>{note}</dd>}
      </div>
    </div>
  )
}

export function Stats({ children }: { children: ReactNode }) {
  return <dl className={styles.stats}>{children}</dl>
}
