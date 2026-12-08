import { useId, useState, useLayoutEffect, useRef, type ReactNode } from 'react'
import { InfoTip } from './InfoTip'
import { FixIcon, WarningIcon } from './icons'
import { Separated } from './Separated'
import { StatusChip, type Status } from './StatusChip'
import styles from './Checklist.module.css'

export type CheckFact = { label: string; value: string }

export type CheckItem = {
  id: string
  label: string
  status: Status
  explanation?: string
  detail?: string
  actual?: string
  requirement?: string
  action?: string
  summary?: readonly string[]
  caption?: string
  info?: ReactNode
  facts?: readonly CheckFact[]
  link?: { label: string; url: string }
  // Shown on the row itself, without expanding.
  source?: { label: string; url: string }
  note?: string
}

function Facts({ facts, caption }: { facts: readonly CheckFact[]; caption?: string }) {
  return (
    <table className={styles.facts}>
      {caption && <caption className={styles.caption}>{caption}</caption>}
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
      {item.facts && item.facts.length > 0 && <Facts facts={item.facts} caption={item.caption} />}
      {item.link && (
        <a className={styles.link} href={item.link.url} target="_blank" rel="noopener noreferrer">
          {item.link.label}
        </a>
      )}
      {item.note && <p className={styles.note}>{item.note}</p>}
    </>
  )
}

export type CheckReveal = { checkId: string; request: number }

function CheckRow({
  item,
  reveal,
  onSelect,
}: {
  item: CheckItem
  reveal?: CheckReveal
  onSelect?: (id: string) => void
}) {
  const failing = item.status === 'fail'
  const [open, setOpen] = useState(failing)
  const [wasFailing, setWasFailing] = useState(failing)
  const detailId = useId()
  const toggle = useRef<HTMLButtonElement>(null)
  const requested = reveal?.checkId === item.id ? reveal.request : null
  const [lastRequest, setLastRequest] = useState<number | null>(null)
  if (requested !== null && requested !== lastRequest) {
    setLastRequest(requested)
    setOpen(true)
  }
  useLayoutEffect(() => {
    if (requested === null) return
    toggle.current?.scrollIntoView?.({ block: 'start', behavior: 'auto' })
    toggle.current?.focus({ preventScroll: true })
  }, [requested])
  // A row that starts failing opens; passing again never closes it under the user.
  if (failing !== wasFailing) {
    setWasFailing(failing)
    if (failing) setOpen(true)
  }
  const expandable = hasDetail(item)
  const text = (
    <span className={styles.text}>
      <span className={styles.label}>{item.label}</span>
    </span>
  )
  const summary = (
    <>
      {item.actual !== undefined && (
        <span className={styles.summary} data-summary="">
          <span className={styles.actual} data-status={item.status}>
            {item.actual}
          </span>
          {item.requirement && <span> / {item.requirement}</span>}
        </span>
      )}
      {item.summary && item.summary.length > 0 && (
        <span className={styles.summary} data-summary="">
          <Separated parts={item.summary} />
        </span>
      )}
      {item.detail && <span className={styles.detail}>{item.detail}</span>}
      {item.source && (
        <a
          className={`${styles.link} ${styles.source}`}
          href={item.source.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          {item.source.label}
        </a>
      )}
    </>
  )
  return (
    <li className={styles.item}>
      <div className={styles.row}>
        {expandable ? (
          <button
            ref={toggle}
            type="button"
            className={styles.toggle}
            aria-expanded={open}
            aria-controls={detailId}
            onClick={() => {
              setOpen(!open)
              onSelect?.(item.id)
            }}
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
        <span className={styles.status}>
          {onSelect ? (
            <button
              type="button"
              className={styles.statusButton}
              aria-label={`Show ${item.label} on the map`}
              onClick={() => {
                onSelect(item.id)
                setOpen(true)
              }}
            >
              <StatusChip status={item.status} />
            </button>
          ) : (
            <StatusChip status={item.status} />
          )}
        </span>
      </div>
      {!(expandable && open) && <div className={styles.measurement}>{summary}</div>}
      {item.explanation && (
        <p className={styles.explanation}>
          {item.status === 'fail' && (
            <span className={styles.warnIcon}>
              <WarningIcon />
            </span>
          )}
          <span>{item.explanation}</span>
        </p>
      )}
      {item.action && (
        <p className={styles.action}>
          <span className={styles.lineIcon}>
            <FixIcon />
          </span>
          <span>{item.action}</span>
        </p>
      )}
      {expandable && open && (
        <div id={detailId} className={styles.body}>
          <Detail item={item} />
        </div>
      )}
    </li>
  )
}

export function Checklist({
  items,
  reveal,
  onSelect,
}: {
  items: readonly CheckItem[]
  reveal?: CheckReveal
  onSelect?: (id: string) => void
}) {
  return (
    <ul className={styles.list}>
      {items.map((item) => (
        <CheckRow key={item.id} item={item} reveal={reveal} onSelect={onSelect} />
      ))}
    </ul>
  )
}
