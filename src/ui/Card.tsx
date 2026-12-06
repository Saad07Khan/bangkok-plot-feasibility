import type { ReactNode } from 'react'
import styles from './Card.module.css'

type Props = {
  title?: string
  actions?: ReactNode
  children: ReactNode
}

export function Card({ title, actions, children }: Props) {
  return (
    <section className={styles.card}>
      {title && (
        <header className={styles.header}>
          <h3 className={styles.title}>{title}</h3>
          {actions}
        </header>
      )}
      {children}
    </section>
  )
}
