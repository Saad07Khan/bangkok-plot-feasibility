import type { ReactNode } from 'react'
import { SidePanelIcon } from '../ui/icons'
import styles from './SidePanel.module.css'

type Props = { id: string; open: boolean; onToggle(): void; children: ReactNode }

export function SidePanel({ id, open, onToggle, children }: Props) {
  return (
    <aside className={styles.panel} aria-labelledby={`${id}-title`} data-open={open}>
      <h2 className={styles.heading} id={`${id}-title`}>
        <button
          type="button"
          className={styles.toggle}
          aria-expanded={open}
          aria-controls={id}
          title="Regulatory assessment"
          onClick={onToggle}
        >
          <span className={styles.title}>Regulatory assessment</span>
          <SidePanelIcon />
        </button>
      </h2>
      <div id={id} className={styles.body} hidden={!open}>
        {children}
      </div>
    </aside>
  )
}
