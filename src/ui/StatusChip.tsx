import styles from './StatusChip.module.css'

export type Status = 'pass' | 'fail' | 'warn' | 'not-evaluated'

const defaultLabel: Record<Status, string> = {
  pass: 'Pass',
  fail: 'Fail',
  warn: 'Review',
  'not-evaluated': 'Not evaluated',
}
const mark: Record<Status, string> = { pass: '✓', fail: '✕', warn: '!', 'not-evaluated': '○' }

type Props = {
  status: Status
  label?: string
}

export function StatusChip({ status, label }: Props) {
  return (
    <span className={styles.chip} data-status={status}>
      <span aria-hidden="true">{mark[status]}</span>
      <span>{label ?? defaultLabel[status]}</span>
    </span>
  )
}
