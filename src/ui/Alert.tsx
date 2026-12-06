import type { ReactNode } from 'react'
import styles from './Alert.module.css'
import { InfoIcon, WarningIcon } from './icons'

type Props = {
  tone: 'error' | 'info'
  title: string
  children?: ReactNode
}

export function Alert({ tone, title, children }: Props) {
  const isError = tone === 'error'
  return (
    <div className={styles.alert} data-tone={tone} role={isError ? 'alert' : 'status'}>
      <span className={styles.icon} data-icon={isError ? 'warning' : 'info'}>
        {isError ? <WarningIcon /> : <InfoIcon />}
      </span>
      <div className={styles.content}>
        <p className={styles.title}>{title}</p>
        {children && <div className={styles.body}>{children}</div>}
      </div>
    </div>
  )
}
