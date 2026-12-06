import { useId, type ReactNode } from 'react'
import { ChevronIcon } from './icons'
import styles from './Collapsible.module.css'

type Props = {
  title: string
  summary?: ReactNode
  open: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
}

export function Collapsible({ title, summary, open, onOpenChange, children }: Props) {
  const id = useId()
  return (
    <div className={styles.root}>
      <h4 className={styles.heading}>
        <button
          type="button"
          className={styles.button}
          aria-expanded={open}
          aria-controls={id}
          onClick={() => onOpenChange(!open)}
        >
          <span className={styles.title}>{title}</span>
          {summary && <span className={styles.summary}>{summary}</span>}
          <ChevronIcon />
        </button>
      </h4>
      <div id={id} className={styles.body} hidden={!open}>
        {children}
      </div>
    </div>
  )
}
