import { StatusChip, type Status } from './StatusChip'
import styles from './Checklist.module.css'

export type CheckItem = {
  id: string
  label: string
  status: Status
  detail?: string
}

export function Checklist({ items }: { items: readonly CheckItem[] }) {
  return (
    <ul className={styles.list}>
      {items.map((item) => (
        <li key={item.id} className={styles.item}>
          <div className={styles.text}>
            <span className={styles.label}>{item.label}</span>
            {item.detail && <span className={styles.detail}>{item.detail}</span>}
          </div>
          <StatusChip status={item.status} />
        </li>
      ))}
    </ul>
  )
}
