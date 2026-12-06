import type { ReactNode } from 'react'
import { InfoTip } from './InfoTip'
import { StatusChip, type Status } from './StatusChip'
import styles from './Checklist.module.css'

export type CheckFact = { label: string; value: string }

export type CheckItem = {
  id: string
  label: string
  status: Status
  detail?: string
  info?: ReactNode
  facts?: readonly CheckFact[]
  link?: { label: string; url: string }
  note?: string
}

function Facts({ facts }: { facts: readonly CheckFact[] }) {
  return (
    <table className={styles.facts}>
      <thead>
        <tr>
          {facts.map((fact) => (
            <th key={fact.label} scope="col">
              {fact.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        <tr>
          {facts.map((fact) => (
            <td key={fact.label}>{fact.value}</td>
          ))}
        </tr>
      </tbody>
    </table>
  )
}

export function Checklist({ items }: { items: readonly CheckItem[] }) {
  return (
    <ul className={styles.list}>
      {items.map((item) => (
        <li key={item.id} className={styles.item}>
          <div className={styles.row}>
            <div className={styles.text}>
              <span className={styles.label}>
                {item.label}
                {item.info && <InfoTip label={`About ${item.label}`}>{item.info}</InfoTip>}
              </span>
              {item.detail && <span className={styles.detail}>{item.detail}</span>}
            </div>
            <StatusChip status={item.status} />
          </div>
          {item.facts && item.facts.length > 0 && <Facts facts={item.facts} />}
          {item.link && (
            <a
              className={styles.link}
              href={item.link.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {item.link.label}
            </a>
          )}
          {item.note && <p className={styles.note}>{item.note}</p>}
        </li>
      ))}
    </ul>
  )
}
