import type { ReactNode } from 'react'
import { ChevronIcon } from '../ui/icons'
import styles from './Dock.module.css'

type Props = { id: string; open: boolean; onToggle(): void; children: ReactNode }

export function Dock({ id, open, onToggle, children }: Props) {
  return (
    <section className={styles.dock} aria-labelledby={`${id}-title`} data-open={open}>
      <h2 className={styles.heading} id={`${id}-title`}>
        <button
          type="button"
          className={styles.toggle}
          aria-expanded={open}
          aria-controls={id}
          onClick={onToggle}
        >
          Plot and building
          <ChevronIcon />
        </button>
      </h2>
      <div id={id} className={styles.columns} hidden={!open}>
        {children}
      </div>
    </section>
  )
}
