import { useId, useState, type ReactNode } from 'react'
import { InfoTip } from './InfoTip'
import { StatusChip, type Status } from './StatusChip'
import styles from './Checklist.module.css'

export type CheckFact = { label: string; value: string }

export type CheckItem = {
  id: string
  label: string
  status: Status
  detail?: string
  summary?: string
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

const hasDetail = (item: CheckItem) =>
  Boolean((item.facts && item.facts.length > 0) || item.link || item.note)

function Detail({ item }: { item: CheckItem }) {
  return (
    <>
      {item.facts && item.facts.length > 0 && <Facts facts={item.facts} />}
      {item.link && (
        <a className={styles.link} href={item.link.url} target="_blank" rel="noopener noreferrer">
          {item.link.label}
        </a>
      )}
      {item.note && <p className={styles.note}>{item.note}</p>}
    </>
  )
}

function CheckRow({ item }: { item: CheckItem }) {
  const failing = item.status === 'fail'
  const [open, setOpen] = useState(failing)
  const [wasFailing, setWasFailing] = useState(failing)
  const detailId = useId()
  // A row that starts failing opens; passing again never closes it under the user.
  if (failing !== wasFailing) {
    setWasFailing(failing)
    if (failing) setOpen(true)
  }
  const expandable = hasDetail(item)
  const text = (
    <span className={styles.text}>
      <span className={styles.label}>{item.label}</span>
      {item.summary && <span className={styles.summary}>{item.summary}</span>}
      {item.detail && <span className={styles.detail}>{item.detail}</span>}
    </span>
  )
  return (
    <li className={styles.item}>
      <div className={styles.row}>
        {expandable ? (
          <button
            type="button"
            className={styles.toggle}
            aria-expanded={open}
            aria-controls={detailId}
            onClick={() => setOpen(!open)}
          >
            <span className={styles.caret} aria-hidden="true" data-open={open}>
              ›
            </span>
            {text}
          </button>
        ) : (
          text
        )}
        {item.info && <InfoTip label={`About ${item.label}`}>{item.info}</InfoTip>}
        <StatusChip status={item.status} />
      </div>
      {expandable && open && (
        <div id={detailId} className={styles.body}>
          <Detail item={item} />
        </div>
      )}
    </li>
  )
}

export function Checklist({ items }: { items: readonly CheckItem[] }) {
  return (
    <ul className={styles.list}>
      {items.map((item) => (
        <CheckRow key={item.id} item={item} />
      ))}
    </ul>
  )
}
