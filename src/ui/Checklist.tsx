import type { ReactNode } from 'react'
import { InfoTip } from './InfoTip'
import { StatusChip, type Status } from './StatusChip'
import styles from './Checklist.module.css'

export type CheckItem = {
  id: string
  label: string
  status: Status
  detail?: string
  info?: ReactNode
}

export function Checklist({ items }: { items: readonly CheckItem[] }) {
  return (
    <ul className={styles.list}>
      {items.map((item) => (
        <li key={item.id} className={styles.item}>
          <div className={styles.text}>
            <span className={styles.label}>
              {item.label}
              {item.info && <InfoTip label={`About ${item.label}`}>{item.info}</InfoTip>}
            </span>
            {item.detail && <span className={styles.detail}>{item.detail}</span>}
          </div>
          <StatusChip status={item.status} />
        </li>
      ))}
    </ul>
  )
}
